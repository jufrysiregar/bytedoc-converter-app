import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { centreCrop, containFit, moveRect, normaliseRect, resizeRect } from '../lib/cropMath.js'

const STAGE_PAD = 24
const HANDLES = [
  ['nw', 'top-0 left-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize'],
  ['ne', 'top-0 right-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize'],
  ['sw', 'bottom-0 left-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize'],
  ['se', 'bottom-0 right-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize'],
]

/**
 * Classic photo-editor crop: the FULL photo is shown (contained, so there are no
 * blank strips), everything outside the box is dimmed, and a bright box locked to
 * the chosen aspect ratio can be dragged anywhere and resized from its corners,
 * always clamped inside the photo.
 *
 * The box is stored in SOURCE pixels, so the exported rect is exactly what is
 * visible. All geometry comes from src/lib/cropMath.js, which the audit unit-tests.
 */
export default function CropFrame({ src, swapKey, sourceW, sourceH, ratio, onChange, alt = '', interactive = true, overlay = null }) {
  const areaRef = useRef(null)
  const [stage, setStage] = useState({ w: 0, h: 0 })
  const [rect, setRect] = useState(null)
  const drag = useRef(null)

  useLayoutEffect(() => {
    const el = areaRef.current
    if (!el) return undefined
    const measure = () => setStage({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /* a new preset or a new photo gets a fresh centred box (source space, so a
     window resize never throws the user's framing away) */
  useEffect(() => {
    if (sourceW > 0 && sourceH > 0 && ratio > 0) setRect(centreCrop(sourceW, sourceH, ratio))
  }, [ratio, sourceW, sourceH])

  const fit = containFit(stage.w - STAGE_PAD, stage.h - STAGE_PAD, sourceW, sourceH)
  const scale = fit?.scale || 0

  /* publish the visible rect in source pixels */
  useEffect(() => {
    if (onChange && rect) onChange(normaliseRect(rect, sourceW, sourceH, ratio))
  }, [onChange, rect, sourceW, sourceH, ratio])

  const onDown = useCallback(
    (mode, corner) => (e) => {
      if (!scale) return
      e.stopPropagation()
      e.currentTarget.setPointerCapture?.(e.pointerId)
      drag.current = { mode, corner, cx: e.clientX, cy: e.clientY, from: rect }
    },
    [rect, scale]
  )

  const onMove = useCallback(
    (e) => {
      const d = drag.current
      if (!d || !rect || !scale) return
      const dx = (e.clientX - d.cx) / scale
      const dy = (e.clientY - d.cy) / scale
      setRect(
        d.mode === 'move'
          ? moveRect(d.from, dx, dy, sourceW, sourceH)
          : resizeRect(d.from, d.corner, dx, dy, sourceW, sourceH, ratio)
      )
    },
    [rect, scale, sourceW, sourceH, ratio]
  )

  const onUp = useCallback(() => {
    drag.current = null
  }, [])

  const box = fit && rect ? { l: rect.x * scale, t: rect.y * scale, w: rect.w * scale, h: rect.h * scale } : null

  return (
    <div ref={areaRef} className="relative flex h-full w-full items-center justify-center">
      {fit && (
        <div className="relative touch-none select-none" style={{ width: fit.w, height: fit.h }}>
          <img
            key={swapKey}
            src={src}
            alt={alt}
            draggable="false"
            className="bg-swap absolute inset-0 h-full w-full rounded-lg object-contain shadow-[0_10px_34px_rgba(15,23,42,0.16)]"
          />

          {/* dim the four bands around the box (exact, no clip-path guesswork) */}
          {box && (
            <>
              <div className="pointer-events-none absolute left-0 top-0 bg-black/55" style={{ width: fit.w, height: box.t }} />
              <div
                className="pointer-events-none absolute left-0 bg-black/55"
                style={{ top: box.t + box.h, width: fit.w, height: Math.max(0, fit.h - box.t - box.h) }}
              />
              <div className="pointer-events-none absolute bg-black/55" style={{ left: 0, top: box.t, width: box.l, height: box.h }} />
              <div
                className="pointer-events-none absolute bg-black/55"
                style={{ left: box.l + box.w, top: box.t, width: Math.max(0, fit.w - box.l - box.w), height: box.h }}
              />

              <div
                className={`absolute border-2 border-[#2563EB] bg-transparent ${interactive ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'}`}
                style={{ left: box.l, top: box.t, width: box.w, height: box.h }}
                onPointerDown={interactive ? onDown('move') : undefined}
                onPointerMove={interactive ? onMove : undefined}
                onPointerUp={interactive ? onUp : undefined}
                onPointerCancel={interactive ? onUp : undefined}
              >
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute inset-y-0 left-1/3 w-px bg-white/55" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-white/55" />
                  <div className="absolute inset-x-0 top-1/3 h-px bg-white/55" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-white/55" />
                </div>

                {interactive &&
                  HANDLES.map(([corner, cls]) => (
                    <span
                      key={corner}
                      className={`absolute h-3.5 w-3.5 rounded-sm border-2 border-[#2563EB] bg-white ${cls}`}
                      onPointerDown={onDown('resize', corner)}
                      onPointerMove={onMove}
                      onPointerUp={onUp}
                      onPointerCancel={onUp}
                      aria-label={`Resize ${corner}`}
                    />
                  ))}
              </div>
            </>
          )}

          {/* the manual brush layer sits above the guides but inside the photo box,
              so its own rect is exactly the photo and the mapping stays pixel-true */}
          {overlay}
        </div>
      )}
    </div>
  )
}
