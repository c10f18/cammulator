import type { CameraSettings } from './camera'
import { apertureStops, isoStops, shutterStops } from './scales'

export interface ExposureReading {
  /** 조리개 값 AV = 2·log2(N) */
  av: number
  /** 셔터 값 TV = -log2(t) */
  tv: number
  /** 감도 값 SV = log2(ISO/100) */
  sv: number
  /** 카메라 설정의 EV (ISO 100 기준) = AV + TV */
  cameraEv100: number
  /** 센서가 받은 빛의 양. 장면 EV 대비 스톱 (ISO와 무관) */
  lightStops: number
  /** 출력 밝기 기준 노출 차이. 0이면 측광 기준 적정 노출 */
  exposureDelta: number
  /** 노출계 표시값 = 노출 차이 − 노출 보정 */
  meterReading: number
}

/**
 * 노출 계산.
 * 센서에 닿는 빛 ∝ 장면 휘도 × t / N² → lightStops = 장면EV − AV − TV
 * ISO는 빛의 양이 아니라 신호 증폭(게인)이다 → exposureDelta = lightStops + SV
 */
export function computeExposure(settings: CameraSettings, sceneEv100: number): ExposureReading {
  const av = apertureStops(settings.aperture)
  const tv = shutterStops(settings.shutterSpeed)
  const sv = isoStops(settings.iso)
  const lightStops = sceneEv100 - av - tv
  const exposureDelta = lightStops + sv
  return {
    av,
    tv,
    sv,
    cameraEv100: av + tv,
    lightStops,
    exposureDelta,
    meterReading: exposureDelta - settings.exposureCompensation,
  }
}
