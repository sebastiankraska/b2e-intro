require "rouge"
require "cgi"

# What the templates in src/_partials/abschnitte see. A section and each of its blocks answer
# field(tag, id, **attributes), which writes the element with its text. In development every
# text carries data-field, so the editor knows which field it belongs to.
module Haupttext
  class View
    Group = Data.define(:columns, :sections, :left, :right)

    def self.chapter(id, sources:, editing:) = new(id, Kapitel.load(id), sources:, editing:)

    attr_reader :id, :band

    def initialize(id, data, sources:, editing:)
      @id = id
      @band = data.fetch("band")
      @editing = editing
      @sections = data.fetch("sections").filter_map do |section|
        next if section["hidden"] && !editing

        Section.new(id, section, anchor: band["anchor"].to_s, sources:, editing:)
      end
    end

    def editing? = @editing
    def tag = band["tag"] == "header" ? "header" : "section"

    def attributes
      list = [ %(class="band#{" deep" if band["deep"]}") ]
      list << %(id="#{CGI.escapeHTML(band["anchor"])}") if band["anchor"].to_s != ""
      list << %(data-kapitel="#{id}") if editing?
      " #{list.join(" ")}".html_safe
    end

    # Full sections stand alone. A run of left and right sections shares two columns,
    # and a left one after a right one starts the next pair.
    def groups
      @sections.each_with_object([]) do |section, groups|
        column = section.column
        if column == "full"
          groups << Group.new(columns: false, sections: [ section ], left: [], right: [])
        else
          last = groups.last
          if !last&.columns || (column == "left" && last.right.any?)
            groups << (last = Group.new(columns: true, sections: [], left: [], right: []))
          end
          (column == "left" ? last.left : last.right) << section
        end
      end
    end

    class Owner
      def initialize(owner_id, settings, fields, sources:, editing:)
        @owner_id = owner_id
        @settings = settings || {}
        @fields = fields
        @sources = sources
        @editing = editing
      end

      def editing? = @editing
      def [](id) = @settings[id].to_s
      def blank?(id) = self[id].strip.empty?

      # The element with the text of one field. An empty field only shows up in the editor.
      def field(tag, id, **attributes)
        definition = @fields.find { |field| field.id == id } or raise KeyError, "Unknown field #{id.inspect}"
        return "".html_safe if blank?(id) && !editing?

        attributes = attributes.transform_keys(&:to_s)
        if editing?
          attributes["data-field"] = "#{@owner_id}.#{id}"
          attributes["data-kind"] = definition.kind
          attributes["data-empty"] = definition.label if blank?(id)
        end
        html = attributes.map { |name, value| %( #{name}="#{CGI.escapeHTML(value.to_s)}") }.join
        "<#{tag}#{html}>#{content(definition)}</#{tag}>".html_safe
      end

      # The text alone, for places that build their own element.
      def html(id)
        definition = @fields.find { |field| field.id == id } or raise KeyError, "Unknown field #{id.inspect}"
        content(definition).html_safe
      end

      private
        def content(definition)
          value = self[definition.id]
          return highlight(value) if definition.kind == "code"
          return CGI.escapeHTML(value) if %w[text select code].include?(definition.kind)

          Markup.expand(value, sources: @sources, editing: editing?)
        end

        # Code is Ruby, or close enough to it (ERB, ci.rb). The editor reads it back as plain text.
        # Ruby, or ERB when the code has a template tag.
        def highlight(code)
          lexer = code.include?("<%") ? Rouge::Lexers::ERB : Rouge::Lexers::Ruby
          Rouge::Formatters::HTML.new.format(lexer.lex(code))
        end
    end

    class Section < Owner
      # anchor: the chapter's id in the page, so its heading can link to itself.
      attr_reader :id, :type, :blocks, :column, :anchor

      def initialize(chapter, data, anchor:, sources:, editing:)
        @chapter = chapter
        @anchor = anchor
        @data = data
        @id = data.fetch("id")
        @type = data.fetch("type")
        @column = Schema::COLUMNS.include?(data["column"]) ? data["column"] : "full"
        definition = Schema.type(@type)
        super(@id, data["settings"], definition.fields, sources:, editing:)
        @blocks = Array(data["blocks"]).map do |block|
          Block.new(block.fetch("id"), block["settings"], definition.block_fields, sources:, editing:)
        end
      end

      def hidden? = @data["hidden"] == true

      def attributes
        return "".html_safe unless editing?

        list = { "data-section" => id, "data-type" => type, "data-kapitel" => @chapter }
        list["data-hidden"] = "true" if hidden?
        list.map { |name, value| %( #{name}="#{CGI.escapeHTML(value)}") }.join.html_safe
      end
    end

    class Block < Owner
      attr_reader :id

      def initialize(id, settings, fields, **)
        @id = id
        super
      end

      def attributes = editing? ? %( data-block-id="#{CGI.escapeHTML(id)}").html_safe : "".html_safe
    end
  end
end
