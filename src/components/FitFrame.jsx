import { useEffect, useState } from 'react'

/**
 * Renders an image inside a wrapper that matches the image's NATURAL aspect ratio
 * (capped by maxH), so backgrounds/colours hug the photo instead of filling a
 * wide box, no horizontal stretching anywhere.
 */
export default function FitFrame({ src, alt, background, className = '', maxH = 460, children = null, imgClassName = '' }) {
  const [box, setBox] = useState(null)

  useEffect(() => {
    if (!src) {
      setBox(null)
      return
    }
    let cancelled = false
    const img = new Image()
    img.onload = () => {
      if (cancelled) return
      const scale = Math.min(1.6, maxH / img.naturalHeight, (window.innerWidth * 0.8) / img.naturalWidth)
      // fractional px on purpose: keeps wrapper aspect identical to the image aspect
      setBox({ w: img.naturalWidth * scale, h: img.naturalHeight * scale })
    }
    img.src = src
    return () => {
      cancelled = true
    }
  }, [src, maxH])

  if (!src || !box) {
    return (
      <div className={`mx-auto flex items-center justify-center rounded-lg bg-white text-sm text-slate-400 shadow-sm ${className}`} style={{ height: maxH / 2 }}>
        {src ? 'Measuring preview…' : 'Preview appears here.'}
      </div>
    )
  }

  return (
    <div
      className={`relative mx-auto inline-flex items-center justify-center overflow-hidden rounded-lg shadow-md ${className}`}
      style={{ width: box.w, height: box.h, ...background }}
    >
      <img src={src} alt={alt} className={`h-full w-full object-contain ${imgClassName}`} draggable={false} />
      {children}
    </div>
  )
}
