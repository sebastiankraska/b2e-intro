// On a phone every Short goes full screen when it starts. On a desktop it opens in a gallery:
// the whole window, a grey veil, and „Minimieren“ and „Schließen“ below.
// „Minimieren“, or leaving full screen while it plays, keeps the Short going: small, in the corner or as
// a bar at the bottom, so the reader can listen and scroll. One Short plays at a time.
export function vollbild() {
  const phone = matchMedia("(pointer: coarse) and (max-width: 48rem)")
  const shorts = []

  const bar = document.createElement("aside")
  bar.className = "mini"
  bar.hidden = true
  bar.ariaLabel = "Short läuft weiter"
  bar.innerHTML = `<div class="screen" title="Groß ansehen"></div><b></b>
    <button class="pause"></button><button class="big" aria-label="Groß ansehen">⤢</button><button class="stop" aria-label="Short beenden">✕</button>`
  document.body.append(bar)
  const [screen, title, pause] = bar.querySelectorAll(".screen, b, .pause")
  let small = null    // the Short that plays in the bar
  let putBack = null  // returns its video to its place in the page

  const fullScreen = (video) => {
    if (document.fullscreenElement) return
    if (video.requestFullscreen) video.requestFullscreen().catch(() => {})
    else video.webkitEnterFullscreen?.()
  }

  // A box of the element's size takes its place, so the page does not jump while it is away.
  // For a video it shows the poster, and a click on it brings the video back.
  const holdPlace = (element, open) => {
    const stand = document.createElement("div")
    Object.assign(stand.style, { width: `${element.offsetWidth}px`, height: `${element.offsetHeight}px` })
    if (open) {
      stand.className = "stand"
      stand.title = "Groß ansehen"
      stand.style.backgroundImage = `url("${element.poster}")`
      stand.addEventListener("click", open)
    }
    element.replaceWith(stand)
    return () => stand.replaceWith(element)
  }

  const sync = () => {
    if (!small) return
    pause.textContent = small.video.paused ? "▶︎" : "❚❚"
    pause.ariaLabel = small.video.paused ? "Weiter" : "Pause"
  }

  const shrink = (short) => {
    if (small === short) return
    if (small) stop()
    small = short
    putBack = holdPlace(short.video, short.open)
    short.video.controls = false
    title.textContent = short.title
    screen.append(short.video)
    bar.hidden = false
    sync()
  }

  const unshrink = () => {
    const short = small
    short.video.controls = true
    putBack()
    small = null
    bar.hidden = true
    return short
  }

  const stop = () => unshrink().video.pause()

  pause.addEventListener("click", () => small.video.paused ? small.video.play() : small.video.pause())
  bar.querySelector(".stop").addEventListener("click", stop)
  for (const big of [screen, bar.querySelector(".big")]) big.addEventListener("click", () => small.open())

  document.addEventListener("play", ({ target }) => {
    if (small && small.video !== target) stop()
    for (const { video } of shorts) if (video !== target) video.pause()
  }, true)

  // A Short opens with open(). Its gallery closes with „Minimieren“ (returnValue "klein") or stops it.
  // Opening a Short that plays small takes it back from the bar first.
  const add = (video, dialog, open) => {
    const short = { video, title: video.ariaLabel.replace("Short: ", "") }
    short.open = () => {
      if (small === short) unshrink()
      open()
    }
    shorts.push(short)
    const leave = () => {
      if (!phone.matches) return
      if (dialog.open) dialog.close(video.paused ? "" : "klein")
      else if (!video.paused) shrink(short)
    }
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) leave() })
    video.addEventListener("webkitendfullscreen", leave)
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close("") })
    dialog.addEventListener("cancel", () => { dialog.returnValue = "" })
    dialog.addEventListener("close", () => {
      if (dialog.returnValue !== "klein") video.pause()
      else shrink(short)
    })
    video.addEventListener("ended", () => { if (small === short) stop() })
    video.addEventListener("play", sync)
    video.addEventListener("pause", sync)
    return short
  }

  // The intro's Short moves into its gallery when it starts, and back to its place when that closes.
  document.querySelectorAll(".hero figure.short").forEach((figure) => {
    const video = figure.querySelector("video")
    const dialog = figure.nextElementSibling
    let comeBack = null
    dialog.addEventListener("close", () => comeBack?.())
    const short = add(video, dialog, () => {
      if (phone.matches) return fullScreen(video)
      comeBack = holdPlace(figure)
      dialog.prepend(figure)
      dialog.returnValue = ""
      dialog.showModal()
      video.play().catch(() => {})
    })
    video.addEventListener("play", () => { if (!dialog.open && small !== short) short.open() })
  })

  // A chapter's Short opens from its tile.
  document.querySelectorAll(".short-card").forEach((card) => {
    const dialog = card.querySelector("dialog")
    const video = dialog?.querySelector("video")
    if (!video) return
    const short = add(video, dialog, () => {
      dialog.returnValue = ""
      dialog.showModal()
      video.play().catch(() => {})
      if (phone.matches) fullScreen(video)
    })
    card.querySelector(".short-open").addEventListener("click", short.open)
  })
}
