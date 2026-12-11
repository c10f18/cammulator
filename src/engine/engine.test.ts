import { describe, expect, it } from 'vitest'
import type { CameraSettings } from '../domain/camera'
import { TINT_DUV_PER_UNIT } from '../domain/camera'
import { boxBlurH, boxBlurV, motionBlurH } from './blur'
import { illuminantRgb, whiteBalanceGains } from './color'
import { RenderPipeline } from './pipeline'
import { signalToNoise } from './sensor'
import type { LightingEnvironment, LoadedScene } from './types'

describe('광원 색과 화이트밸런스', () => {
  it('카메라 WB가 광원과 같으면 회색이 중립으로 보정된다', () => {
    const light = illuminantRgb(2700, 0)
    const gains = whiteBalanceGains(2700, 0)
    const out = light.map((c, i) => c * gains[i])
    expect(out[0]).toBeCloseTo(out[1])
    expect(out[2]).toBeCloseTo(out[1])
  })

  it('색온도가 낮은 광원은 붉고, 높은 광원은 푸르다', () => {
    const warm = illuminantRgb(2700, 0)
    const cool = illuminantRgb(9000, 0)
    expect(warm[0] / warm[2]).toBeGreaterThan(1)
    expect(cool[0] / cool[2]).toBeLessThan(1)
  })

  it('WB 설정 K를 광원보다 높이면 결과가 더 따뜻해진다', () => {
    const light = illuminantRgb(4000, 0)
    const redOverBlue = (wbKelvin: number) => {
      const g = whiteBalanceGains(wbKelvin, 0)
      return (light[0] * g[0]) / (light[2] * g[2])
    }
    expect(redOverBlue(4000)).toBeCloseTo(1)
    expect(redOverBlue(6500)).toBeGreaterThan(1)
    expect(redOverBlue(3000)).toBeLessThan(1)
  })

  it('녹색 편향 광원은 Tint를 자홍 쪽으로 옮기면 중립이 된다', () => {
    const light = illuminantRgb(4000, 0.008)
    const greenness = (tint: number) => {
      const g = whiteBalanceGains(4000, tint * TINT_DUV_PER_UNIT)
      const out = light.map((c, i) => c * g[i])
      return out[1] / ((out[0] + out[2]) / 2)
    }
    expect(greenness(0)).toBeGreaterThan(1.03)
    expect(greenness(80)).toBeCloseTo(1, 2)
  })
})

describe('센서 노이즈 모델', () => {
  it('같은 출력 밝기라도 빛을 적게 받고 ISO를 올리면 신호 대 잡음비가 나빠진다', () => {
    // 출력 0.18: ISO 100은 노출 0.18, ISO 6400은 노출 0.18/64
    const iso100 = signalToNoise(0.18, 1)
    const iso6400 = signalToNoise(0.18 / 64, 64)
    expect(iso6400).toBeLessThan(iso100 / 5)
  })
})

describe('블러', () => {
  it('박스 블러는 평탄한 이미지를 바꾸지 않는다', () => {
    const w = 8
    const h = 6
    const src = new Float32Array(w * h * 4).fill(0.5)
    const tmp = new Float32Array(src.length)
    const dst = new Float32Array(src.length)
    boxBlurH(src, tmp, w, h, 2)
    boxBlurV(tmp, dst, w, h, 2)
    for (const v of dst) expect(v).toBeCloseTo(0.5)
  })

  it('모션 블러는 피사체를 이동 거리만큼 늘이고 전체 빛의 양은 보존한다', () => {
    const w = 64
    const h = 1
    const buf = new Float32Array(w * 4)
    for (let x = 30; x < 34; x++) buf.fill(1, x * 4, x * 4 + 4)
    const tmp = new Float32Array(buf.length)
    const before = buf.reduce((a, b) => a + b, 0)
    motionBlurH(buf, tmp, w, h, 10)
    const after = buf.reduce((a, b) => a + b, 0)
    expect(after).toBeCloseTo(before)
    const covered = Array.from({ length: w }, (_, x) => buf[x * 4 + 3]).filter((a) => a > 0).length
    expect(covered).toBe(4 + 10 - 1)
    expect(Math.max(...buf)).toBeLessThan(1)
  })
})

