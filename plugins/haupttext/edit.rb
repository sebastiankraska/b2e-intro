require "securerandom"

# Applies changes from the editor to one chapter. Each change is a small hash, like the shop's editor:
#   { "action" => "set", "section" => id, "block" => id or "", "field" => "titel", "value" => "Hallo" }
# Every value is checked against the schema in config/abschnitte.yml before it lands in a file.
module Haupttext
  class Edit
    class Invalid < StandardError; end

    ACTIONS = %w[set add_section remove_section move_section hide_section show_section set_column add_block remove_block move_block].freeze
    STRUCTURE = (ACTIONS - %w[set]).freeze
    KEYS = %w[action section block field value type after].freeze
    SECTION_LIMIT = 40
    CHANGE_LIMIT = 80
    ID = /\A[\w-]{1,40}\z/

    attr_reader :data, :labels

    def self.apply(chapter, data, changes) = new(chapter, data, changes).tap(&:run)

    def initialize(chapter, data, changes)
      @chapter = chapter
      @data = Marshal.load(Marshal.dump(data))
      @changes = Array(changes)
      @labels = []
    end

    def sections = data.fetch("sections")
    def structural? = @changes.any? { |change| STRUCTURE.include?(change["action"].to_s) }

    # The field that was typed in, when the whole request is one text. Typing in it again continues the same step.
    def field_key
      return if @changes.size != 1 || @changes.first["action"] != "set"

      change = @changes.first
      [ @chapter, change["section"], change["block"], change["field"] ].join("/")
    end

    def run
      raise Invalid, "Es gibt nichts zu ändern." if @changes.empty?
      raise Invalid, "Das sind zu viele Änderungen auf einmal." if @changes.size > CHANGE_LIMIT

      @changes.each do |change|
        @change = KEYS.to_h { |key| [ key, change.to_h[key].to_s ] }
        raise Invalid, "Diese Änderung gibt es nicht." unless ACTIONS.include?(@change["action"])

        send(@change["action"])
      end
    rescue Markup::Invalid => error
      raise Invalid, error.message
    end

    def label = labels.uniq.then { |all| all.size > 3 ? "#{all.first(2).join(", ")} und #{all.size - 2} weitere" : all.join(", ") }

    private
      def set
        owner, field = @change["block"].empty? ? [ section, definition.field(@change["field"]) ] : [ block, definition.block_field(@change["field"]) ]
        raise Invalid, "Dieses Feld gibt es nicht." unless field

        owner["settings"] ||= {}
        owner["settings"][field.id] = clean(field, @change["value"])
        @labels << "#{definition.name}: #{field.label}"
      end

      def add_section
        type = Schema.types[@change["type"]] or raise Invalid, "Diese Art von Abschnitt gibt es nicht."
        raise Invalid, "#{type.name} gibt es nur einmal." if type.pinned
        raise Invalid, "Mehr als #{SECTION_LIMIT} Abschnitte passen nicht in ein Kapitel." if sections.size >= SECTION_LIMIT

        sample = type.sample
        added = { "id" => free_id(@chapter), "type" => type.id, "column" => column(@change["value"]), "hidden" => false,
                  "settings" => defaults(type.fields, sample), "blocks" => [] }
        added["blocks"] = Array(sample["blocks"]).map { |settings| { "id" => free_id(added["id"]), "settings" => defaults(type.block_fields, settings) } }
        place(sections, added)
        @labels << "#{type.name} hinzugefügt"
      end

      def remove_section
        keep_pinned
        @labels << "#{definition.name} gelöscht"
        sections.delete(section)
      end

      def move_section
        keep_pinned
        @labels << "#{definition.name} verschoben"
        moved = sections.delete(section)
        place(sections, moved)
      end

      def hide_section
        keep_pinned
        section["hidden"] = true
        @labels << "#{definition.name} ausgeblendet"
      end

      def show_section
        section["hidden"] = false
        @labels << "#{definition.name} eingeblendet"
      end

      def set_column
        section["column"] = column(@change["value"])
        @labels << "#{definition.name}: Spalte"
      end

      def add_block
        raise Invalid, "Dieser Abschnitt hat keine Bausteine." unless definition.blocks?

        blocks = (section["blocks"] ||= [])
        raise Invalid, "Mehr als #{definition.block_limit} passen nicht in einen Abschnitt." if blocks.size >= definition.block_limit

        neighbour = blocks.find { |item| item["id"] == @change["after"] }
        settings = defaults(definition.block_fields, neighbour ? neighbour["settings"].slice(*select_ids) : {})
        place(blocks, { "id" => free_id(section["id"]), "settings" => settings })
        @labels << "#{definition.block_name} hinzugefügt"
      end

      def remove_block
        section["blocks"].delete(block)
        @labels << "#{definition.block_name} gelöscht"
      end

      def move_block
        moved = section["blocks"].delete(block)
        place(section["blocks"], moved)
        @labels << "#{definition.block_name} verschoben"
      end

      def section
        sections.find { |item| item["id"] == @change["section"] } or raise Invalid, "Diesen Abschnitt gibt es nicht mehr. Lade die Seite neu."
      end

      def block
        Array(section["blocks"]).find { |item| item["id"] == @change["block"] } or raise Invalid, "Diesen Baustein gibt es nicht mehr. Lade die Seite neu."
      end

      def definition = Schema.type(section["type"])
      def select_ids = definition.block_fields.select { |field| field.kind == "select" }.map(&:id)

      def keep_pinned
        raise Invalid, "#{definition.name} bleibt immer oben." if definition.pinned
      end

      def column(value) = Schema::COLUMNS.include?(value) ? value : "full"

      # An empty or unknown neighbour means the first place.
      def place(list, item)
        neighbour = list.index { |other| other["id"] == @change["after"] }
        list.insert(neighbour ? neighbour + 1 : 0, item)
      end

      # Ids are unique in the chapter, because a text in the page names only its owner.
      def free_id(prefix)
        taken = sections.flat_map { |item| [ item["id"], *Array(item["blocks"]).map { |block| block["id"] } ] }
        loop do
          id = "#{prefix}-#{SecureRandom.alphanumeric(4).downcase}"
          return id unless taken.include?(id)
        end
      end

      def defaults(fields, values)
        fields.to_h do |field|
          value = values.fetch(field.id, field.kind == "select" ? field.options.keys.first : "").to_s
          [ field.id, value ]
        end
      end

      def clean(field, value)
        value = value.unicode_normalize.strip
        value = value.gsub(/\s+/, " ") unless %w[rich code].include?(field.kind)
        raise Invalid, "„#{field.label}“ ist zu lang. Möglich sind #{field.limit} Zeichen." if value.length > field.limit
        if field.kind == "select"
          raise Invalid, "„#{field.label}“ hat diese Auswahl nicht." unless field.options.key?(value)

          return value
        end
        Markup.check(field.kind, value)
      end
  end
end
