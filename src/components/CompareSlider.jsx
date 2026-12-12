import { useEffect, useState } from 'react'
import { MoveHorizontal } from 'lucide-react'

/**
 * Before/after comparison slider.
 *
 * The wrapper is sized to the AFTER image's natural aspect ratio (capped by
 * maxH), so nothing is stretched and the clip line means the same thing on both
 * layers. Both images share exactly the same rendered pixel box.
 */
export default function CompareSlider({ before, after, maxH = 460, className = '' }) {
  const [pos, setPos] = useState(50)
  const [box, setBox] = useState(null) // { w, h } in CSS px

  useEffect(() => {
    if (!after) return
    let cancelled = false
    const img = new Image()
    img.onload = () => {
      if (cancelled) return
      const scale = Math.min(1.6, maxH / img.naturalHeight, (window.innerWidth * 0.8) / img.naturalWidth)
      setBox({ w: img.naturalWidth * scale, h: img.naturalHeight * scale })
    }
    img.src = after
    return () => {
      cancelled = true
    }
  }, [after, maxH])

  if (!box) {
    return (
      <div className={`mx-auto flex items-center justify-center rounded-2xl bg-slate-100 ${className}`} style={{ height: maxH }}>
        <span className="text-sm text-slate-400">Measuring preview…</span>
      </div>
    )
  }

  return (
    <div
      className={`relative mx-auto inline-flex select-none items-center justify-center overflow-hidden rounded-lg shadow-md ${className}`}
      style={{ width: box.w, height: box.h }}
    >
      {/* checkerboard so transparency reads as transparency, not as white */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: 'conic-gradient(#e2e8f0 0 25%, #ffffff 0 50%, #e2e8f0 0 75%, #ffffff 0)',
          backgroundSize: '20px 20px',
        }}
      />
      <img src={before} alt="Before" className="absolute inset-0 h-full w-full object-contain" draggable={false} />
      <img
        src={after}
        alt="After"
        className="absolute inset-0 h-full w-full object-contain"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        draggable={false}
      />
      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_6px_rgba(0,0,0,0.5)]" style={{ left: `${pos}%` }}>
        <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-blue-600 text-white">
          <MoveHorizontal size={16} />
        </div>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={0.1}
        value={pos}
        onChange={(e) => setPos(+e.target.value)}
        className="absolute inset-x-0 bottom-3 z-10 mx-auto w-2/3 cursor-ew-resize accent-blue-600"
        aria-label="Comparison position"
      />
      <span className="absolute left-3 top-3 rounded-md bg-ink-900/70 px-2 py-1 text-[11px] font-bold text-white">AFTER</span>
      <span className="absolute right-3 top-3 rounded-md bg-ink-900/70 px-2 py-1 text-[11px] font-bold text-white">BEFORE</span>
    </div>
  )
}
