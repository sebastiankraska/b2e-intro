# Haupttext Mitarbeiter-Shop

Der lange Text über den Mitarbeiter-Shop als statische Seite, gebaut mit [Bridgetown](https://www.bridgetownrb.com). Er liegt bewusst neben der Rails-App und nicht in ihr.

| Aufgabe | Befehl |
| --- | --- |
| Ruby und Node aus `mise.toml` aktivieren | `mise trust && mise install` |
| Abhängigkeiten installieren | `bundle install && npm install` |
| Lokal ansehen, mit Live-Reload | `bin/bridgetown start`, dann `http://localhost:4100/text/` |
| Texte im Browser bearbeiten | `bin/bridgetown start`, dann `http://localhost:4100/text/_editor/` |
| Für den Server bauen | `BRIDGETOWN_ENV=production bin/bridgetown deploy` |
| Veröffentlichen | `bin/clean-copy`, dann im öffentlichen Repo `git push`. GitHub Actions baut und lädt nach `/text` hoch. |

Das Ergebnis liegt in `output/`. Die Seite hat den Pfad `/text`, eingestellt in `config/initializers.rb`.

## Wo was steht

- `src/index.erb`: die Reihenfolge der Kapitel
- `src/_data/kapitel/`: die Texte, eine YAML-Datei pro Kapitel
- `config/abschnitte.yml`: welche Arten von Abschnitten es gibt und welche Felder sie haben
- `src/_partials/abschnitte/`: das HTML pro Art von Abschnitt
- `src/_partials/fest/`: Teile aus dem Code, etwa die Diagramme Checkout, Regeln und Workflow
- `src/_partials/_direktlinks.erb`: die Direktlinks, oben und im Fazit
- `src/_data/links.yml`: Adresse des Shops und des Repos
- `plugins/builders/links.rb`: Helper `shop_url`, `code_url`, `tree_url` und `repo_url`
- `frontend/styles/index.css`: das ganze CSS

Gestrichelte Kästen sind Platzhalter für Screenshots, Shorts, Diagramme, Live-Zahlen und die eingebettete KI-Demo.

`output/index.html` direkt als Datei geöffnet sieht ungestylt aus, weil CSS und JavaScript unter `/text/` liegen. Zum Ansehen immer den Server nehmen.

## Texte bearbeiten

Der Editor unter `/text/_editor/` zeigt die echte Seite. Klick in einen Text und tippe. Nach einer kurzen Pause steht die Änderung in der YAML-Datei des Kapitels.

- **Fett, kursiv, Code, Link:** Die kleine Leiste über einem Text oder Strg+B und Strg+I. Links zum Code des früheren Shops schreibst du als `code:pfad#L1-L2` oder `tree:ordner`, zum Code des neuen Shops, den die Varianten zeigen, als `shop:pfad#L1-L2`, Links in den Shop als `/pfad`, Anker als `#kapitel`.
- **Abschnitte und Bausteine:** Fährst du über einen Abschnitt, erscheint seine Leiste: verschieben, Spalte wählen, ausblenden, löschen, einen neuen Abschnitt danach einfügen. Karten, Nachrichten, Bilder und Zeilen haben eine eigene kleine Leiste. **Optionen** stellt ein, was man nicht tippt, etwa wer im Gespräch spricht.
- **Rückgängig und Wiederholen** gehen bis zum letzten Sichern.
- **Sichern** macht einen Commit mit allen geänderten Kapiteln. Der Git-Hook prüft ihn wie jeden anderen.

Der Editor läuft nur in der Entwicklung und nimmt nur Anfragen von diesem Rechner an. In der gebauten Seite ist nichts davon enthalten. Der Server prüft jeden Text gegen `config/abschnitte.yml` und erlaubt nur wenige HTML-Tags. Diagramme und Direktlinks kommen aus `src/_partials/fest/`. Sie lassen sich verschieben und ausblenden, aber nicht bearbeiten.

Code: `editor/` für die Oberfläche, `server/routes/editor.rb` für den Server, `plugins/haupttext/` für Prüfung, Speichern und Rückgängig.

## Adressen und Privates

Die Adressen der öffentlichen Shop-Repos kommen beim Bauen aus `SOURCE_URL` (der frühere Shop, `code:` und `tree:`) und `SHOP_SOURCE_URL` (der neue, `shop:`), lokal aus `mise.local.toml`. Links in den Shop sind relativ, weil die Seite auf der Domain des Shops liegt. Der Git-Hook in `.githooks/` prüft jeden Commit gegen `private/denylist.txt`. Das öffentliche Repo entsteht mit `bin/clean-copy`, wie beim Shop.
