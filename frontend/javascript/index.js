import "$styles/index.css"
import { questions } from "./fragen.js"
import { shorts } from "./shorts.js"
import { lupe } from "./lupe.js"
import { vollbild } from "./vollbild.js"

// On small screens a table row becomes a card. Each cell gets its column name as a label.
function labelStackedCells() {
  for (const cell of document.querySelectorAll(".stack td:not([data-l])")) {
    let column = 0
    let previous = cell
    while ((previous = previous.previousElementSibling)) column += previous.colSpan
    cell.dataset.l = cell.closest("table").rows[0].cells[column]?.textContent || ""
  }
}

labelStackedCells()

// The chapter bar marks the chapter being read. On a narrow screen it scrolls along, so the
// marked chapter stays in view.
function followChapters() {
  const nav = document.querySelector('nav[aria-label="Kapitel"]')
  if (!nav) return
  const bar = nav.querySelector(".wrap")
  const links = [ ...nav.querySelectorAll('a[href^="#"]') ]
  const chapters = links.map((link) => [ link, document.getElementById(link.hash.slice(1)) ]).filter(([ , chapter ]) => chapter)
  const smooth = matchMedia("(prefers-reduced-motion: no-preference)").matches ? "smooth" : "auto"
  let current = null
  let waiting = false

  const update = () => {
    waiting = false
    // A chapter counts once its top has passed the upper third of the window.
    const line = nav.offsetHeight + innerHeight / 3
    let reading = null
    for (const [ link, chapter ] of chapters) if (chapter.getBoundingClientRect().top <= line) reading = link
    if (reading === current) return
    current?.removeAttribute("aria-current")
    current = reading
    if (!current) return
    current.setAttribute("aria-current", "location")
    const link = current.getBoundingClientRect()
    const left = bar.scrollLeft + link.left - bar.getBoundingClientRect().left - (bar.clientWidth - link.width) / 2
    bar.scrollTo({ left: Math.max(0, left), behavior: smooth })
  }

  addEventListener("scroll", () => { if (!waiting) { waiting = true; requestAnimationFrame(update) } }, { passive: true })
  addEventListener("resize", update)
  update()
}

followChapters()

// Auto follows the system. Light and dark stay in this browser until somebody switches back.
// On a phone only the circle shows; the label still names the scheme.
function themeToggle() {
  const button = document.querySelector("[data-theme-toggle]")
  if (!button) return
  const names = { auto: "Auto", light: "Hell", dark: "Dunkel" }
  const next = { auto: "light", light: "dark", dark: "auto" }
  let theme = document.documentElement.dataset.theme || "auto"

  const show = () => {
    button.firstElementChild.textContent = names[theme]
    button.dataset.state = theme
    button.setAttribute("aria-label", `Farbschema: ${names[theme]}. Klick wechselt zu ${names[next[theme]]}.`)
  }

  button.addEventListener("click", () => {
    theme = next[theme]
    if (theme === "auto") delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = theme
    try { theme === "auto" ? localStorage.removeItem("theme") : localStorage.setItem("theme", theme) } catch {}
    show()
  })
  show()
  button.hidden = false
}

themeToggle()

questions()
shorts()
lupe()
vollbild()
