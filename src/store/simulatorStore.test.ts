import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../domain/camera'
import { getPreset } from '../domain/presets'
import { useSimulatorStore } from './simulatorStore'

const initial = useSimulatorStore.getState()

describe('시뮬레이터 스토어', () => {
  beforeEach(() => useSimulatorStore.setState(initial, true))

  it('프리셋을 적용하면 추천 설정과 Before 기준이 함께 바뀐다', () => {
    useSimulatorStore.getState().applyPreset('incandescent')
    const state = useSimulatorStore.getState()
    expect(state.activePresetId).toBe('incandescent')
    expect(state.settings).toEqual(getPreset('incandescent').settings)
    expect(state.baseline).toEqual(getPreset('incandescent').settings)
  })

  it('프리셋 적용 후에도 개별 설정을 바꿀 수 있고, 값은 표준 단계로 맞춰진다', () => {
    const { applyPreset, setSetting } = useSimulatorStore.getState()
    applyPreset('midday')
    setSetting('iso', 1000)
    setSetting('shutterSpeed', 1 / 33)
    const state = useSimulatorStore.getState()
    expect(state.settings.iso).toBe(1000)
    expect(state.settings.shutterSpeed).toBeCloseTo(1 / 30)
    expect(state.activePresetId).toBe('midday')
    expect(state.baseline).toEqual(getPreset('midday').settings)
  })

  it('프리셋 재적용은 추천 설정을 복원하고, 초기화는 조명을 유지한 채 기본값으로 돌린다', () => {
    const { applyPreset, setSetting, reapplyPreset, resetSettings } = useSimulatorStore.getState()
    applyPreset('evening')
    setSetting('aperture', 16)
    reapplyPreset()
    expect(useSimulatorStore.getState().settings).toEqual(getPreset('evening').settings)

    setSetting('aperture', 16)
    resetSettings()
    const state = useSimulatorStore.getState()
    expect(state.settings).toEqual(DEFAULT_SETTINGS)
    expect(state.activePresetId).toBe('evening')
  })

  it('현재 설정을 Before 기준으로 고정할 수 있다', () => {
    const { setSetting, setBaselineToCurrent } = useSimulatorStore.getState()
    setSetting('iso', 3200)
    setBaselineToCurrent()
    setSetting('iso', 100)
    expect(useSimulatorStore.getState().baseline.iso).toBe(3200)
    expect(useSimulatorStore.getState().settings.iso).toBe(100)
  })
})
