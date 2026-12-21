// On a phone every Short goes full screen when it starts; on a desktop it plays in the page.
// A chapter's Short opens in a dialog, plays at once, and stops when the dialog closes.
// On a phone, leaving full screen closes that dialog too, so the reader is back in the text.
export function vollbild() {
  const phone = matchMedia("(pointer: coarse) and (max-width: 48rem)")

  const fullScreen = (video) => {
    if (!phone.matches || document.fullscreenElement) return
    if (video.requestFullscreen) video.requestFullscreen().catch(() => {})
    else video.webkitEnterFullscreen?.()
  }

  document.querySelectorAll(".hero .short video").forEach((video) => {
    video.addEventListener("play", () => fullScreen(video))
  })

  document.querySelectorAll(".short-card").forEach((card) => {
    const dialog = card.querySelector("dialog")
    const video = dialog?.querySelector("video")
    if (!video) return
    card.querySelector(".short-open").addEventListener("click", () => {
      dialog.showModal()
      video.play().catch(() => {})
      fullScreen(video)
    })
    const leave = () => { if (phone.matches && dialog.open) dialog.close() }
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) leave() })
    video.addEventListener("webkitendfullscreen", leave)
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close() })
    dialog.addEventListener("close", () => video.pause())
  })
}
