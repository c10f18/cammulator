import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, VIRTUAL_CAMERA, normalizeSetting } from './camera'
import { computeExposure } from './exposure'
import { circleOfConfusionMm, depthOfField, motionBlurMm } from './optics'
import { PRESETS } from './presets'
import {
  apertureStops,
  isoStops,
  kelvinToSliderPosition,
  shutterStops,
  sliderPositionToKelvin,
} from './scales'

describe('스톱 계산', () => {
  it('표기값을 정확한 1/3스톱으로 환산한다', () => {
    expect(shutterStops(1 / 125)).toBeCloseTo(7)
    expect(shutterStops(30)).toBeCloseTo(-5)
    expect(shutterStops(1 / 80)).toBeCloseTo(19 / 3)
    expect(apertureStops(5.6)).toBeCloseTo(5)
    expect(apertureStops(1.4)).toBeCloseTo(1)
    expect(apertureStops(22)).toBeCloseTo(9)
    expect(isoStops(125)).toBeCloseTo(1 / 3)
    expect(isoStops(6400)).toBeCloseTo(6)
  })

  it('화이트밸런스 슬라이더 위치와 켈빈이 서로 변환된다', () => {
    for (const k of [2500, 3200, 5200, 6500, 10000]) {
      expect(sliderPositionToKelvin(kelvinToSliderPosition(k))).toBe(k)
    }
    expect(kelvinToSliderPosition(3000)).toBeLessThan(kelvinToSliderPosition(4000))
  })

  it('설정값을 범위와 단계에 맞춘다', () => {
    expect(normalizeSetting('iso', 850)).toBe(800)
    expect(normalizeSetting('iso', 99999)).toBe(12800)
    expect(normalizeSetting('shutterSpeed', 1 / 120)).toBeCloseTo(1 / 125)
    expect(normalizeSetting('aperture', 5.5)).toBe(5.6)
    expect(normalizeSetting('whiteBalanceKelvin', 5234)).toBe(5200)
    expect(normalizeSetting('exposureCompensation', 0.4)).toBeCloseTo(1 / 3)
    expect(normalizeSetting('tint', 300)).toBe(100)
  })
})

describe('노출 계산', () => {
  it('모든 프리셋의 추천 설정은 적정 노출(노출 차이 0)이다', () => {
    for (const preset of PRESETS) {
      const reading = computeExposure(preset.settings, preset.environment.sceneEv100)
      expect(reading.exposureDelta, preset.id).toBeCloseTo(0)
    }
  })

  it('셔터 시간을 절반으로 줄이면 빛이 1스톱 줄고, ISO를 두 배로 하면 출력이 1스톱 밝아진다', () => {
    const base = computeExposure(DEFAULT_SETTINGS, 12)
    const faster = computeExposure({ ...DEFAULT_SETTINGS, shutterSpeed: 1 / 250 }, 12)
    const higherIso = computeExposure({ ...DEFAULT_SETTINGS, iso: 200 }, 12)
    expect(faster.lightStops - base.lightStops).toBeCloseTo(-1)
    expect(higherIso.lightStops).toBeCloseTo(base.lightStops)
    expect(higherIso.exposureDelta - base.exposureDelta).toBeCloseTo(1)
  })

  it('조리개를 한 스톱(f/8 → f/5.6) 열면 빛이 두 배가 된다', () => {
    const f8 = computeExposure({ ...DEFAULT_SETTINGS, aperture: 8 }, 12)
    const f56 = computeExposure({ ...DEFAULT_SETTINGS, aperture: 5.6 }, 12)
    expect(f56.lightStops - f8.lightStops).toBeCloseTo(1)
  })

  it('노출 보정은 노출계 표시만 옮기고 실제 노출은 바꾸지 않는다', () => {
    const base = computeExposure(DEFAULT_SETTINGS, 12)
    const plus = computeExposure({ ...DEFAULT_SETTINGS, exposureCompensation: 1 }, 12)
    expect(plus.exposureDelta).toBeCloseTo(base.exposureDelta)
    expect(plus.meterReading).toBeCloseTo(base.meterReading - 1)
  })
})

describe('광학 계산', () => {
  const f = VIRTUAL_CAMERA.focalLengthMm

  it('초점 거리에 있는 점은 착란원이 0이고, 조리개를 조이면 배경 흐림이 줄어든다', () => {
    expect(circleOfConfusionMm(2, 4, 4, f)).toBeCloseTo(0)
    const open = circleOfConfusionMm(1.4, 4, 1000, f)
    const closed = circleOfConfusionMm(16, 4, 1000, f)
    expect(open).toBeGreaterThan(closed * 10)
    // f/1.4, 4m 초점, 무한원 배경: f²/(N(s−f)) ≈ 0.452mm
    expect(open).toBeCloseTo(2500 / (1.4 * 3950), 2)
  })

  it('조리개를 조일수록 피사계 심도가 깊어진다', () => {
    const shallow = depthOfField(1.4, 4, f, VIRTUAL_CAMERA.cocLimitMm)
    const deep = depthOfField(16, 4, f, VIRTUAL_CAMERA.cocLimitMm)
    expect(shallow.nearM).toBeLessThan(4)
    expect(shallow.farM).toBeGreaterThan(4)
    expect(deep.farM - deep.nearM).toBeGreaterThan(shallow.farM - shallow.nearM)
  })

  it('과초점 거리 너머에 초점을 맞추면 원점이 무한대다', () => {
    const dof = depthOfField(16, 10, f, VIRTUAL_CAMERA.cocLimitMm)
    expect(dof.hyperfocalM).toBeLessThan(10)
    expect(dof.farM).toBe(Infinity)
  })

  it('모션 블러 길이는 노출 시간에 비례한다', () => {
    const slow = motionBlurMm(1.4, 4, 1 / 30, f)
    const fast = motionBlurMm(1.4, 4, 1 / 1000, f)
    expect(slow / fast).toBeCloseTo(1000 / 30)
  })
})
