# Site configuration. Options: https://www.bridgetownrb.com/docs/configuration/options
Bridgetown.configure do |config|
  url ENV.fetch("SITE_URL", "")
  template_engine "erb"
  timezone "Europe/Berlin"

  # The variants are drafts and stay out of the published site.
  exclude [ "varianten" ] if Bridgetown.env.production?
end
