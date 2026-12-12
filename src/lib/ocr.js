import { createWorker } from 'tesseract.js'

let workerPromise = null
let workerLang = null

async function getWorker(langs, onDownload) {
  const key = langs.join('+')
  if (workerPromise && workerLang === key) return workerPromise
  if (workerPromise) {
    const old = await workerPromise.catch(() => null)
    if (old) await old.terminate()
    workerPromise = null
  }
  workerLang = key
  workerPromise = createWorker(langs, 1, {
    logger: (m) => {
      if (m.status === 'loading tesseract core' || m.status === 'initializing api') {
        onDownload?.(m.status, m.progress)
      }
    },
  })
  return workerPromise
}

/**
 * OCR a single image source (File/Blob/canvas/dataURL) -> text.
 */
export async function ocrImageData(source, { langs = 'eng+ind', onProgress } = {}) {
  const worker = await getWorker(langs.split('+'), onProgress)
  const { data } = await worker.recognize(source, {}, { text: true, blocks: true })
  onProgress?.('done', 1)
  return data
}

export async function ocrImage(source, options = {}) {
  const data = await ocrImageData(source, options)
  return data.text || ''
}

export async function terminateOcrWorker() {
  if (workerPromise) {
    const w = await workerPromise.catch(() => null)
    if (w) await w.terminate()
    workerPromise = null
    workerLang = null
  }
}
