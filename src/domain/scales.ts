/**
 * 카메라 설정값의 표준 단계(1/3스톱)와 스톱 계산.
 *
 * 카메라에 표기되는 값은 반올림된 숫자다(1/125s는 실제 2^-7 = 1/128s, f/5.6은 2^2.5 ≈ 5.657).
 * 노출 계산에는 표기값을 가장 가까운 1/3스톱으로 맞춘 정확한 스톱을 쓴다.
 */

export const ISO_VALUES = [
  100, 125, 160, 200, 250, 320, 400, 500, 640, 800, 1000, 1250, 1600, 2000, 2500, 3200, 4000, 5000,
  6400, 8000, 10000, 12800,
] as const

/** 느린 셔터 → 빠른 셔터 순. 초 단위 표기값. */
export const SHUTTER_VALUES = [
  30, 25, 20, 15, 13, 10, 8, 6, 5, 4, 3.2, 2.5, 2, 1.6, 1.3, 1, 0.8, 0.6, 0.5, 0.4, 0.3, 1 / 4,
  1 / 5, 1 / 6, 1 / 8, 1 / 10, 1 / 13, 1 / 15, 1 / 20, 1 / 25, 1 / 30, 1 / 40, 1 / 50, 1 / 60,
  1 / 80, 1 / 100, 1 / 125, 1 / 160, 1 / 200, 1 / 250, 1 / 320, 1 / 400, 1 / 500, 1 / 640, 1 / 800,
  1 / 1000, 1 / 1250, 1 / 1600, 1 / 2000, 1 / 2500, 1 / 3200, 1 / 4000,
] as const

/** 개방 → 조임 순. f값 표기값. */
export const APERTURE_VALUES = [
  1.4, 1.6, 1.8, 2, 2.2, 2.5, 2.8, 3.2, 3.5, 4, 4.5, 5, 5.6, 6.3, 7.1, 8, 9, 10, 11, 13, 14, 16, 18,
  20, 22,
] as const

/** -3 ~ +3EV, 1/3스톱 */
export const EXPOSURE_COMPENSATION_VALUES = Array.from({ length: 19 }, (_, i) => (i - 9) / 3)

export const WB_MIN_KELVIN = 2500
export const WB_MAX_KELVIN = 10000
export const WB_STEP_KELVIN = 100

export const TINT_MIN = -100
export const TINT_MAX = 100

/** 1/3 단위로 반올림 */
export function roundToThird(x: number): number {
  return Math.round(x * 3) / 3
}

/** 조리개 값 AV = 2·log2(N) */
export function apertureStops(fNumber: number): number {
  return roundToThird(2 * Math.log2(fNumber))
}

/** 셔터 값 TV = -log2(t) */
export function shutterStops(seconds: number): number {
  return roundToThird(-Math.log2(seconds))
}

/** 감도 값 SV = log2(ISO/100). ISO 100 기준. */
export function isoStops(iso: number): number {
  return roundToThird(Math.log2(iso / 100))
}

/** 표기값에 대응하는 정확한 f값 (2^(AV/2)) */
export function exactFNumber(fNumber: number): number {
  return 2 ** (apertureStops(fNumber) / 2)
}

/** 표기값에 대응하는 정확한 노출 시간 (2^-TV) */
export function exactShutterSeconds(seconds: number): number {
  return 2 ** -shutterStops(seconds)
}

/** 로그 거리 기준으로 가장 가까운 단계의 인덱스 */
export function nearestLogIndex(values: readonly number[], value: number): number {
  let best = 0
  let bestDist = Infinity
  const target = Math.log(value)
  for (let i = 0; i < values.length; i++) {
    const d = Math.abs(Math.log(values[i]) - target)
    if (d < bestDist) {
      bestDist = d
      best = i
    }
  }
  return best
}

export function nearestLinearIndex(values: readonly number[], value: number): number {
  let best = 0
  let bestDist = Infinity
  for (let i = 0; i < values.length; i++) {
    const d = Math.abs(values[i] - value)
    if (d < bestDist) {
      bestDist = d
      best = i
    }
  }
  return best
}

export function clamp(x: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, x))
}

// ── 화이트밸런스 슬라이더: 미레드(1e6/K) 공간에서 선형 ──
// 색 변화는 켈빈보다 미레드에 비례하므로, 낮은 K 구간을 더 촘촘하게 조작할 수 있다.

export const WB_SLIDER_MAX = 1000
const MIRED_AT_MIN = 1e6 / WB_MIN_KELVIN
const MIRED_AT_MAX = 1e6 / WB_MAX_KELVIN

export function kelvinToSliderPosition(kelvin: number): number {
  const mired = 1e6 / clamp(kelvin, WB_MIN_KELVIN, WB_MAX_KELVIN)
  return Math.round(((MIRED_AT_MIN - mired) / (MIRED_AT_MIN - MIRED_AT_MAX)) * WB_SLIDER_MAX)
}

export function sliderPositionToKelvin(position: number): number {
  const t = clamp(position, 0, WB_SLIDER_MAX) / WB_SLIDER_MAX
  const mired = MIRED_AT_MIN - t * (MIRED_AT_MIN - MIRED_AT_MAX)
  return snapKelvin(1e6 / mired)
}

export function snapKelvin(kelvin: number): number {
  return clamp(Math.round(kelvin / WB_STEP_KELVIN) * WB_STEP_KELVIN, WB_MIN_KELVIN, WB_MAX_KELVIN)
}

// ── 표기 ──

export function formatShutter(seconds: number): string {
  if (seconds >= 0.3) return `${Number(seconds.toFixed(1))}s`
  return `1/${Math.round(1 / seconds)}s`
}

export function formatAperture(fNumber: number): string {
  return `f/${fNumber}`
}

export function formatIso(iso: number): string {
  return `ISO ${iso}`
}

export function formatEv(ev: number, digits = 1): string {
  const rounded = Number(ev.toFixed(digits))
  if (rounded === 0) return '0'
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(digits)}`
}

export function formatKelvin(kelvin: number): string {
  return `${kelvin}K`
}

export function formatTint(tint: number): string {
  if (tint === 0) return '0'
  return tint > 0 ? `M${tint}` : `G${-tint}`
}
