import {
  APERTURE_VALUES,
  EXPOSURE_COMPENSATION_VALUES,
  ISO_VALUES,
  SHUTTER_VALUES,
  TINT_MAX,
  TINT_MIN,
  clamp,
  nearestLinearIndex,
  nearestLogIndex,
  snapKelvin,
} from './scales'

export interface CameraSettings {
  /** 100 ~ 12800, 1/3스톱 */
  iso: number
  /** 초 단위 표기값 (1/125s → 0.008). 30s ~ 1/4000s */
  shutterSpeed: number
  /** f값 표기값. f/1.4 ~ f/22 */
  aperture: number
  /** 카메라가 가정하는 광원 색온도. 2500 ~ 10000K */
  whiteBalanceKelvin: number
  /** 노출계 기준점 이동량. -3 ~ +3EV */
  exposureCompensation: number
  /** 카메라가 가정하는 광원의 녹색↔자홍 편차. -100(녹색) ~ +100(자홍) */
  tint: number
}

export type SettingKey = keyof CameraSettings

export const DEFAULT_SETTINGS: CameraSettings = {
  iso: 100,
  shutterSpeed: 1 / 125,
  aperture: 8,
  whiteBalanceKelvin: 5200,
  exposureCompensation: 0,
  tint: 0,
}

/** 시뮬레이터의 가상 카메라. MVP에서는 고정값. */
export const VIRTUAL_CAMERA = {
  sensorWidthMm: 36,
  sensorHeightMm: 24,
  focalLengthMm: 50,
  /** 피사계 심도 계산에 쓰는 허용 착란원 지름 (풀프레임 관례값) */
  cocLimitMm: 0.03,
} as const

/** Tint 1단위가 의미하는 duv. Tint +80 ≈ duv +0.008의 녹색 광원을 중립으로 보정. */
export const TINT_DUV_PER_UNIT = 0.0001

/** 값을 해당 설정의 범위와 단계에 맞춘다. */
export function normalizeSetting<K extends SettingKey>(key: K, value: number): CameraSettings[K] {
  if (!Number.isFinite(value)) return DEFAULT_SETTINGS[key]
  switch (key) {
    case 'iso':
      return ISO_VALUES[nearestLogIndex(ISO_VALUES, Math.max(value, 1))] as CameraSettings[K]
    case 'shutterSpeed':
      return SHUTTER_VALUES[nearestLogIndex(SHUTTER_VALUES, Math.max(value, 1e-6))] as CameraSettings[K]
    case 'aperture':
      return APERTURE_VALUES[nearestLogIndex(APERTURE_VALUES, Math.max(value, 0.1))] as CameraSettings[K]
    case 'whiteBalanceKelvin':
      return snapKelvin(value) as CameraSettings[K]
    case 'exposureCompensation':
      return EXPOSURE_COMPENSATION_VALUES[
        nearestLinearIndex(EXPOSURE_COMPENSATION_VALUES, value)
      ] as CameraSettings[K]
    case 'tint':
      return clamp(Math.round(value), TINT_MIN, TINT_MAX) as CameraSettings[K]
    default:
      return value as CameraSettings[K]
  }
}

export function normalizeSettings(settings: CameraSettings): CameraSettings {
  return {
    iso: normalizeSetting('iso', settings.iso),
    shutterSpeed: normalizeSetting('shutterSpeed', settings.shutterSpeed),
    aperture: normalizeSetting('aperture', settings.aperture),
    whiteBalanceKelvin: normalizeSetting('whiteBalanceKelvin', settings.whiteBalanceKelvin),
    exposureCompensation: normalizeSetting('exposureCompensation', settings.exposureCompensation),
    tint: normalizeSetting('tint', settings.tint),
  }
}

export function settingsEqual(a: CameraSettings, b: CameraSettings): boolean {
  return (
    a.iso === b.iso &&
    a.shutterSpeed === b.shutterSpeed &&
    a.aperture === b.aperture &&
    a.whiteBalanceKelvin === b.whiteBalanceKelvin &&
    a.exposureCompensation === b.exposureCompensation &&
    a.tint === b.tint
  )
}
