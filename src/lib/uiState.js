import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { EXPIRY_SECONDS, remainingSeconds } from './timeleft.js'

/**
 * One tiny shared flag: is the current tool sitting on its completion/download
 * screen? The header needs it (iLovePDF drops the red active highlight on its
 * /download step) and the tools set it, so it lives outside React state trees.
 */
let downloadStage = false
const listeners = new Set()

export function getDownloadStage() {
  return downloadStage
}

export function setDownloadStage(next) {
  const value = Boolean(next)
  if (value === downloadStage) return
  downloadStage = value
  listeners.forEach((notify) => notify())
}

function subscribe(notify) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export function useDownloadStage() {
  return useSyncExternalStore(subscribe, getDownloadStage, () => false)
}

/**
 * The 01:59:59 availability window.
 *
 * Starts when the completion screen appears, ticks once a second, and calls
 * onExpire at 00:00:00 so the tool can wipe the file itself. Returning false
 * (leaving the download stage, pressing Back) stops the clock.
 */
export function useFileExpiry(active, onExpire) {
  const [seconds, setSeconds] = useState(EXPIRY_SECONDS)
  const [open, setOpen] = useState(false)
  const deadline = useRef(0)
  const expireRef = useRef(onExpire)
  expireRef.current = onExpire

  useEffect(() => {
    if (!active) {
      setOpen(false)
      return undefined
    }
    deadline.current = Date.now() + EXPIRY_SECONDS * 1000
    setSeconds(EXPIRY_SECONDS)
    const id = setInterval(() => {
      const left = remainingSeconds(deadline.current, Date.now())
      setSeconds(left)
      if (left <= 0) {
        clearInterval(id)
        setOpen(false)
        expireRef.current?.()
      }
    }, 1000)
    return () => clearInterval(id)
  }, [active])

  /** Re-arms the window (e.g. a fresh result on the same screen). */
  const restart = () => {
    deadline.current = Date.now() + EXPIRY_SECONDS * 1000
    setSeconds(EXPIRY_SECONDS)
  }

  return { seconds, open, setOpen, restart }
}
