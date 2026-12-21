# b2e-intro

**Live:** the intro page, at the website in this repository's About box.
**Sister projects:** [b2e-shop](../../../b2e-shop) is the shop itself. [b2e-ai](../../../b2e-ai), the KI demo, replays an incident an AI agent solves over MCP.

The intro page for a small employee shop in Ruby on Rails: what the shop is and how it is built, Rails in real code, CI/CD, the MCP connection, and whether Rails holds up in times of AI. It is a static site built with [Bridgetown](https://www.bridgetownrb.com). The page is in German.

![The intro page](docs/screenshots/intro.webp)

## Run it

```sh
mise trust && mise install
bundle install && npm install
bin/bridgetown start          # http://localhost:4100, editor at /_editor/
```

The links to the shop, the demo and the code come from `SHOP_URL`, `DEMO_URL`, `SOURCE_URL` and `SHOP_SOURCE_URL`, for example in a `mise.local.toml`. Set them locally like that; GitHub sets them for the build.

## How it is built

- Chapters are YAML in `src/_data/kapitel/`. Their section types and fields are in `config/abschnitte.yml`, and each type has a partial in `src/_partials/abschnitte/`.
- The editor at `/_editor/` changes the YAML in the browser. It runs in development only.
- `src/_partials/fest/` holds fixed sections, for example the links and the diagrams.

## Publish

On every push to `main`, `.github/workflows/publish.yml` builds the site and syncs it to S3 behind CloudFront. It logs in to AWS over GitHub OIDC, with no stored keys. The infrastructure is in b2e-shop, `infra/intro.tf`.

`bin/check-public` fails if a tracked file holds a private term.
