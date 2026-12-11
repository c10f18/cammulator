import { TINT_DUV_PER_UNIT, VIRTUAL_CAMERA } from '../domain/camera'
import { computeExposure } from '../domain/exposure'
import { circleOfConfusionMm, motionBlurMm, sensorMmToPixels } from '../domain/optics'
import { exactFNumber, exactShutterSeconds } from '../domain/scales'
import { defocusBlur, motionBlurH } from './blur'
import { SRGB_ENCODE_LUT_SIZE, buildSrgbEncodeLut, illuminantRgb, whiteBalanceGains } from './color'
import { FULL_WELL_ELECTRONS, createNoiseField, readNoiseElectrons } from './sensor'
import type { LoadedScene, RenderParams, RenderTimings } from './types'

const OPTICS_CACHE_SIZE = 4
/** 평균 측광이 적정으로 판단하는 평균 반사율 (18% 회색) */
export const METER_TARGET = 0.18

/**
 * 장면을 블러 없이 합성했을 때의 평균 휘도(선형). 평균 측광계가 읽는 값에 해당한다.
 */
export function sceneMeanLuminance(scene: LoadedScene): number {
  const count = scene.width * scene.height
  const comp = new Float32Array(count * 3)
  for (const layer of scene.layers) {
    const scale = 2 ** (layer.definition.luminanceStops ?? 0)
    const px = layer.pixels
    for (let p = 0, q = 0; q < comp.length; p += 4, q += 3) {
      const keep = 1 - px[p + 3]
      comp[q] = px[p] * scale + comp[q] * keep
      comp[q + 1] = px[p + 1] * scale + comp[q + 1] * keep
      comp[q + 2] = px[p + 2] * scale + comp[q + 2] * keep
    }
  }
  let sum = 0
  for (let q = 0; q < comp.length; q += 3) {
    sum += 0.2126 * comp[q] + 0.7152 * comp[q + 1] + 0.0722 * comp[q + 2]
  }
  return sum / count
}

export interface AlphaBounds {
  x0: number
  y0: number
  /** 끝(포함하지 않음) */
  x1: number
  y1: number
}

/** 알파가 0보다 큰 픽셀을 모두 포함하는 사각형 */
export function alphaBounds(pixels: Float32Array, w: number, h: number): AlphaBounds | null {
  let x0 = w
  let y0 = h
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (pixels[(y * w + x) * 4 + 3] > 0) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 }
}

/** 이 값 이상이면 채널이 포화된 것으로 보고 하이라이트를 흰색으로 모은다 */
const HIGHLIGHT_KNEE = 0.97

export interface RenderResult {
  pixels: Uint8ClampedArray<ArrayBuffer>
  width: number
  height: number
  timings: RenderTimings
}

export interface LayerOptics {
  layerId: string
  defocusPx: number
  motionPx: number
}

/** 레이어별 광학 블러 크기(px). 물리 모델 값이며 화면 정보 표시에도 쓴다. */
export function layerOptics(
  scene: LoadedScene['definition'],
  aperture: number,
  shutterSpeed: number,
  imageWidthPx: number,
): LayerOptics[] {
  const n = exactFNumber(aperture)
  const t = exactShutterSeconds(shutterSpeed)
  const { focalLengthMm, sensorWidthMm } = VIRTUAL_CAMERA
  return scene.layers.map((layer) => {
    const coc = circleOfConfusionMm(n, scene.focusDistanceM, layer.distanceM, focalLengthMm)
    const motion = layer.motion
      ? motionBlurMm(layer.motion.speedMps, layer.distanceM, t, focalLengthMm)
      : 0
    return {
      layerId: layer.id,
      defocusPx: sensorMmToPixels(coc, imageWidthPx, sensorWidthMm),
      motionPx: sensorMmToPixels(motion, imageWidthPx, sensorWidthMm),
    }
  })
}

/**
 * 단계별 렌더러.
 * ① 광학(조리개·셔터): 무거우므로 캐시  ② 센서(노출·노이즈·ISO)  ③ 현상(WB·감마)
 */
