/**
 * .pptx reader that runs entirely in the browser.
 *
 * A .pptx is a zip of OOXML parts, so the honest way to read one client-side is:
 * unzip, follow presentation.xml -> sldIdLst (that is the real slide order),
 * resolve each r:id through the relationships part, then pull text, tables and
 * pictures out of the slide body. Everything returned here is plain data, which
 * keeps the PDF writer and the audits independent of the DOM.
 */

const EMU_PER_PT = 12700

/** Child elements whose local name matches, ignoring namespace prefixes. */
export function childrenByLocal(el, name) {
  if (!el) return []
  return [...el.children].filter((c) => (c.localName || c.nodeName.split(':').pop()) === name)
}

export function firstByLocal(el, name) {
  return childrenByLocal(el, name)[0] || null
}

/** Walk the whole subtree for a local name (namespace-agnostic). */
export function allByLocal(el, name) {
  if (!el) return []
  const out = []
  const stack = [...el.children]
  while (stack.length) {
    const node = stack.shift()
    if ((node.localName || node.nodeName.split(':').pop()) === name) out.push(node)
    stack.push(...node.children)
  }
  return out
}

/** Parse a Relationship part into a `Map` of rId -> resolved zip path. */
export function parseRelationships(xmlText) {
  const map = new Map()
  if (!xmlText) return map
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml')
  for (const rel of allByLocal(doc.documentElement, 'Relationship')) {
    const id = rel.getAttribute('Id')
    const target = rel.getAttribute('Target')
    if (id && target) map.set(id, target.replace(/^\.\.\//, 'ppt/').replace(/^\/?ppt\//, 'ppt/'))
  }
  return map
}

/** Slide size in points from p:sldSz (EMU), defaulting to 16:9 widescreen. */
export function slideSizePt(presentationXml) {
  const doc = new DOMParser().parseFromString(presentationXml, 'application/xml')
  const sz = allByLocal(doc.documentElement, 'sldSz')[0]
  const cx = Number(sz?.getAttribute('cx')) || 12192000
  const cy = Number(sz?.getAttribute('cy')) || 6858000
  return { width: cx / EMU_PER_PT, height: cy / EMU_PER_PT }
}

/** The real presentation order: p:sldIdLst resolved through the rels part. */
export function slideOrder(presentationXml, rels) {
  const doc = new DOMParser().parseFromString(presentationXml, 'application/xml')
  const list = allByLocal(doc.documentElement, 'sldIdLst')[0]
  const ids = childrenByLocal(list, 'sldId').map((n) => n.getAttribute('r:id') || n.getAttributeNS?.('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'))
  const ordered = ids.map((id) => rels.get(id)).filter(Boolean)
  return ordered.length ? ordered : [...rels.values()].filter((t) => /slides\/slide\d+\.xml$/.test(t)).sort()
}

/** Paragraphs of a txBody as {text, level} with bullet levels preserved. */
export function paragraphsOf(txBody) {
  return childrenByLocal(txBody, 'p')
    .map((p) => ({
      text: allByLocal(p, 't')
        .map((t) => t.textContent)
        .join('')
        .replace(/\s+/g, ' ')
        .trim(),
      level: Number(p.getAttribute('lvl') || firstByLocal(p, 'pPr')?.getAttribute('lvl') || 0),
    }))
    .filter((p) => p.text.length > 0)
}

/** Text blocks + tables + picture references of one slide part, in document order. */
export function slideBlocks(slideXml, slideRels) {
  const doc = new DOMParser().parseFromString(slideXml, 'application/xml')
  const root = doc.documentElement
  const blocks = []
  let title = ''

  for (const sp of allByLocal(root, 'sp')) {
    const ph = allByLocal(sp, 'ph')[0]
    const type = ph?.getAttribute('type') || ''
    const paras = paragraphsOf(allByLocal(sp, 'txBody')[0])
    if (!paras.length) continue
    if (type === 'title' || type === 'ctrTitle') {
      title = paras.map((p) => p.text).join(' ')
      blocks.push({ kind: 'title', text: title })
    } else {
      blocks.push({ kind: 'body', paras })
    }
  }

  for (const tbl of allByLocal(root, 'tbl')) {
    const rows = allByLocal(tbl, 'tr').map((tr) =>
      childrenByLocal(tr, 'tc').map((tc) =>
        paragraphsOf(allByLocal(tc, 'txBody')[0])
          .map((p) => p.text)
          .join(' ')
      )
    )
    if (rows.length) blocks.push({ kind: 'table', rows })
  }

  for (const pic of allByLocal(root, 'pic')) {
    const blip = allByLocal(pic, 'blip')[0]
    const embed = blip?.getAttribute('r:embed') || blip?.getAttribute('embed')
    const target = embed ? slideRels.get(embed) : null
    if (target) blocks.push({ kind: 'image', path: target, data: null })
  }

  return { title, blocks }
}

/**
 * Read a .pptx File into render-ready slides.
 * Returns { width, height, slides: [{ number, title, blocks }] }.
 */
export async function parsePptx(file) {
  const JSZip = (await import('jszip')).default
  const zip = await JSZip.loadAsync(await file.arrayBuffer())

  const presentation = zip.file('ppt/presentation.xml')
  if (!presentation) throw new Error('Not a PowerPoint file: ppt/presentation.xml is missing')

  const read = (p) => zip.file(p)?.async('string') ?? Promise.resolve('')
  const presXml = await read('ppt/presentation.xml')
  const presRels = parseRelationships(await read('ppt/_rels/presentation.xml.rels'))
  const { width, height } = slideSizePt(presXml)
  const order = slideOrder(presXml, presRels)

  const mediaCache = new Map()
  const mediaLoader = async (path) => {
    if (!mediaCache.has(path)) {
      const f = zip.file(path)
      mediaCache.set(path, f ? `data:${path.match(/png$/i) ? 'image/png' : 'image/jpeg'};base64,${await f.async('base64')}` : null)
    }
    return mediaCache.get(path)
  }

  const slides = []
  for (let i = 0; i < order.length; i++) {
    const path = order[i]
    const xml = await read(path)
    const n = Number(path.match(/slide(\d+)\.xml$/)?.[1] || i + 1)
    const rels = parseRelationships(await read(`ppt/slides/_rels/slide${n}.xml.rels`))
    const { title, blocks } = slideBlocks(xml, rels)
    /* pictures are resolved after the rels part is known */
    for (const b of blocks) {
      if (b.kind === 'image') b.data = await mediaLoader(b.path)
    }
    slides.push({ number: i + 1, title, blocks: blocks.filter((b) => b.kind !== 'image' || b.data) })
  }

  return { width, height, slides }
}
