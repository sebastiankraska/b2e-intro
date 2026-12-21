require "json"
require "open3"

# Undo, redo and "Sichern" for the editor. Every change writes the chapter file right away and keeps
# the file as it was before, in tmp/editor/journal.json. Several server processes share that file,
# so every step holds a lock on it. Sichern makes one commit of all chapter files.
module Haupttext
  module Journal
    ROOT = File.expand_path("../..", __dir__)
    FILE = File.join(ROOT, "tmp/editor/journal.json")
    LOCK = File.join(ROOT, "tmp/editor/journal.lock")
    CONTINUE_WITHIN = 120
    KEEP = 200

    module_function

    # Applies the changes to one chapter and writes it. Returns the edit.
    def change(chapter, changes)
      locked do |journal|
        before = Kapitel.read(chapter)
        edit = Edit.apply(chapter, YAML.safe_load(before), changes)
        after = Kapitel.dump(edit.data)
        Kapitel.write(chapter, after)
        last = journal["undo"].last
        if last && edit.field_key && last["field_key"] == edit.field_key && Time.now.to_i - last["at"] < CONTINUE_WITHIN
          last.merge!("after" => after, "at" => Time.now.to_i)
        else
          journal["undo"] << { "chapter" => chapter, "label" => edit.label, "field_key" => edit.field_key,
                               "before" => before, "after" => after, "at" => Time.now.to_i }
          journal["undo"] = journal["undo"].last(KEEP)
        end
        journal["redo"] = []
        edit
      end
    end

    def undo = step("undo", "redo", "before")
    def redo = step("redo", "undo", "after")

    def state
      locked do |journal|
        { undo: journal["undo"].last&.fetch("label"), redo: journal["redo"].last&.fetch("label"), unsaved: unsaved }
      end
    end

    # The chapter files that differ from the last commit.
    def unsaved
      output, status = Open3.capture2("git", "status", "--porcelain", "--", Kapitel::DIRECTORY, chdir: ROOT)
      raise "git status failed" unless status.success?

      output.lines.map { |line| File.basename(line[3..].strip, ".yml") }
    end

    # One commit with every changed chapter file. The pre-commit hook still runs.
    def save
      locked do |journal|
        changed = unsaved
        raise Edit::Invalid, "Es gibt nichts zu sichern." if changed.empty?

        message = "Edit the text in the editor\n\nChanged chapters: #{changed.join(", ")}\n"
        output, status = Open3.capture2e("git", "add", "--", Kapitel::DIRECTORY, chdir: ROOT)
        output, status = Open3.capture2e("git", "commit", "-q", "-m", message, "--", Kapitel::DIRECTORY, chdir: ROOT) if status.success?
        raise Edit::Invalid, "Git hat das Sichern abgelehnt: #{output.strip}" unless status.success?

        # After a commit, undo would step behind it. Git keeps the history from here.
        journal["undo"] = []
        journal["redo"] = []
        changed
      end
    end

    def step(from, to, side)
      locked do |journal|
        entry = journal[from].pop or raise Edit::Invalid, from == "undo" ? "Es gibt nichts rückgängig zu machen." : "Es gibt nichts zu wiederholen."
        current = Kapitel.read(entry["chapter"])
        expected = side == "before" ? entry["after"] : entry["before"]
        raise Edit::Invalid, "Die Datei #{entry["chapter"]}.yml wurde außerhalb des Editors geändert." unless current == expected

        Kapitel.write(entry["chapter"], entry[side])
        journal[to] << entry.merge("field_key" => nil)
        entry
      end
    end

    def locked
      FileUtils.mkdir_p(File.dirname(FILE))
      File.open(LOCK, File::RDWR | File::CREAT) do |lock|
        lock.flock(File::LOCK_EX)
        journal = File.exist?(FILE) ? JSON.parse(File.read(FILE)) : { "undo" => [], "redo" => [] }
        result = yield journal
        File.write(FILE, JSON.generate(journal))
        result
      end
    end
  end
end
