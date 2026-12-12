/**
 * Output packing for the converters that accept several files at once.
 * One file downloads as itself; two or more become a single zip, while every
 * individual artefact stays downloadable on the completion screen.
 */
export async function packOutputs(outputs, zipName) {
  const list = outputs.filter((o) => o?.blob)
  if (list.length === 0) throw new Error('Nothing was converted')
  if (list.length === 1) return { blob: list[0].blob, filename: list[0].filename, files: list }

  const JSZip = (await import('jszip')).default
  const zip = new JSZip()
  const used = new Map()
  for (const out of list) {
    /* two files can share a base name, so duplicates get a counter */
    const n = used.get(out.filename) || 0
    used.set(out.filename, n + 1)
    zip.file(n === 0 ? out.filename : out.filename.replace(/(\.[a-z0-9]+)$/i, `_${n + 1}$1`), out.blob)
  }
  return { blob: await zip.generateAsync({ type: 'blob' }), filename: zipName, files: list }
}

/** Add files without duplicating the same name+size pair twice. */
export function mergeFiles(current, incoming) {
  const seen = new Set(current.map((f) => `${f.name}:${f.size}`))
  const added = [...incoming].filter((f) => !seen.has(`${f.name}:${f.size}`))
  return [...current, ...added]
}

/** Drop one card and keep the rest in order. */
export function dropAt(list, index) {
  return list.filter((_, i) => i !== index)
}
