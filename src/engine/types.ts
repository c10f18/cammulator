import type { CameraSettings } from '../domain/camera'

// ── 장면 정의 (src/data/scenes.json) ──

export type PainterParams = Record<string, unknown>

export type LayerSource =
  | { type: 'image'; src: string }
  | { type: 'procedural'; draw: PainterCall[] }

export interface PainterCall {
  painter: string
  params?: PainterParams
}

export interface SceneLayerDefinition {
  id: string
  /** 카메라에서 레이어 평면까지의 거리(m) */
  distanceM: number
  /** 반사율 대비 밝기(스톱). 하늘·조명기구 등 */
  luminanceStops?: number
  /** 수평 등속 이동 */
  motion?: { speedMps: number }
  source: LayerSource
}

export interface SceneDefinition {
  id: string
  name: string
  /** 초점을 맞춘 거리(m). 주 피사체 거리 */
  focusDistanceM: number
  /** 뒤 → 앞 순서 */
  layers: SceneLayerDefinition[]
}

// ── 조명 환경 ──

export interface LightingEnvironment {
  /** ISO 100에서 적정 노출이 되는 EV (평균 측광 기준) */
  sceneEv100: number
  /** 광원 상관 색온도(K) */
  lightKelvin: number
  /** 플랑크 궤적으로부터의 편차. + 녹색 / − 자홍 */
  lightDuv: number
  summary: string
}

// ── 렌더링 ──

export interface RenderParams {
  sceneId: string
  environment: LightingEnvironment
  settings: CameraSettings
}

export type RenderSlot = 'after' | 'before'

/** 레이어 한 장: 선형 RGB, premultiplied alpha, RGBA 인터리브 */
export interface LoadedLayer {
  definition: SceneLayerDefinition
  pixels: Float32Array
}

export interface LoadedScene {
  definition: SceneDefinition
  width: number
  height: number
  layers: LoadedLayer[]
}

export interface RenderTimings {
  opticsMs: number
  sensorMs: number
  opticsCached: boolean
}

export type WorkerRequest =
  | { type: 'loadScene'; scene: SceneDefinition; width: number; height: number }
  | { type: 'render'; requestId: number; slot: RenderSlot; params: RenderParams }

export type WorkerResponse =
  | { type: 'sceneLoaded'; sceneId: string }
  | {
      type: 'rendered'
      requestId: number
      slot: RenderSlot
      width: number
      height: number
      pixels: Uint8ClampedArray<ArrayBuffer>
      timings: RenderTimings
    }
  | { type: 'error'; requestId?: number; slot?: RenderSlot; message: string }
