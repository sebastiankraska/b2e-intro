# Site configuration. Options: https://www.bridgetownrb.com/docs/configuration/options
Bridgetown.configure do |config|
  url ENV.fetch("SITE_URL", "")
  template_engine "erb"
  timezone "Europe/Berlin"
end
