require "cgi"

# The HTML a text may contain, and how its links turn into real addresses.
#
# The editor cleans HTML in the browser, where a real parser runs. The server then only accepts
# a strict subset: known tags without attributes, links with a checked href, and <p class="note">.
# Anything else is refused, never repaired.
module Haupttext
  module Markup
    class Invalid < StandardError; end

    INLINE_TAGS = %w[b strong i em code q br a].freeze
    RICH_TAGS = [ *INLINE_TAGS, "p", "ul", "ol", "li" ].freeze
    VOID = %w[br].freeze
    HREF = [
      %r{\A(code|tree|shop):[\w.\-/]+(#[\w\-]+)?\z},
      %r{\A/[\w\-/]*(\?[\w=&\-]*)?(#[\w\-]+)?\z},
      /\A#[\w\-]+\z/,
      %r{\Ahttps://[^\s"'<>]+\z}
    ].freeze
    REPOSITORY = /\A(code|tree|shop):/
    TAG = %r{<(/?)([a-z0-9]+)((?:\s[^<>]*)?)\s*(/?)>}

    module_function

    def check(kind, value)
      case kind
      when "text"
        raise Invalid, "Hier geht nur Text ohne Formatierung." if value.match?(/[<>]/)
      when "inline", "rich"
        verify(value, kind == "rich" ? RICH_TAGS : INLINE_TAGS)
      end
      value
    end

    def valid_href?(href) = HREF.any? { |pattern| href.match?(pattern) }

    def verify(html, tags)
      open = []
      rest = html.gsub(TAG) do
        closing, name, attributes, _self = $1, $2, $3.strip, $4
        raise Invalid, "<#{name}> ist hier nicht erlaubt." unless tags.include?(name)

        if closing.empty?
          check_attributes(name, attributes)
          open << name unless VOID.include?(name)
        else
          raise Invalid, "Das HTML ist nicht sauber verschachtelt." unless open.pop == name
        end
        ""
      end
      raise Invalid, "Das HTML ist nicht sauber verschachtelt." unless open.empty?
      raise Invalid, "Ein < oder > steht ohne Tag im Text." if rest.match?(/[<>]/)
      raise Invalid, "Ein & steht ohne Entity im Text." if rest.match?(/&(?![a-z]+;|#\d+;|#x\h+;)/i)
    end

    def check_attributes(name, attributes)
      return if attributes.empty?
      return if name == "p" && attributes == 'class="note"'

      if name == "a" && (match = attributes.match(/\Ahref="([^"]*)"\z/))
        href = CGI.unescapeHTML(match[1])
        return if valid_href?(href)

        raise Invalid, "Diese Linkadresse geht nicht: #{href}"
      end
      raise Invalid, "<#{name}> darf hier keine Attribute haben."
    end

    # code:, tree: and shop: point into a repository and get the GitHub mark. /path goes into the
    # shop, which lives at its own address, sources["site"]. sources says where each
    # one points: code: and tree: into the earlier shop, shop: into the new one. In the editor the
    # link keeps its short form in data-href, so the browser can send it back unchanged.
    def expand(html, sources:, editing: false)
      html.gsub(/<a href="([^"]*)">/) do
        href = CGI.unescapeHTML($1)
        keep = editing ? %( data-href="#{CGI.escapeHTML(href)}") : ""
        if href.match?(REPOSITORY)
          %(<a class="gh" href="#{CGI.escapeHTML(href.sub(REPOSITORY) { "#{sources.fetch($1)}/" })}"#{keep}>)
        elsif href.start_with?("/")
          %(<a href="#{CGI.escapeHTML(sources.fetch("site") + href)}"#{keep}>)
        else
          %(<a href="#{CGI.escapeHTML(href)}"#{keep}>)
        end
      end
    end

    def text(html) = CGI.unescapeHTML(html.gsub(/<[^>]*>/, ""))
  end
end
