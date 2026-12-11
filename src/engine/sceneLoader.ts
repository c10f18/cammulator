/**
 * 장면 레이어를 그려(또는 이미지를 받아) 선형 RGB · premultiplied alpha Float32 버퍼로 만든다.
 * Worker 안에서 OffscreenCanvas로 실행한다.
 */
import { buildSrgbDecodeLut } from './color'
import { PAINTERS } from './placeholders'
import type { LoadedLayer, LoadedScene, SceneDefinition, SceneLayerDefinition } from './types'

const decodeLut = buildSrgbDecodeLut()

async function rasterizeLayer(
  layer: SceneLayerDefinition,
  width: number,
  height: number,
  baseUrl: string,
): Promise<Uint8ClampedArray> {
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('OffscreenCanvas 2D 컨텍스트를 만들 수 없습니다.')

  if (layer.source.type === 'image') {
    const url = new URL(layer.source.src.replace(/^\//, ''), baseUrl)
    const response = await fetch(url)
    if (!response.ok) throw new Error(`레이어 이미지를 불러오지 못했습니다: ${url}`)
    const bitmap = await createImageBitmap(await response.blob())
    // 비율을 유지하며 캔버스를 채운다(cover)
    const scale = Math.max(width / bitmap.width, height / bitmap.height)
    const dw = bitmap.width * scale
    const dh = bitmap.height * scale
    ctx.drawImage(bitmap, (width - dw) / 2, (height - dh) / 2, dw, dh)
    bitmap.close()
  } else {
    for (const call of layer.source.draw) {
      const painter = PAINTERS[call.painter]
      if (!painter) throw new Error(`알 수 없는 painter "${call.painter}" (레이어 ${layer.id})`)
      ctx.save()
      painter(ctx, width, height, call.params ?? {})
      ctx.restore()
    }
  }
  return ctx.getImageData(0, 0, width, height).data
}

/** 8bit sRGB RGBA → 선형 RGB · premultiplied alpha */
export function toLinearPremultiplied(rgba: Uint8ClampedArray): Float32Array {
  const out = new Float32Array(rgba.length)
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3] / 255
    out[i] = decodeLut[rgba[i]] * a
    out[i + 1] = decodeLut[rgba[i + 1]] * a
    out[i + 2] = decodeLut[rgba[i + 2]] * a
    out[i + 3] = a
  }
  return out
}

export async function loadScene(
  definition: SceneDefinition,
  width: number,
  height: number,
  baseUrl: string,
): Promise<LoadedScene> {
  const layers: LoadedLayer[] = await Promise.all(
    definition.layers.map(async (layer) => ({
      definition: layer,
      pixels: toLinearPremultiplied(await rasterizeLayer(layer, width, height, baseUrl)),
    })),
  )
  return { definition, width, height, layers }
}
