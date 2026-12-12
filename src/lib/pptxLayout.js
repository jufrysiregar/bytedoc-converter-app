/**
 * Slide geometry helpers keep generated pages aligned with the PDF page size.
 */
export const SLIDE_W = 13.33
export const SLIDE_H = 7.5

/** Match PowerPoint page dimensions to the source PDF, using inches. */
export function slideDimensionsForPage(pageWidth, pageHeight) {
  const width = Math.max(1, pageWidth / 72)
  const height = Math.max(1, pageHeight / 72)
  const limit = 56
  const scale = Math.min(1, limit / width, limit / height)
  return { width: width * scale, height: height * scale }
}

/** Contain an image inside a slide: no cropping, no stretching, centred. */
export function fitToSlide(canvasWidth, canvasHeight, slideW = SLIDE_W, slideH = SLIDE_H) {
  if (!canvasWidth || !canvasHeight) return { x: 0, y: 0, w: slideW, h: slideH }
  const ratio = canvasWidth / canvasHeight
  let w = slideW
  let h = slideW / ratio
  if (h > slideH) {
    h = slideH
    w = slideH * ratio
  }
  return { x: (slideW - w) / 2, y: (slideH - h) / 2, w, h }
}
