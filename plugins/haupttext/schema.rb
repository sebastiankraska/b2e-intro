# The section types from config/abschnitte.yml: which fields a section and its blocks have.
module Haupttext
  module Schema
    Field = Data.define(:id, :label, :kind, :options, :limit)
    Type = Data.define(:id, :name, :pinned, :fields, :block_name, :block_fields, :block_limit, :sample) do
      def field(id) = fields.find { |field| field.id == id }
      def block_field(id) = block_fields.find { |field| field.id == id }
      def blocks? = !block_name.nil?
    end

    LIMITS = { "text" => 400, "inline" => 1500, "rich" => 6000, "select" => 40, "code" => 3000 }.freeze
    KINDS = LIMITS.keys.freeze
    COLUMNS = %w[full left right].freeze
    BLOCK_LIMIT = 16
    FILE = File.expand_path("../../config/abschnitte.yml", __dir__)

    module_function

    def types
      mtime = File.mtime(FILE)
      return @types if @types && @mtime == mtime

      @mtime = mtime
      @types = YAML.safe_load_file(FILE).to_h { |id, data| [ id, build(id, data) ] }.freeze
    end

    def type(id) = types.fetch(id) { raise KeyError, "Unknown section type #{id.inspect}" }

    # What the editor in the browser needs to know about the types.
    def as_json
      types.transform_values do |type|
        { name: type.name, pinned: type.pinned, block: type.block_name,
          fields: type.fields.map(&:to_h), block_fields: type.block_fields.map(&:to_h) }
      end
    end

    def build(id, data)
      block = data["block"]
      Type.new(id: id, name: data.fetch("name"), pinned: data["pinned"] == true,
        fields: fields(data["fields"]), block_name: block&.fetch("name"), block_fields: fields(block&.fetch("fields")),
        block_limit: block&.fetch("limit", nil) || BLOCK_LIMIT, sample: data["sample"] || {})
    end

    def fields(list)
      Array(list).map do |field|
        kind = field.fetch("kind")
        raise ArgumentError, "Unknown field kind #{kind.inspect}" unless KINDS.include?(kind)

        Field.new(id: field.fetch("id"), label: field.fetch("label"), kind: kind,
          options: field["options"] || {}, limit: field["limit"] || LIMITS.fetch(kind))
      end
    end
  end
end
