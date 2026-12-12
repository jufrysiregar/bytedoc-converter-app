/**
 * Headless probe of the RMBG-1.4 integration (runs the real ONNX model via
 * onnxruntime-node, so this is genuine evidence, not a guess):
 *  - which API shape actually works: AutoModel+processor vs pipeline()
 *  - output tensor name / dims / value range (soft matte or hard argmax?)
 *  - mask polarity (is the PERSON high or low?)
 *  - dtype availability (fp16 vs q8)
 */
import { AutoModel, AutoProcessor, RawImage, env, pipeline } from '@huggingface/transformers'

env.allowLocalModels = false

const W = 512
const H = 640
const data = new Uint8ClampedArray(W * H * 4)
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const dx = (x - W / 2) / (W * 0.28)
    const dy = (y - H * 0.55) / (H * 0.34)
    const v = dx * dx + dy * dy <= 1 ? 235 : 110 // bright "person" on a mid-grey backdrop
    const i = (y * W + x) * 4
    data[i] = data[i + 1] = data[i + 2] = v
    data[i + 3] = 255
  }
}
const img = new RawImage(data, W, H, 4)

const ID = 'briaai/RMBG-1.4'

for (const dtype of ['fp16', 'q8']) {
  try {
    const model = await AutoModel.from_pretrained(ID, { dtype })
    const processor = await AutoProcessor.from_pretrained(ID)
    const prepared = await processor(img)
    const pv = prepared.pixel_values
    console.log(`[${dtype}] processor keys=${Object.keys(prepared).join(',')} pixel_values dims=${JSON.stringify(pv.dims)}`)
    const res = await model({ input: pv })
    const keys = Object.keys(res)
    const out = res.output ?? res.logits ?? res[keys[0]]
    const dims = out.dims
    const arr = out.data
    let min = Infinity
    let max = -Infinity
    let sum = 0
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i]
      if (v < min) min = v
      if (v > max) max = v
      sum += v
    }
    const ow = dims[3] ?? dims[1]
    const oh = dims[2] ?? dims[0]
    const at = (x, y) => arr[Math.round(y) * ow + Math.round(x)]
    console.log(
      `[${dtype}] output keys=${keys.join(',')} dims=${JSON.stringify(dims)} type=${out.type} range=[${min.toFixed(4)}, ${max.toFixed(4)}] mean=${(sum / arr.length).toFixed(4)}`
    )
    console.log(`[${dtype}] centre(person)=${at(ow / 2, oh * 0.55).toFixed(4)} corner(backdrop)=${at(2, 2).toFixed(4)}`)
    const uniq = new Set()
    for (let i = 0; i < Math.min(arr.length, 200000); i++) uniq.add(Math.round(arr[i] * 100) / 100)
    console.log(`[${dtype}] distinct values in first 200k = ${uniq.size} (soft matte if >> 2)`)
  } catch (e) {
    console.log(`[${dtype}] FAIL ${String(e?.message || e).slice(0, 260)}`)
  }
}

try {
  const seg = await pipeline('image-segmentation', ID, { dtype: 'q8' })
  const o = await seg(img)
  console.log(`pipeline(image-segmentation) OK -> ${o.length} segment(s): ${o.map((s) => `${s.label}:${s.mask.dims.join('x')}`).join(', ')}`)
  const m = o[0].mask.data
  const vals = new Set(m.slice(0, 100000))
  console.log(`pipeline mask distinct values (first 100k) = ${vals.size} -> ${[...vals].slice(0, 5).join('/')}`)
} catch (e) {
  console.log(`pipeline(image-segmentation) FAIL ${String(e?.message || e).slice(0, 260)}`)
}
