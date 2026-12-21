// On a phone every Short goes full screen when it starts. On a desktop it opens in a gallery:
// the whole window, a grey veil, and „Schließen“ below. A click on the grey closes it too.
// The intro's Short moves into its gallery when it starts; a chapter's Short opens from its tile.
export function vollbild() {
  const phone = matchMedia("(pointer: coarse) and (max-width: 48rem)")

  const fullScreen = (video) => {
    if (document.fullscreenElement) return
    if (video.requestFullscreen) video.requestFullscreen().catch(() => {})
    else video.webkitEnterFullscreen?.()
  }

  // Leaving full screen on a phone closes the gallery too, so the reader is back in the text.
  const gallery = (dialog, video) => {
    const leave = () => { if (phone.matches && dialog.open) dialog.close() }
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) leave() })
    video.addEventListener("webkitendfullscreen", leave)
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close() })
    dialog.addEventListener("close", () => video.pause())
  }

  document.querySelectorAll(".hero figure.short").forEach((figure) => {
    const video = figure.querySelector("video")
    const dialog = figure.nextElementSibling
    const stand = document.createElement("div") // keeps the Short's place while it is away
    gallery(dialog, video)
    video.addEventListener("play", () => {
      if (phone.matches) return fullScreen(video)
      if (dialog.open) return
      Object.assign(stand.style, { width: `${figure.offsetWidth}px`, height: `${figure.offsetHeight}px` })
      figure.replaceWith(stand)
      dialog.prepend(figure)
      dialog.showModal()
      video.play().catch(() => {})
    })
    dialog.addEventListener("close", () => stand.replaceWith(figure))
  })

  document.querySelectorAll(".short-card").forEach((card) => {
    const dialog = card.querySelector("dialog")
    const video = dialog?.querySelector("video")
    if (!video) return
    gallery(dialog, video)
    card.querySelector(".short-open").addEventListener("click", () => {
      dialog.showModal()
      video.play().catch(() => {})
      if (phone.matches) fullScreen(video)
    })
  })
}