export class RenderPipeline {
  private scene: LoadedScene | null = null
  private opticsCache = new Map<string, Float32Array>()
  private noise: Float32Array | null = null
  private readonly lut = buildSrgbEncodeLut()
  private work: Float32Array | null = null
  private tmp: Float32Array | null = null
  /** 장면 평균이 18% 회색으로 측광되도록 맞추는 배율. 장면 EV를 평균 측광값으로 정의하기 때문 */
  private meterNormalization = 1
  /** 레이어별 불투명 영역 (없으면 null) */
  private bounds: (AlphaBounds | null)[] = []

  setScene(scene: LoadedScene): void {
    this.scene = scene
    const mean = sceneMeanLuminance(scene)
    this.meterNormalization = mean > 0 ? METER_TARGET / mean : 1
    this.bounds = scene.layers.map((l) => alphaBounds(l.pixels, scene.width, scene.height))
    this.opticsCache.clear()
    const size = scene.width * scene.height * 4
    if (!this.work || this.work.length !== size) {
      this.work = new Float32Array(size)
      this.tmp = new Float32Array(size)
    }
    const noiseSize = scene.width * scene.height * 3
    if (!this.noise || this.noise.length !== noiseSize) this.noise = createNoiseField(noiseSize)
  }

  get sceneId(): string | null {
    return this.scene?.definition.id ?? null
  }

  render(params: RenderParams): RenderResult {
    const scene = this.scene
    if (!scene || scene.definition.id !== params.sceneId) {
      throw new Error(`장면 "${params.sceneId}"이 로드되지 않았습니다.`)
    }
    const t0 = performance.now()
    const { image: optical, cached } = this.optics(scene, params)
    const t1 = performance.now()
    const pixels = this.develop(scene, optical, params)
    const t2 = performance.now()
    return {
      pixels,
      width: scene.width,
      height: scene.height,
      timings: { opticsMs: t1 - t0, sensorMs: t2 - t1, opticsCached: cached },
    }
  }

  /** ① 레이어별 심도·모션 블러 후 뒤에서 앞으로 합성. 결과는 선형 RGB(3채널). */
  private optics(scene: LoadedScene, params: RenderParams) {
    const { aperture, shutterSpeed } = params.settings
    const key = `${scene.definition.id}|${aperture}|${shutterSpeed}`
    const hit = this.opticsCache.get(key)
    if (hit) {
      this.opticsCache.delete(key)
      this.opticsCache.set(key, hit)
      return { image: hit, cached: true }
    }

    const { width: w, height: h } = scene
    const work = this.work!
    const tmp = this.tmp!
    const out = new Float32Array(w * h * 3)
    const blur = layerOptics(scene.definition, aperture, shutterSpeed, w)

    scene.layers.forEach((layer, index) => {
      const bounds = this.bounds[index]
      if (!bounds) return
      // 블러가 퍼질 여백만큼 넓힌 영역만 처리한다. 영역 밖은 투명이라 결과가 같다.
      const { defocusPx, motionPx } = blur[index]
      const margin = Math.ceil(defocusPx * 0.75 + motionPx / 2 + 2)
      const x0 = Math.max(0, bounds.x0 - margin)
      const y0 = Math.max(0, bounds.y0 - margin)
      const x1 = Math.min(w, bounds.x1 + margin)
      const y1 = Math.min(h, bounds.y1 + margin)
      const rw = x1 - x0
      const rh = y1 - y0
      const sub = work.subarray(0, rw * rh * 4)
      const subTmp = tmp.subarray(0, rw * rh * 4)
      for (let y = 0; y < rh; y++) {
        const from = ((y0 + y) * w + x0) * 4
        sub.set(layer.pixels.subarray(from, from + rw * 4), y * rw * 4)
      }
      defocusBlur(sub, subTmp, rw, rh, defocusPx)
      motionBlurH(sub, subTmp, rw, rh, motionPx)
      const scale = 2 ** (layer.definition.luminanceStops ?? 0)
      for (let y = 0; y < rh; y++) {
        let p = y * rw * 4
        let q = ((y0 + y) * w + x0) * 3
        for (let x = 0; x < rw; x++, p += 4, q += 3) {
          const keep = 1 - sub[p + 3]
          out[q] = sub[p] * scale + out[q] * keep
          out[q + 1] = sub[p + 1] * scale + out[q + 1] * keep
          out[q + 2] = sub[p + 2] * scale + out[q + 2] * keep
        }
      }
    })

    this.opticsCache.set(key, out)
    if (this.opticsCache.size > OPTICS_CACHE_SIZE) {
      this.opticsCache.delete(this.opticsCache.keys().next().value!)
    }
    return { image: out, cached: false }
  }

