// On a phone the intro's Short goes full screen when it starts; on a desktop it plays in the page.
// A chapter's Short opens in a dialog, plays at once, and stops when the dialog closes.
export function vollbild() {
  const phone = matchMedia("(pointer: coarse) and (max-width: 48rem)")

  document.querySelectorAll(".hero .short video").forEach((video) => {
    video.addEventListener("play", () => {
      if (!phone.matches || document.fullscreenElement) return
      if (video.requestFullscreen) video.requestFullscreen().catch(() => {})
      else video.webkitEnterFullscreen?.()
    })
  })

  document.querySelectorAll(".short-card").forEach((card) => {
    const dialog = card.querySelector("dialog")
    const video = dialog?.querySelector("video")
    if (!video) return
    card.querySelector(".short-open").addEventListener("click", () => {
      dialog.showModal()
      video.play().catch(() => {})
    })
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close() })
    dialog.addEventListener("close", () => video.pause())
  })
}
