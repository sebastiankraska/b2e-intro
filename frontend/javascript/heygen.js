// The order for HeyGen: how the clip must look, then what the avatar says, word for word.
// One scene is one paragraph. The pause after each paragraph is where compose.py cuts.
const ORDER = `Erstelle einen Clip mit meinem Avatar, hochkant 9:16.
- Hintergrund einfarbig grün, #00FF00, ohne Muster, Schatten oder Verlauf.
- Ruhige Hände, kaum Gesten.
- Sprich den Text unten wörtlich, ohne etwas wegzulassen oder hinzuzufügen.
- Nach jedem Absatz eine Pause von etwa einer Sekunde.
- Keine Musik, keine Untertitel, keine Einblendungen, keine Schnitte.

Text:
`

const spoken = (script) => [ ...script.querySelectorAll(".sagt") ].map((scene) => scene.innerText.trim()).filter(Boolean)

export function heygen() {
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-heygen]")
    if (!button) return
    const script = button.closest("[data-drehbuch]")
    await navigator.clipboard.writeText(ORDER + spoken(script).join("\n\n"))
    script.querySelector("[data-heygen-status]").textContent = "Kopiert. In HeyGen einfügen."
  })
}
