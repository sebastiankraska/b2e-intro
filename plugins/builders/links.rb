# Link helpers. Addresses come from the environment at build time, so none is in a file:
# SHOP_URL is the shop itself, DEMO_URL the KI demo, SOURCE_URL the earlier shop the long text describes,
# SHOP_SOURCE_URL the new shop the other pages quote.
class Builders::Links < SiteBuilder
  def build
    helper(:shop_url) { |path = "/"| address("SHOP_URL") + path }
    helper(:demo_url) { address("DEMO_URL") }
    # The public repositories sit next to the shop's, under the same owner.
    helper(:repo_url) { |name = nil| name ? address("SHOP_SOURCE_URL").sub(%r{[^/]+\z}, name) : source_url }
    helper(:code_url) { |path| "#{source_url}/blob/master/#{path}" }
    helper(:tree_url) { |path| "#{source_url}/tree/master/#{path}" }
    # A chapter from src/_data/kapitel. In development its texts carry the marks for the editor.
    helper(:kapitel_view) { |id| Haupttext::View.chapter(id, sources:, editing: Bridgetown.env.development?) }
  end

  private

  # Where code:, tree: and shop: links in the texts point.
  def sources
    {
      "code" => "#{source_url}/blob/master", "tree" => "#{source_url}/tree/master",
      "shop" => "#{address("SHOP_SOURCE_URL")}/blob/main", "site" => address("SHOP_URL")
    }
  end

  def source_url = address("SOURCE_URL")

  def address(name)
    url = ENV[name] || local(name) or raise "Set #{name}, see mise.local.toml."
    url.delete_suffix("/")
  end

  # A server started without mise still finds the address in development. Production needs the variable.
  def local(name)
    file = File.expand_path("../../mise.local.toml", __dir__)
    return if Bridgetown.env.production? || !File.exist?(file)

    File.read(file)[/^\s*#{name}\s*=\s*"([^"]+)"/, 1]
  end
end