  /** ②③ 광원색·노출 → 센서 노이즈 → ISO 게인·클리핑 → WB → sRGB */
  private develop(scene: LoadedScene, optical: Float32Array, params: RenderParams) {
    const { settings, environment } = params
    const exposure = computeExposure(settings, environment.sceneEv100)
    const light = illuminantRgb(environment.lightKelvin, environment.lightDuv)
    const lightScale = 2 ** exposure.lightStops * this.meterNormalization
    const gain = 2 ** exposure.sv
    const wb = whiteBalanceGains(settings.whiteBalanceKelvin, settings.tint * TINT_DUV_PER_UNIT)
    const read = readNoiseElectrons(gain)
    const read2 = read * read
    const noiseScale = gain / FULL_WELL_ELECTRONS
    const noise = this.noise!
    const lut = this.lut
    const lutMax = SRGB_ENCODE_LUT_SIZE

    const k0 = light[0] * lightScale
    const k1 = light[1] * lightScale
    const k2 = light[2] * lightScale
    const pixelCount = scene.width * scene.height
    const outBytes = new Uint8ClampedArray(pixelCount * 4)

    for (let i = 0, q = 0, o = 0; i < pixelCount; i++, q += 3, o += 4) {
      // 센서 노출량(ISO 100 기준 정규화, 1 = 포화 전자 수)
      const h0 = Math.min(optical[q] * k0, 1)
      const h1 = Math.min(optical[q + 1] * k1, 1)
      const h2 = Math.min(optical[q + 2] * k2, 1)
      // 샷 + 읽기 노이즈, ISO 게인, ADC 클리핑
      let r = gain * h0 + noiseScale * Math.sqrt(h0 * FULL_WELL_ELECTRONS + read2) * noise[q]
      let g = gain * h1 + noiseScale * Math.sqrt(h1 * FULL_WELL_ELECTRONS + read2) * noise[q + 1]
      let b = gain * h2 + noiseScale * Math.sqrt(h2 * FULL_WELL_ELECTRONS + read2) * noise[q + 2]
      r = r < 0 ? 0 : r > 1 ? 1 : r
      g = g < 0 ? 0 : g > 1 ? 1 : g
      b = b < 0 ? 0 : b > 1 ? 1 : b
      const rawMax = r > g ? (r > b ? r : b) : g > b ? g : b
      // 화이트밸런스
      r *= wb[0]
      g *= wb[1]
      b *= wb[2]
      // 포화된 하이라이트는 색이 틀어지지 않게 흰색으로 모은다 (시각 근사)
      if (rawMax > HIGHLIGHT_KNEE) {
        const t = (rawMax - HIGHLIGHT_KNEE) / (1 - HIGHLIGHT_KNEE)
        r += (1 - r) * t
        g += (1 - g) * t
        b += (1 - b) * t
      }
      outBytes[o] = lut[r >= 1 ? lutMax : (r * lutMax) | 0]
      outBytes[o + 1] = lut[g >= 1 ? lutMax : (g * lutMax) | 0]
      outBytes[o + 2] = lut[b >= 1 ? lutMax : (b * lutMax) | 0]
      outBytes[o + 3] = 255
    }
    return outBytes
  }
}
