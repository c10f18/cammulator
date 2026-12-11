/**
 * 얇은 렌즈 모델 기반 광학 계산. 단위: 렌즈 관련 길이는 mm, 거리 입력은 m.
 */

export interface LensGeometry {
  focalLengthMm: number
  sensorWidthMm: number
}

/**
 * 초점 거리 focusM에 맞췄을 때 distanceM에 있는 점이 센서에 만드는 착란원 지름(mm).
 * c = f² / (N (s_f − f)) · |s − s_f| / s
 */
export function circleOfConfusionMm(
  fNumber: number,
  focusM: number,
  distanceM: number,
  focalLengthMm: number,
): number {
  const f = focalLengthMm
  const sf = focusM * 1000
  const s = distanceM * 1000
  return ((f * f) / (fNumber * (sf - f))) * (Math.abs(s - sf) / s)
}

/** 센서 위 길이(mm)를 미리보기 이미지의 픽셀 길이로 변환 */
export function sensorMmToPixels(mm: number, imageWidthPx: number, sensorWidthMm: number): number {
  return (mm / sensorWidthMm) * imageWidthPx
}

export interface DepthOfField {
  nearM: number
  /** 과초점 거리 이상에 초점을 맞추면 무한대 */
  farM: number
  hyperfocalM: number
}

/** 허용 착란원 cocLimitMm 기준 피사계 심도 범위 */
export function depthOfField(
  fNumber: number,
  focusM: number,
  focalLengthMm: number,
  cocLimitMm: number,
): DepthOfField {
  const f = focalLengthMm
  const s = focusM * 1000
  const h = (f * f) / (fNumber * cocLimitMm) + f
  const near = (s * (h - f)) / (h + s - 2 * f)
  const far = s < h ? (s * (h - f)) / (h - s) : Infinity
  return { nearM: near / 1000, farM: far / 1000, hyperfocalM: h / 1000 }
}

/**
 * 거리 distanceM에서 speedMps로 수평 이동하는 피사체가 센서 위에서 움직이는 속도(mm/s).
 * 상의 배율 m = f / (s − f)
 */
export function imageSpeedMmPerSecond(
  speedMps: number,
  distanceM: number,
  focalLengthMm: number,
): number {
  const s = distanceM * 1000
  return speedMps * 1000 * (focalLengthMm / (s - focalLengthMm))
}

/** 노출 시간 동안 상이 이동한 거리(mm) = 모션 블러 길이 */
export function motionBlurMm(
  speedMps: number,
  distanceM: number,
  exposureSeconds: number,
  focalLengthMm: number,
): number {
  return imageSpeedMmPerSecond(speedMps, distanceM, focalLengthMm) * exposureSeconds
}
