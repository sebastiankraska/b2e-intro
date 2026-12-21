# One chapter of the text, stored in src/_data/kapitel/<id>.yml:
#
#   band: { tag: section, deep: true, anchor: warum }
#   sections:
#     - { id, type, column, hidden, settings: { field => value }, blocks: [ { id, settings } ] }
module Haupttext
  module Kapitel
    DIRECTORY = File.expand_path("../../src/_data/kapitel", __dir__)
    ID = /\A[a-z][a-z0-9_]{0,30}\z/

    module_function

    def ids = Dir.children(DIRECTORY).filter_map { |name| name.delete_suffix(".yml") if name.end_with?(".yml") }.sort
    def path(id) = File.join(DIRECTORY, "#{checked(id)}.yml")
    def load(id) = YAML.safe_load_file(path(id))
    def read(id) = File.read(path(id))
    def all = ids.to_h { |id| [ id, load(id) ] }

    def checked(id)
      raise ArgumentError, "Unknown chapter #{id.inspect}" unless id.to_s.match?(ID) && File.exist?(File.join(DIRECTORY, "#{id}.yml"))

      id.to_s
    end

    # Long lines stay on one line, so a diff shows the changed text and nothing else.
    def dump(data) = YAML.dump(data, line_width: -1)

    # Writes through a temporary file, so the site never builds from half a file.
    def write(id, content)
      target = path(id)
      temporary = "#{target}.#{Process.pid}.tmp"
      File.write(temporary, content)
      File.rename(temporary, target)
    end
  end
end
