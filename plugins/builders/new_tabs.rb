# Every link off this page opens in a new tab, so the reader keeps their place in the long text.
class Builders::NewTabs < SiteBuilder
  def build
    hook :resources, :post_render do |resource|
      resource.output = resource.output.gsub(/<a (?![^>]*\btarget=)(?=[^>]*\bhref="https?:)/, '<a target="_blank" rel="noopener" ')
    end
  end
end
