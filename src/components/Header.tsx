import { settingsEqual } from '../domain/camera'
import { PRESETS, getPreset } from '../domain/presets'
import { useSimulatorStore } from '../store/simulatorStore'

export function Header() {
  const activePresetId = useSimulatorStore((s) => s.activePresetId)
  const settings = useSimulatorStore((s) => s.settings)
  const applyPreset = useSimulatorStore((s) => s.applyPreset)
  const reapplyPreset = useSimulatorStore((s) => s.reapplyPreset)
  const resetSettings = useSimulatorStore((s) => s.resetSettings)
  const custom = !settingsEqual(settings, getPreset(activePresetId).settings)

  return (
    <header className="border-b border-neutral-800 bg-neutral-950/90 px-4 py-3">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-baseline gap-2">
          <h1 className="text-lg font-bold tracking-[0.2em] text-amber-300">CAMMULATOR</h1>
          <span className="hidden text-xs text-neutral-500 sm:inline">카메라 작동 원리 시뮬레이터</span>
        </div>

        <nav aria-label="촬영 환경 프리셋" className="flex basis-full flex-wrap gap-1.5 md:flex-1 md:basis-auto">
          {PRESETS.map((preset) => {
            const active = preset.id === activePresetId
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                title={preset.description}
                aria-pressed={active}
                className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                  active
                    ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                    : 'border-neutral-700 text-neutral-300 hover:border-neutral-500 hover:text-neutral-100'
                }`}
              >
                {preset.name}
              </button>
            )
          })}
        </nav>

        <div className="flex items-center gap-2">
          {custom && (
            <span className="rounded bg-amber-400/15 px-2 py-0.5 text-xs text-amber-300">사용자 설정</span>
          )}
          <button
            type="button"
            onClick={reapplyPreset}
            disabled={!custom}
            className="rounded-md border border-neutral-700 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            프리셋 재적용
          </button>
          <button
            type="button"
            onClick={resetSettings}
            className="rounded-md border border-neutral-700 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800"
          >
            초기화
          </button>
        </div>
      </div>
    </header>
  )
}
