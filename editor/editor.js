// The editor for the text. The real page sits in a frame, built by Bridgetown in development with
// data-field on every text. Typing saves the field after a short pause. Every other change goes to
// the server, which writes src/_data/kapitel. Bridgetown rebuilds, and the frame reloads.
const BASE = location.pathname.replace(/\/$/, "")
const SAVE_AFTER = 900
const RELOAD_WINDOW = 4000
const frame = document.querySelector(".ed-frame")
const status = document.querySelector(".ed-status")
const dialog = document.querySelector(".ed-dialog")
const bar = (name) => document.querySelector(`.ed-bar [data-do="${name}"]`)

let state = null
let doc = null
let dirty = null          // the field that was typed in and not saved yet
let timer = null
let reloadUntil = 0       // a rebuild before this time reloads the frame
let reloadTimer = null
let scrollAfterLoad = 0
let queue = Promise.resolve()
let buildFailed = false

// --- Server ----------------------------------------------------------------------------------

async function post(path, body = {}) {
  const response = await fetch(`${BASE}/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", "x-editor": "1" },
    body: JSON.stringify(body)
  })
  const answer = await response.json().catch(() => null)
  if (response.ok && answer) return answer
  throw new Error(answer?.error ?? "Das hat nicht geklappt. Läuft der Server noch?")
}

// One request after the other, so a fast second click works on the result of the first.
function send(path, body, { reload = true } = {}) {
  say("Speichert …")
  if (reload) reloadUntil = Date.now() + RELOAD_WINDOW
  const result = queue.then(() => post(path, body)).then((answer) => {
    state = answer
    if (reload) {
      reloadUntil = Date.now() + RELOAD_WINDOW
      // If no rebuild arrives, reload anyway.
      clearTimeout(reloadTimer)
      reloadTimer = setTimeout(reloadFrame, 2500)
    }
    drawBar()
    if (answer.saved) say(`Gesichert: ${answer.saved.join(", ")}`, false, "Ein Commit mit allen geänderten Kapiteln.")
    else if (path === "undo") say(`Rückgängig: ${answer.label}`)
    else if (path === "redo") say(`Wiederholt: ${answer.label}`)
    else say(answer.label ? `Gespeichert: ${answer.label}` : "Gespeichert")
    return answer
  })
  queue = result.catch(() => {})
  return result.catch((error) => { reloadUntil = 0; say(error.message, true); throw error })
}

const change = (kapitel, changes, options) => send("change", { kapitel, changes }, options)

function say(text, problem = false, detail = "") {
  status.replaceChildren(text, ...(detail ? [ " ", Object.assign(document.createElement("small"), { textContent: detail }) ] : []))
  status.classList.toggle("is-error", problem)
}

function drawBar() {
  const { undo, redo, unsaved } = state.journal
  bar("undo").disabled = !undo
  bar("undo").title = undo ? `Rückgängig: ${undo}` : ""
  bar("redo").disabled = !redo
  bar("redo").title = redo ? `Wiederholen: ${redo}` : ""
  bar("save").disabled = unsaved.length === 0
  bar("save").textContent = unsaved.length ? `Sichern (${unsaved.length})` : "Gesichert"
  bar("save").title = unsaved.length ? `Ungesichert: ${unsaved.join(", ")}` : "Alles ist im letzten Commit."
}

// --- Reloading the frame ---------------------------------------------------------------------

addEventListener("message", (event) => {
  if (event.origin !== location.origin || event.source !== frame.contentWindow) return
  if (event.data?.editor === "builderror") { buildFailed = true; say("Bridgetown konnte die Seite nicht bauen.", true, String(event.data.message).split("\n")[0]) }
  if (event.data?.editor === "rebuilt" && buildFailed) { buildFailed = false; say("Seite wieder gebaut") }
  if (event.data?.editor === "rebuilt" && Date.now() < reloadUntil) {
    clearTimeout(reloadTimer)
    reloadTimer = setTimeout(reloadFrame, 120)
  }
})

function reloadFrame() {
  clearTimeout(reloadTimer)
  if (!doc) return
  scrollAfterLoad = frame.contentWindow.scrollY
  frame.contentWindow.location.reload()
}

// Another page of the site, as the editor's frame shows it.
function openPage(address) {
  const url = new URL(address, frame.contentWindow.location.href)
  url.search = "editor"
  scrollAfterLoad = 0
  frame.contentWindow.location = url
}

// ?seite=varianten/eins/ starts with that page instead of the main text.
const page = new URLSearchParams(location.search).get("seite")
if (page) frame.src = `../${page.replace(/^\/+/, "")}?editor`

frame.addEventListener("load", () => {
  doc = frame.contentDocument
  prepare()
  frame.contentWindow.scrollTo(0, scrollAfterLoad)
})

// --- The page in the frame -------------------------------------------------------------------

const sectionOf = (element) => element?.closest?.("[data-section]")
const blockOf = (element) => element?.closest?.("[data-block-id]")
const chapterOf = (element) => sectionOf(element)?.dataset.kapitel
const sectionData = (element) => state.chapters[chapterOf(element)].sections.find(({ id }) => id === element.dataset.section)

function prepare() {
  const link = doc.createElement("link")
  Object.assign(link, { rel: "stylesheet", href: `${BASE}/editor.css` })
  doc.head.append(link)
  doc.body.classList.add("is-editing")
  doc.execCommand("defaultParagraphSeparator", false, "p")
  for (const field of doc.querySelectorAll("[data-field]")) {
    field.contentEditable = [ "text", "code" ].includes(field.dataset.kind) ? "plaintext-only" : "true"
    field.spellcheck = true
  }
  for (const section of doc.querySelectorAll("[data-section]")) {
    if (section.dataset.type === "fest") section.title = "Kommt aus dem Code. Verschieben und Ausblenden gehen, Tippen nicht."
  }
  // The answers of a question are buttons. A text inside a button does not take a cursor everywhere, so here they are plain boxes.
  for (const button of doc.querySelectorAll("[data-frage] button[data-antwort]")) {
    const box = doc.createElement("div")
    box.dataset.antwort = button.dataset.antwort
    box.append(...button.childNodes)
    button.replaceWith(box)
  }
  // Links in the page do not navigate while editing, except the bar between the variants, which
  // opens the next variant for editing. Ctrl or Cmd opens a link in a new tab.
  doc.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]")
    if (!link) return
    event.preventDefault()
    if (event.ctrlKey || event.metaKey) open(link.href, "_blank", "noopener")
    else if (link.closest('nav[aria-label="Varianten"]')) openPage(link.href)
  }, true)
  doc.addEventListener("input", (event) => { if (event.target.closest("[data-field]")) typed(event.target.closest("[data-field]")) })
  doc.addEventListener("focusout", (event) => { if (event.target === dirty) flush() })
  doc.addEventListener("focusin", (event) => formatBar(event.target.closest?.("[data-field]")))
  doc.addEventListener("keydown", keydown)
  doc.addEventListener("paste", paste)
  doc.addEventListener("mouseover", (event) => hover(event.target))
  doc.addEventListener("focusin", (event) => hover(event.target))
  frame.contentWindow.addEventListener("beforeunload", flush)
}

function keydown(event) {
  const field = event.target.closest?.("[data-field]")
  if (!field) return
  if (event.key === "Enter" && ![ "rich", "code" ].includes(field.dataset.kind)) {
    event.preventDefault()
    if (event.shiftKey && field.dataset.kind === "inline") doc.execCommand("insertLineBreak")
  }
  if (event.key === "Escape") field.blur()
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey) {
    const command = { b: "bold", i: "italic", z: "undo" }[event.key.toLowerCase()]
    if (command === "undo") return
    if (command && ![ "text", "code" ].includes(field.dataset.kind)) { event.preventDefault(); format(command) }
  }
}

// Pasted text arrives as plain text, so no foreign formatting gets into the files.
function paste(event) {
  const field = event.target.closest?.("[data-field]")
  if (!field) return
  event.preventDefault()
  const text = event.clipboardData.getData("text/plain")
  doc.execCommand("insertText", false, field.dataset.kind === "code" ? text : text.replace(/\s*\n\s*/g, " "))
}

// --- Saving a typed field --------------------------------------------------------------------

function typed(field) {
  if (dirty && dirty !== field) flush()
  dirty = field
  field.toggleAttribute("data-empty-now", field.textContent.trim() === "")
  clearTimeout(timer)
  timer = setTimeout(flush, SAVE_AFTER)
  say("Ungespeichert …")
}

function flush() {
  clearTimeout(timer)
  const field = dirty
  if (!field) return
  dirty = null
  const [ owner, name ] = field.dataset.field.split(".")
  const block = blockOf(field)
  const section = sectionOf(field)
  const value = { text: () => field.textContent.replace(/\s+/g, " ").trim(), code: () => field.textContent.trimEnd() }[field.dataset.kind]?.() ?? clean(field, field.dataset.kind)
  change(section.dataset.kapitel, [ { action: "set", section: section.dataset.section, block: block && block.dataset.blockId === owner ? owner : "", field: name, value } ], { reload: false })
    .catch(() => {})
}

// The HTML of a field in the subset the server accepts: b, i, code, q, br and links, in rich
// texts also paragraphs and lists. Anything else gives up its tag and keeps its text.
const INLINE = { B: "b", STRONG: "b", I: "i", EM: "i", CODE: "code", Q: "q", BR: "br", A: "a" }
const BLOCK = { P: "p", DIV: "p", UL: "ul", OL: "ol", LI: "li" }
const escapeText = (text) => text.replace(/ /g, " ").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const escapeAttribute = (text) => escapeText(text).replace(/"/g, "&quot;")

function serialize(node, rich) {
  let html = ""
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) { html += escapeText(child.data); continue }
    if (child.nodeType !== Node.ELEMENT_NODE || child.matches(".ed-tools")) continue
    const tag = INLINE[child.tagName] ?? (rich ? BLOCK[child.tagName] : null)
    const inner = serialize(child, rich && tag !== "p" && tag !== "li" ? rich : false)
    if (!tag) html += inner
    else if (tag === "br") html += "<br>"
    else if (!inner.replace(/<br>/g, "").trim()) continue
    else if (tag === "a") html += `<a href="${escapeAttribute(child.dataset.href || child.getAttribute("href") || "")}">${inner}</a>`
    else if (tag === "p" && child.classList.contains("note")) html += `<p class="note">${inner}</p>`
    else html += `<${tag}>${inner}</${tag}>`
  }
  return html
}

function clean(field, kind) {
  let html = serialize(field, kind === "rich").replace(/(<br>)+(?=<\/(p|li)>|$)/g, "").trim()
  if (kind !== "rich") return html.replace(/^(<br>)+/, "")
  // Text outside a paragraph or list gets its own paragraph.
  const parts = html.split(/(<(?:p|ul|ol)[^>]*>[\s\S]*?<\/(?:p|ul|ol)>)/).map((part) => part.trim()).filter(Boolean)
  return parts.map((part) => (/^<(p|ul|ol)[\s>]/.test(part) ? part : `<p>${part}</p>`)).join("")
}

// --- Formatting ------------------------------------------------------------------------------

let formatTools = null

function formatBar(field) {
  formatTools?.remove()
  formatTools = null
  if (!field || field.dataset.kind === "text") return
  const tools = doc.createElement("div")
  tools.className = "ed-tools ed-format"
  tools.setAttribute("role", "toolbar")
  tools.setAttribute("aria-label", "Formatieren")
  const buttons = [ [ "bold", "B", "Fett (Strg+B)" ], [ "italic", "I", "Kursiv (Strg+I)" ], [ "code", "</>", "Code" ], [ "link", "Link", "Link setzen oder ändern" ], [ "unlink", "Link weg", "Link entfernen" ] ]
  if (field.dataset.kind === "rich") buttons.push([ "list", "Liste", "Aufzählung an oder aus" ])
  for (const [ command, label, title ] of buttons) {
    const button = doc.createElement("button")
    Object.assign(button, { type: "button", textContent: label, title })
    button.addEventListener("mousedown", (event) => { event.preventDefault(); format(command) })
    tools.append(button)
  }
  doc.body.append(tools)
  const box = field.getBoundingClientRect()
  tools.style.top = `${Math.max(4, box.top + frame.contentWindow.scrollY - tools.offsetHeight - 6)}px`
  tools.style.left = `${Math.max(4, box.left + frame.contentWindow.scrollX)}px`
  formatTools = tools
}

function format(command) {
  const field = doc.activeElement?.closest?.("[data-field]")
  if (!field) return
  if (command === "bold" || command === "italic") doc.execCommand(command)
  if (command === "unlink") doc.execCommand("unlink")
  if (command === "list") doc.execCommand("insertUnorderedList")
  if (command === "code") toggleCode()
  if (command === "link") {
    const current = doc.getSelection().anchorNode?.parentElement?.closest("a")
    const href = prompt("Linkadresse: code:pfad#L1-L2 für den Code des früheren Shops, shop:pfad#L1-L2 für den neuen, tree:ordner, /pfad im Shop, #anker oder https://…", current?.dataset.href || current?.getAttribute("href") || "code:")
    if (!href) return
    if (current) { current.setAttribute("href", href); current.dataset.href = href } else doc.execCommand("createLink", false, href)
  }
  typed(field)
}

function toggleCode() {
  const selection = doc.getSelection()
  if (!selection.rangeCount) return
  const inside = selection.anchorNode?.parentElement?.closest("code")
  if (inside) { inside.replaceWith(...inside.childNodes); return }
  const range = selection.getRangeAt(0)
  if (range.collapsed) return
  const code = doc.createElement("code")
  code.append(range.extractContents())
  range.insertNode(code)
}

// --- Tools for sections and blocks -----------------------------------------------------------

let shown = { section: null, block: null }

function hover(target) {
  if (!state || !target?.closest || target.closest(".ed-tools")) return
  const section = sectionOf(target)
  const block = blockOf(target)
  if (section && section !== shown.section) { doc.querySelectorAll(".ed-tools.is-section").forEach((tools) => tools.remove()); section.prepend(sectionTools(section)); shown.section = section }
  if (block !== shown.block) {
    doc.querySelectorAll(".ed-tools.is-block").forEach((tools) => tools.remove())
    if (block) block.prepend(blockTools(block, section))
    shown.block = block
  }
}

function tools(kind, label) {
  const element = doc.createElement("div")
  element.className = `ed-tools is-${kind}`
  element.setAttribute("role", "toolbar")
  element.setAttribute("aria-label", label)
  element.contentEditable = "false"
  const name = doc.createElement("span")
  name.className = "ed-name"
  name.textContent = label
  element.append(name)
  return element
}

function tool(parent, label, title, action, disabled = false) {
  const button = doc.createElement("button")
  Object.assign(button, { type: "button", textContent: label, title, disabled })
  button.setAttribute("aria-label", title)
  button.addEventListener("click", (event) => { event.preventDefault(); event.stopPropagation(); action() })
  parent.append(button)
  return button
}

function sectionTools(element) {
  const data = sectionData(element)
  const type = state.types[data.type]
  const list = state.chapters[element.dataset.kapitel].sections
  const at = list.indexOf(data)
  const kapitel = element.dataset.kapitel
  const heading = shorten(element.querySelector("h1, h2, h3")?.textContent)
  const bar = tools("section", `${type.name}${heading ? `: ${heading}` : ""}${data.hidden ? " (ausgeblendet)" : ""}`)
  const send = (action, extra = {}) => change(kapitel, [ { action, section: data.id, ...extra } ])
  if (!type.pinned) {
    const previousPinned = at > 0 && state.types[list[at - 1].type].pinned
    tool(bar, "↑", "Abschnitt nach oben", () => send("move_section", { after: list[at - 2]?.id ?? "" }), at === 0 || previousPinned)
    tool(bar, "↓", "Abschnitt nach unten", () => send("move_section", { after: list[at + 1]?.id }), at === list.length - 1)
    const column = doc.createElement("select")
    column.title = "Spalte"
    column.setAttribute("aria-label", "Spalte")
    for (const [ value, label ] of [ [ "full", "Ganze Breite" ], [ "left", "Linke Spalte" ], [ "right", "Rechte Spalte" ] ]) column.append(new Option(label, value, false, data.column === value))
    column.addEventListener("change", () => send("set_column", { value: column.value }))
    bar.append(column)
    tool(bar, data.hidden ? "Einblenden" : "Ausblenden", data.hidden ? "Abschnitt wieder zeigen" : "Abschnitt verstecken, ohne ihn zu löschen", () => send(data.hidden ? "show_section" : "hide_section"))
  }
  if (optionFields(type.fields, data.id, element).length) tool(bar, "Optionen", "Weitere Einstellungen", () => options(kapitel, data, null, type))
  if (type.block) tool(bar, `+ ${type.block}`, `${type.block} am Anfang hinzufügen`, () => change(kapitel, [ { action: "add_block", section: data.id, after: "" } ]))
  const add = doc.createElement("select")
  add.setAttribute("aria-label", "Abschnitt danach einfügen")
  add.append(new Option("+ Abschnitt danach …", ""))
  for (const [ id, other ] of Object.entries(state.types)) if (!other.pinned) add.append(new Option(other.name, id))
  add.addEventListener("change", () => { if (add.value) change(kapitel, [ { action: "add_section", type: add.value, after: data.id, value: data.column } ]) })
  bar.append(add)
  if (!type.pinned) tool(bar, "Löschen", "Abschnitt löschen", () => { if (confirm(`${type.name} löschen? Rückgängig geht danach noch.`)) send("remove_section") })
  return bar
}

function blockTools(element, section) {
  const data = sectionData(section)
  const type = state.types[data.type]
  const at = data.blocks.findIndex(({ id }) => id === element.dataset.blockId)
  const block = data.blocks[at]
  const bar = tools("block", type.block)
  const send = (action, extra = {}) => change(section.dataset.kapitel, [ { action, section: data.id, block: block.id, ...extra } ])
  tool(bar, "↑", `${type.block} nach vorn`, () => send("move_block", { after: data.blocks[at - 2]?.id ?? "" }), at === 0)
  tool(bar, "↓", `${type.block} nach hinten`, () => send("move_block", { after: data.blocks[at + 1]?.id }), at === data.blocks.length - 1)
  if (optionFields(type.block_fields, block.id, element).length) tool(bar, "Optionen", "Weitere Einstellungen", () => options(section.dataset.kapitel, data, block, type))
  tool(bar, "+", `${type.block} danach einfügen`, () => send("add_block", { after: block.id }))
  tool(bar, "✕", `${type.block} löschen`, () => { if (confirm(`${type.block} löschen?`)) send("remove_block") })
  return bar
}

// Fields without a text in the page, and every choice, are set in a small dialog.
function optionFields(fields, owner, element) {
  return fields.filter((field) => field.kind === "select" || !element.querySelector(`[data-field="${CSS.escape(`${owner}.${field.id}`)}"]`))
}

function options(kapitel, section, block, type) {
  const element = block ? doc.querySelector(`[data-block-id="${CSS.escape(block.id)}"]`) : doc.querySelector(`[data-section="${CSS.escape(section.id)}"]`)
  const fields = optionFields(block ? type.block_fields : type.fields, (block ?? section).id, element)
  const settings = (block ?? section).settings ?? {}
  dialog.querySelector("h2").textContent = block ? `${type.block}: Optionen` : `${type.name}: Optionen`
  const box = dialog.querySelector(".ed-fields")
  box.replaceChildren()
  for (const field of fields) {
    const label = document.createElement("label")
    label.textContent = field.label
    const input = field.kind === "select" ? document.createElement("select") : document.createElement("input")
    if (field.kind === "select") for (const [ value, name ] of Object.entries(field.options)) input.append(new Option(name, value, false, settings[field.id] === value))
    else input.value = settings[field.id] ?? ""
    input.addEventListener("change", () => change(kapitel, [ { action: "set", section: section.id, block: block?.id ?? "", field: field.id, value: input.value } ]))
    label.append(input)
    box.append(label)
  }
  dialog.showModal()
}

const shorten = (text = "") => { text = text.replace(/\s+/g, " ").trim(); return text.length > 40 ? `${text.slice(0, 39)}…` : text }

// --- The bar ---------------------------------------------------------------------------------

bar("undo").addEventListener("click", () => { flush(); send("undo") })
bar("redo").addEventListener("click", () => { flush(); send("redo") })
bar("save").addEventListener("click", async () => { flush(); await queue; send("save", {}, { reload: false }) })
for (const button of document.querySelectorAll('[data-do="width"]')) {
  button.addEventListener("click", () => {
    frame.style.maxWidth = button.dataset.width ? `${button.dataset.width}px` : ""
    for (const other of document.querySelectorAll('[data-do="width"]')) other.setAttribute("aria-pressed", other === button)
  })
}
addEventListener("beforeunload", (event) => { if (dirty) { flush(); event.preventDefault() } })

state = await (await fetch(`${BASE}/state`)).json()
drawBar()
say("Bereit", false, "Klick einen Text an und tippe. Sichern macht einen Commit.")
// The frame may have loaded before this script.
const loaded = frame.contentDocument
if (loaded?.readyState === "complete" && loaded.location.href !== "about:blank" && !loaded.body.classList.contains("is-editing")) { doc = loaded; prepare() }
