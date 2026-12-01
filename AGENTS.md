# Working on the long-form text

This repository is a static Bridgetown site with one long German text about the employee shop. It lives next to the Rails shop on purpose: the shop's code never learns about it. The [README](README.md) lists the commands and where each part lives. A local handover with the owner's goals and the current state is in `private/HANDOVER.md` when it exists. Read it first.

| Task | Command |
| --- | --- |
| Preview with live reload | `bin/bridgetown start`, then `http://localhost:4100/text/` |
| Edit texts in the browser | `bin/bridgetown start`, then `http://localhost:4100/text/_editor/` |
| Build for the server | `BRIDGETOWN_ENV=production bin/bridgetown deploy` |
| Build the public copy (one commit, neutral date) | `PUBLIC_EMAIL=<noreply address> bin/clean-copy ../mitarbeiter-shop-text` |
| Go live under /text | push the public copy; `.github/workflows/publish.yml` builds and uploads |

## Where the text lives

The texts are in `src/_data/kapitel/<chapter>.yml`, not in HTML. Each chapter is a list of sections whose types and fields are defined in `config/abschnitte.yml` and rendered by `src/_partials/abschnitte/_<type>.erb`. Change a text in its YAML file. Links in texts use `code:path#Lx-Ly` or `tree:path` for the earlier shop the main page describes, `shop:path#Lx-Ly` for the new shop the variants quote, `/path` or `#anchor`, never a full repository address. The owner edits the same files with the editor at `/text/_editor/`, so keep the files in the format `YAML.dump(data, line_width: -1)` writes.

## Rules

- The text is German. Code, comments and commit messages are English.
- German text follows the shop's `docs/GLOSSAR.md`: generic masculine ("Mitarbeiter", never gendered forms), English IT terms where they are common (Tool, Button, Rollback, Queue, Header, Secret), German number format.
- Every fact comes from the shop's repository or a linked source. Link code with `code_url "path#Lx-Ly"` and check that the lines still say what the text claims.
- No shop domain, repository address, personal name, work times or employer hints in tracked files. Shop links are relative paths. The repository address comes from `SOURCE_URL`. The pre-commit hook checks every commit against `private/denylist.txt`. Never open that file.
- `private/` and `mise.local.toml` are never committed.
- Ask before adding gems or npm packages.
- Look at every layout change in a browser screenshot, desktop (1280 px) and phone (390 px), before showing it to the owner.
- Publish only through `bin/clean-copy`, never by pushing this repository's own history.
