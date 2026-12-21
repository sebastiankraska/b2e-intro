// On a phone every Short goes full screen when it starts. On a desktop it opens in a gallery:
// the whole window, a grey veil, and „Weiterhören“ and „Schließen“ below.
// „Weiterhören“, or leaving full screen while it plays, keeps the Short going. Out of sight it plays on
// small, in the corner or as a bar at the bottom, so the reader can listen and scroll. One Short plays at a time.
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
  const holdPlace = (element) => {
    const stand = document.createElement("div")
    Object.assign(stand.style, { width: `${element.offsetWidth}px`, height: `${element.offsetHeight}px` })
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
    putBack = holdPlace(short.video)
    short.video.controls = false
    title.textContent = short.title
    screen.append(short.video)
    bar.hidden = false
    short.video.play().catch(() => {})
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
  for (const big of [screen, bar.querySelector(".big")]) big.addEventListener("click", () => unshrink().open())

  document.addEventListener("play", ({ target }) => {
    if (small && small.video !== target) stop()
    for (const { video } of shorts) if (video !== target) video.pause()
  }, true)

  // A Short opens with open(). Its gallery closes with „Weiterhören“ (returnValue "weiter") or stops it.
  const add = (video, dialog, open) => {
    const short = { video, open, title: video.ariaLabel.replace("Short: ", "") }
    shorts.push(short)
    const leave = () => { if (phone.matches && dialog.open) dialog.close(video.paused ? "" : "weiter") }
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) leave() })
    video.addEventListener("webkitendfullscreen", leave)
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close("") })
    dialog.addEventListener("cancel", () => { dialog.returnValue = "" })
    dialog.addEventListener("close", () => {
      if (dialog.returnValue !== "weiter") video.pause()
      else if (!short.inView) shrink(short)
    })
    video.addEventListener("ended", () => { if (small === short) stop() })
    video.addEventListener("play", sync)
    video.addEventListener("pause", sync)
    return short
  }

  // The intro's Short moves into its gallery when it starts. Playing on, it stays in its place
  // while that is in view, and goes small when the reader scrolls on.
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
    new IntersectionObserver(([entry]) => {
      short.inView = entry.isIntersecting
      if (video.paused || dialog.open) return
      if (!short.inView) shrink(short)
      else if (small === short) unshrink()
    }).observe(figure)
  })

  // A chapter's Short opens from its tile; its place is in the gallery, so playing on it goes small.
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
