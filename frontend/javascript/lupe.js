// A screenshot in the gallery opens large in a dialog. Arrows, the arrow keys or a swipe
// go to the next or previous one; Escape or a tap on the picture closes it.
export function lupe() {
  const dialog = document.createElement("dialog")
  dialog.className = "lupe"
  dialog.innerHTML = `<img alt=""><button class="back" type="button" aria-label="Vorheriger Screenshot">‹</button>` +
    `<button class="next" type="button" aria-label="Nächster Screenshot">›</button><p class="count"></p>`
  document.body.append(dialog)

  const picture = dialog.querySelector("img")
  let images = []
  let index = 0

  const show = (to) => {
    index = (to + images.length) % images.length
    Object.assign(picture, { src: images[index].src, alt: images[index].alt })
    dialog.querySelector(".count").textContent = `${index + 1} / ${images.length}`
  }

  document.addEventListener("click", (event) => {
    const image = event.target.closest(".gal .shot img")
    if (!image) return
    images = [ ...image.closest(".gal").querySelectorAll(".shot img") ]
    show(images.indexOf(image))
    dialog.showModal()
  })

  dialog.querySelector(".back").addEventListener("click", () => show(index - 1))
  dialog.querySelector(".next").addEventListener("click", () => show(index + 1))
  picture.addEventListener("click", () => dialog.close())
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close() })
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(index - 1)
    if (event.key === "ArrowRight") show(index + 1)
  })

  let start = null
  dialog.addEventListener("touchstart", (event) => { start = event.touches[0].clientX }, { passive: true })
  dialog.addEventListener("touchend", (event) => {
    const moved = event.changedTouches[0].clientX - start
    if (Math.abs(moved) > 40) show(index + (moved < 0 ? 1 : -1))
  })
}