function flatScene(reflectance = 0.18, id = 'test'): LoadedScene {
  const width = 24
  const height = 16
  const gray = new Float32Array(width * height * 4)
  for (let i = 0; i < gray.length; i += 4) {
    gray[i] = gray[i + 1] = gray[i + 2] = reflectance
    gray[i + 3] = 1
  }
  return {
    width,
    height,
    definition: {
      id,
      name: id,
      focusDistanceM: 4,
      layers: [{ id: 'gray', distanceM: 4, source: { type: 'procedural', draw: [] } }],
    },
    layers: [
      {
        definition: { id: 'gray', distanceM: 4, source: { type: 'procedural', draw: [] } },
        pixels: gray,
      },
    ],
  }
}

const daylight: LightingEnvironment = { sceneEv100: 12, lightKelvin: 5500, lightDuv: 0, summary: '' }
const matched: CameraSettings = {
  iso: 100,
  shutterSpeed: 1 / 125,
  aperture: 5.6,
  whiteBalanceKelvin: 5500,
  exposureCompensation: 0,
  tint: 0,
}

function stats(pixels: Uint8ClampedArray, channel: number) {
  const values: number[] = []
  for (let i = channel; i < pixels.length; i += 4) values.push(pixels[i])
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length
  return { mean, sd: Math.sqrt(variance) }
}

describe('렌더링 파이프라인', () => {
  const pipeline = new RenderPipeline()
  pipeline.setScene(flatScene())
  const render = (settings: CameraSettings, environment = daylight) =>
    pipeline.render({ sceneId: 'test', environment, settings }).pixels

  it('적정 노출의 18% 회색은 중간 밝기의 중립 회색이 된다', () => {
    const px = render(matched)
    const [r, g, b] = [0, 1, 2].map((c) => stats(px, c).mean)
    expect(g).toBeGreaterThan(105)
    expect(g).toBeLessThan(130)
    expect(Math.abs(r - g)).toBeLessThan(3)
    expect(Math.abs(b - g)).toBeLessThan(3)
  })

  it('노출을 늘리면 밝아지고, 노출 보정은 이미지를 바꾸지 않는다', () => {
    const base = stats(render(matched), 1).mean
    const brighter = stats(render({ ...matched, shutterSpeed: 1 / 30 }), 1).mean
    expect(brighter).toBeGreaterThan(base + 30)
    const compensated = render({ ...matched, exposureCompensation: 2 })
    expect(compensated).toEqual(render(matched))
  })

  it('밝기가 같아도 높은 ISO는 노이즈가 더 크다', () => {
    const low = stats(render(matched), 1)
    // ISO +6스톱, 셔터 6스톱 빠르게 → 같은 출력 밝기
    const high = stats(render({ ...matched, iso: 6400, shutterSpeed: 1 / 8000 }), 1)
    expect(Math.abs(high.mean - low.mean)).toBeLessThan(8)
    expect(high.sd).toBeGreaterThan(low.sd * 3)
  })

  it('평균 측광 기준이므로 밝은 장면도 적정 노출이면 중간 밝기로 기록된다', () => {
    const bright = new RenderPipeline()
    bright.setScene(flatScene(0.7, 'bright'))
    const px = bright.render({ sceneId: 'bright', environment: daylight, settings: matched }).pixels
    const g = stats(px, 1).mean
    expect(g).toBeGreaterThan(105)
    expect(g).toBeLessThan(130)
  })

  it('백열등 아래에서 주광 WB로 찍으면 주황빛이 된다', () => {
    const tungsten = { ...daylight, lightKelvin: 2700 }
    const px = render({ ...matched, whiteBalanceKelvin: 5500 }, tungsten)
    expect(stats(px, 0).mean).toBeGreaterThan(stats(px, 2).mean + 40)
    const corrected = render({ ...matched, whiteBalanceKelvin: 2700 }, tungsten)
    expect(Math.abs(stats(corrected, 0).mean - stats(corrected, 2).mean)).toBeLessThan(4)
  })
})
