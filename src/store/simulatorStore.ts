import { create } from 'zustand'
import {
  type CameraSettings,
  DEFAULT_SETTINGS,
  type SettingKey,
  normalizeSetting,
} from '../domain/camera'
import { INITIAL_PRESET_ID, type PresetId, getPreset } from '../domain/presets'

export type CompareMode = 'after' | 'split' | 'before'

export interface SimulatorState {
  settings: CameraSettings
  /** 현재 프리셋. 장면과 조명을 결정한다. */
  activePresetId: PresetId
  /** Before 비교 기준 설정 */
  baseline: CameraSettings
  baselineLabel: string
  compareMode: CompareMode
  /** 분할 비교에서 Before가 차지하는 비율 0~1 */
  splitPosition: number

  setSetting: <K extends SettingKey>(key: K, value: number) => void
  applyPreset: (id: PresetId) => void
  reapplyPreset: () => void
  resetSettings: () => void
  setBaselineToCurrent: () => void
  setCompareMode: (mode: CompareMode) => void
  setSplitPosition: (position: number) => void
}

const initialPreset = getPreset(INITIAL_PRESET_ID)

export const useSimulatorStore = create<SimulatorState>()((set, get) => ({
  settings: { ...initialPreset.settings },
  activePresetId: initialPreset.id,
  baseline: { ...initialPreset.settings },
  baselineLabel: `${initialPreset.name} 추천 설정`,
  compareMode: 'after',
  splitPosition: 0.5,

  setSetting: (key, value) =>
    set((state) => ({ settings: { ...state.settings, [key]: normalizeSetting(key, value) } })),

  applyPreset: (id) => {
    const preset = getPreset(id)
    set({
      activePresetId: id,
      settings: { ...preset.settings },
      baseline: { ...preset.settings },
      baselineLabel: `${preset.name} 추천 설정`,
    })
  },

  reapplyPreset: () => get().applyPreset(get().activePresetId),

  resetSettings: () =>
    set({
      settings: { ...DEFAULT_SETTINGS },
      baseline: { ...DEFAULT_SETTINGS },
      baselineLabel: '카메라 기본값',
    }),

  setBaselineToCurrent: () =>
    set((state) => ({ baseline: { ...state.settings }, baselineLabel: '직접 고정한 설정' })),

  setCompareMode: (mode) => set({ compareMode: mode }),

  setSplitPosition: (position) => set({ splitPosition: Math.min(1, Math.max(0, position)) }),
}))
