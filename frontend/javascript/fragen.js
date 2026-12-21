// Questions at the end of a section, after Quantum Country. A wrong answer greys out and allows
// another try. The right one throws confetti and says why. Solved questions stay in this browser
// only, in localStorage: no login, nothing sent anywhere.
const KEY = "fragen"
const calm = matchMedia("(prefers-reduced-motion: reduce)")

const load = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY)) ?? []) } catch { return new Set() } }
const solved = load()
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify([ ...solved ])) } catch {} }

export function questions() {
  const all = [ ...document.querySelectorAll("[data-frage]") ]
  for (const question of all) {
    if (solved.has(question.dataset.frage)) solve(question)
    question.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-antwort]")
      if (!button || button.ariaDisabled || document.body.classList.contains("is-editing")) return
      if (button.dataset.antwort !== question.dataset.richtig) return miss(question, button)
      solve(question, button)
      solved.add(question.dataset.frage)
      keep()
      count(all)
    })
  }
  count(all)
}

// The button keeps its focus, so nobody loses their place. The status line reads out what happened.
function miss(question, button) {
  button.ariaDisabled = "true"
  button.classList.add("is-wrong")
  say(question, "Nicht ganz.", text(question, ".frage-tipp") ?? "Versuch es noch einmal.")
}

function solve(question, button) {
  question.classList.add("is-solved")
  for (const answer of question.querySelectorAll("button[data-antwort]")) {
    answer.ariaDisabled = "true"
    answer.classList.toggle("is-right", answer.dataset.antwort === question.dataset.richtig)
  }
  say(question, "Richtig.", text(question, ".frage-warum") ?? "")
  if (button && !calm.matches) confetti(button.getBoundingClientRect())
}

// A hidden field of the question, if it has a text. In development an empty one is still there.
function text(question, selector) {
  const field = question.querySelector(selector)
  return field?.textContent.trim() ? field : null
}

function say(question, first, rest) {
  const echo = question.querySelector(".frage-echo")
  echo.replaceChildren(Object.assign(document.createElement("b"), { textContent: first }), " ",
    ...(typeof rest === "string" ? [ rest ] : [ ...rest.cloneNode(true).childNodes ]))
}

// "3 von 5 Fragen" at the end of a variant, with a way to start over.
function count(all) {
  const box = document.querySelector("[data-fragen-stand]")
  if (!box || !all.length) return
  const done = all.filter((question) => solved.has(question.dataset.frage)).length
  box.querySelector("b").textContent = `${done} von ${all.length} Fragen`
  box.hidden = false
  box.querySelector("button").onclick = () => {
    for (const question of all) solved.delete(question.dataset.frage)
    keep()
    location.reload()
  }
}

// Paper in the page's own colours, thrown up from the answer and pulled down again. About a second.
function confetti({ left, top, width }) {
  const canvas = Object.assign(document.createElement("canvas"), { className: "konfetti", width: innerWidth, height: innerHeight })
  canvas.ariaHidden = "true"
  document.body.append(canvas)
  const context = canvas.getContext("2d")
  const style = getComputedStyle(document.documentElement)
  const colors = [ "--rose", "--dusk", "--java-i", "--rb-i", "--ts-i" ].map((name) => style.getPropertyValue(name))
  const pieces = Array.from({ length: 90 }, (_, index) => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.8
    const speed = 7 + Math.random() * 9
    return { x: left + Math.random() * width, y: top, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed,
      turn: Math.random() * 6, spin: (Math.random() - 0.5) * 0.4, size: 6 + Math.random() * 6, color: colors[index % colors.length] }
  })
  const start = performance.now()

  const draw = (now) => {
    const age = (now - start) / 1400
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.globalAlpha = Math.max(0, 1 - age * age)
    for (const piece of pieces) {
      piece.dx *= 0.97
      piece.dy = piece.dy * 0.97 + 0.45
      piece.x += piece.dx
      piece.y += piece.dy
      piece.turn += piece.spin
      context.setTransform(Math.cos(piece.turn), Math.sin(piece.turn), -Math.sin(piece.turn), Math.cos(piece.turn), piece.x, piece.y)
      context.fillStyle = piece.color
      context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, (piece.size / 2) * Math.cos(piece.turn * 3))
    }
    if (age < 1) requestAnimationFrame(draw)
    else canvas.remove()
  }
  requestAnimationFrame(draw)
}
