# The text editor, only in development and only from this machine. The page is the real site in
# a frame. Changes go to src/_data/kapitel, and Bridgetown rebuilds the site from there.
class Routes::Editor < Bridgetown::Rack::Routes
  # The server process does not autoload plugins/, so the editor loads its own parts, and again after a change.
  PARTS = %w[markup schema kapitel edit journal].map { |name| File.expand_path("../../plugins/haupttext/#{name}.rb", __dir__) }

  def self.load_parts
    @loaded ||= {}
    PARTS.each do |path|
      mtime = File.mtime(path)
      next if @loaded[path] == mtime

      load path
      @loaded[path] = mtime
    end
  end

  ASSETS = File.expand_path("../../editor", __dir__)
  LOCAL = %w[127.0.0.1 ::1 ::ffff:127.0.0.1].freeze

  route do |r|
    next unless Bridgetown.env.development?

    self.class.load_parts

    r.on [ "text/_editor", "_editor" ] do
      refuse(r, "Der Editor geht nur auf diesem Rechner.") unless LOCAL.include?(r.ip)

      r.is { r.redirect "#{r.path}/" }
      r.get("") { editor_file("index.html", "text/html") }
      r.get("editor.js") { editor_file("editor.js", "text/javascript") }
      r.get("editor.css") { editor_file("editor.css", "text/css") }
      r.get("state") { editor_state }

      r.post do
        # A page on another site may not write here: it cannot send this header without asking first.
        refuse(r, "Nur der Editor darf hier schreiben.") unless r.env["HTTP_X_EDITOR"] == "1" && r.env["CONTENT_TYPE"].to_s.start_with?("application/json")
        refuse(r, "Nur der Editor darf hier schreiben.") if r.env["HTTP_ORIGIN"] && r.env["HTTP_ORIGIN"] != r.base_url

        body = JSON.parse(r.body.read)
        r.is("change") do
          edit = Haupttext::Journal.change(Haupttext::Kapitel.checked(body["kapitel"]), body["changes"])
          editor_state(label: edit.label, structural: edit.structural?)
        end
        r.is("undo") { editor_state(label: Haupttext::Journal.undo["label"], structural: true) }
        r.is("redo") { editor_state(label: Haupttext::Journal.redo["label"], structural: true) }
        r.is("save") { editor_state(saved: Haupttext::Journal.save) }
      rescue Haupttext::Edit::Invalid, ArgumentError, JSON::ParserError => error
        response.status = 422
        { error: error.message }
      end
    end
  end

  def refuse(r, message)
    response.status = 403
    response["content-type"] = "text/plain; charset=utf-8"
    response.write(message)
    r.halt
  end

  def editor_file(name, type)
    response["content-type"] = "#{type}; charset=utf-8"
    response["cache-control"] = "no-store"
    File.read(File.join(ASSETS, name))
  end

  def editor_state(**extra)
    response["cache-control"] = "no-store"
    { types: Haupttext::Schema.as_json, chapters: Haupttext::Kapitel.all, journal: Haupttext::Journal.state, **extra }
  end
end
