// The three orders for a section's Short, built from its Drehbuch as the page shows it right now:
// a subagent records the screen, HeyGen records the avatar, another subagent cuts both together.
// Addresses come from the links at the top of the page, so none of them is in a file.

const TOOLS = "~/Work/tries/shorts-tools"
const text = (element) => element?.innerText.trim() ?? ""
const link = (name) => [ ...document.querySelectorAll('.links[aria-label="Links"] a') ].find((a) => text(a.querySelector("b")) === name)?.href

function script(article) {
  const scenes = [ ...article.querySelectorAll(".szene[data-block-id]") ].map((scene, index) => ({
    mark: `s${index + 1}`, zeit: text(scene.querySelector(".zeit")), aufnahme: text(scene.querySelector(".aufnahme")), sagt: text(scene.querySelector(".sagt"))
  }))
  const nummer = article.dataset.nummer
  return { id: `b${nummer}`, nummer, name: text(article.querySelector("h3")), botschaft: text(article.querySelector(".botschaft")), scenes }
}

const orders = {
  aufnahme: (s) => `Nimm den Screencast für Short ${s.nummer} auf: „${s.name}“.
Botschaft: ${s.botschaft}

Werkzeug: ${TOOLS}. Lies zuerst README.md, besonders „Lessons“. Schreib in record.mjs eine Funktion für "${s.id}" und starte jede Szene mit mark("<name>"), so wie unten benannt. Aufnahme: node record.mjs ${s.id} out, also out/${s.id}.mp4 und out/${s.id}.events.json. 9:16, 432×768 CSS-Pixel bei deviceScaleFactor 2.5.

Shop: ${link("Shop")} (anmelden über die Demo-Logins auf der Anmeldeseite)
KI-Demo: ${link("KI-Demo")}
Code: ${link("b2e-shop")}

Szenen. Aufnehmen, was unter „Aufnahme“ steht. Der gesprochene Text zeigt nur, wie lange und wozu:
${s.scenes.map((c) => `- ${c.mark} (${c.zeit} s): ${c.aufnahme}\n  Avatar sagt: ${c.sagt}`).join("\n")}

Regeln:
- Keine Adressleiste, kein Browser-Rahmen, kein Postfach.
- Nie den Namen des Besitzers, einen GitHub-Account oder eine Domain im Bild. Code zeigst du im Editor oder Terminal, nicht auf github.com.
- Alles, worum es geht, liegt oberhalb von CSS-y 440. Darunter liegt später die Karte des Avatars.
- Keine Last auf dem Shop: kein Lasttest, höchstens ein einzelner Bestelltest.
- Prüf vorher, ob Selektoren und Abläufe in record.mjs noch zum Shop passen.
- Schreib auch shorts/${s.id}.de.json mit recording "out/${s.id}", avatar "avatars/${s.id}.de.avatar.mp4", avatar_key "green" und einem Segment pro Szene: name = mark, text = was der Avatar sagt.
- Melde, welche Szenen nicht gingen und warum. Committe in ${TOOLS}, pushe nicht.`,

  heygen: (s) => `Erstelle einen Clip mit meinem Avatar, hochkant 9:16, auf Deutsch.
- Hintergrund einfarbig grün, #00FF00, ohne Muster, Schatten oder Verlauf.
- Ruhige Hände, kaum Gesten, ruhiges Tempo.
- Sprich den Text unten wörtlich, ohne etwas wegzulassen oder hinzuzufügen.
- Nach jedem Absatz eine Pause von etwa einer Sekunde.
- Keine Musik, keine Untertitel, keine Einblendungen, keine Schnitte.

Text:
${s.scenes.map((c) => c.sagt).filter(Boolean).join("\n\n")}`,

  schnitt: (s) => `Schneide Short ${s.nummer} zusammen: „${s.name}“.
Botschaft: ${s.botschaft}

Werkzeug: ${TOOLS}, compose.py. Lies zuerst README.md, besonders „Lessons“.
Eingang: der Screencast out/${s.id}.mp4 mit out/${s.id}.events.json und der HeyGen-Clip avatars/${s.id}.de.avatar.mp4, den ich bereitstelle. Fehlt einer, sag es und hör auf.
Aufruf: python3 compose.py shorts/${s.id}.de.json out/short-${s.id}.de.mp4

- Avatar vor #00FF00 mit chromakey und despill freistellen, in der abgerundeten Karte unten, 64 px Rand, Rahmen gelb #F5A524, Beschriftung „KI-Avatar“.
- Ton nur vom Avatar, keine Musik.
- Szene i läuft, solange Absatz i gesprochen wird. Schnitte an die Pausen nach jedem Absatz. Segmente höchstens um 0,6 bis 1,8 strecken.
- Untertitel weiß in der Karte, nach Zeichen getimt, wörtlich:
${s.scenes.map((c) => `  ${c.mark}: ${c.sagt}`).join("\n")}
- Dazu ein Poster als .jpg und die Untertitel als .vtt neben dem Video.
- Sieh dir das Ergebnis an, mindestens ein Bild pro Szene: Bild und Satz passen zusammen, nichts Wichtiges liegt unter der Karte, keine Adresse und kein Name ist zu sehen oder zu hören.
- Melde Pfad, Länge und was nicht passt. Committe nichts aus avatars/ oder out/.`
}

export function shorts() {
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-auftrag]")
    if (!button) return
    const article = button.closest("[data-drehbuch]")
    await navigator.clipboard.writeText(orders[button.dataset.auftrag](script(article)))
    article.querySelector("[data-auftrag-status]").textContent = `${button.textContent.replace(" kopieren", "")} kopiert.`
  })
}
