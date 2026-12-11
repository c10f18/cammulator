import presetData from '../data/presets.json'
import type { LightingEnvironment } from '../engine/types'
import { type CameraSettings, normalizeSettings } from './camera'

export const PRESET_IDS = [
  'morning',
  'midday',
  'evening',
  'overcast',
  'clear',
  'incandescent',
  'daylight-led',
  'fluorescent',
] as const

export type PresetId = (typeof PRESET_IDS)[number]

export interface Preset {
  id: PresetId
  name: string
  description: string
  environment: LightingEnvironment
  /** 추천 카메라 설정 */
  settings: CameraSettings
  sceneId: string
  previewAsset: string | null
  learningNote: string
}

export const INITIAL_PRESET_ID: PresetId = 'clear'

function isPresetId(id: string): id is PresetId {
  return (PRESET_IDS as readonly string[]).includes(id)
}

/** JSON 프리셋을 검증하고 설정값을 표준 단계에 맞춘다. */
export function parsePresets(raw: unknown): Preset[] {
  if (!Array.isArray(raw)) throw new Error('presets.json은 배열이어야 합니다.')
  return raw.map((item, index) => {
    const p = item as Preset
    if (typeof p.id !== 'string' || !isPresetId(p.id)) {
      throw new Error(`presets[${index}]: 알 수 없는 프리셋 id "${String(p.id)}"`)
    }
    const env = p.environment
    if (
      !env ||
      typeof env.sceneEv100 !== 'number' ||
      typeof env.lightKelvin !== 'number' ||
      typeof env.lightDuv !== 'number'
    ) {
      throw new Error(`presets[${index}] (${p.id}): environment 값이 올바르지 않습니다.`)
    }
    return { ...p, settings: normalizeSettings(p.settings) }
  })
}

export const PRESETS: readonly Preset[] = parsePresets(presetData)

export function getPreset(id: PresetId): Preset {
  const preset = PRESETS.find((p) => p.id === id)
  if (!preset) throw new Error(`프리셋 "${id}"를 찾을 수 없습니다.`)
  return preset
}
