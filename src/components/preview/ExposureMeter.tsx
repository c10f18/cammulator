import { computeExposure } from '../../domain/exposure'
import { getPreset } from '../../domain/presets'
import { formatEv } from '../../domain/scales'
import { useSimulatorStore } from '../../store/simulatorStore'

const RANGE = 3
const TICKS = Array.from({ length: RANGE * 6 + 1 }, (_, i) => i / 3 - RANGE)

export function ExposureMeter() {
  const settings = useSimulatorStore((s) => s.settings)
  const presetId = useSimulatorStore((s) => s.activePresetId)
  const { environment } = getPreset(presetId)
  const reading = computeExposure(settings, environment.sceneEv100).meterReading
  const value = Math.round(reading * 3) / 3
  const clamped = Math.max(-RANGE, Math.min(RANGE, value))
  const percent = ((clamped + RANGE) / (RANGE * 2)) * 100
  const over = value > RANGE
  const under = value < -RANGE

  let status = '적정 노출'
  if (value >= 1 / 3) status = '노출 과다'
  if (value <= -1 / 3) status = '노출 부족'

  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-semibold tracking-widest text-neutral-500">노출계</span>
        <span className="font-mono text-sm tabular-nums text-neutral-100">
          {formatEv(value)} EV <span className="ml-1 text-xs text-neutral-400">{status}</span>
        </span>
      </div>
      <div className="relative mt-3 h-8" role="meter" aria-valuemin={-RANGE} aria-valuemax={RANGE} aria-valuenow={clamped} aria-label="노출계">
        <div className="absolute inset-x-0 top-3 flex justify-between">
          {TICKS.map((t) => {
            const major = Number.isInteger(t)
            return (
              <span
                key={t}
                className={`w-px ${major ? 'h-3 bg-neutral-300' : 'mt-1 h-1.5 bg-neutral-600'}`}
              />
            )
          })}
        </div>
        <div className="absolute inset-x-0 top-7 flex justify-between font-mono text-[10px] text-neutral-500">
          {[-3, -2, -1, 0, 1, 2, 3].map((n) => (
            <span key={n} className="w-3 -translate-x-1 text-center">
              {n > 0 ? `+${n}` : n}
            </span>
          ))}
        </div>
        <div
          className="absolute top-0 h-3 w-0 -translate-x-1/2 border-x-[6px] border-t-[8px] border-x-transparent border-t-amber-400 transition-[left] duration-100"
          style={{ left: `${percent}%` }}
        />
        {under && <span className="absolute -left-4 top-1 text-amber-400">◀</span>}
        {over && <span className="absolute -right-4 top-1 text-amber-400">▶</span>}
      </div>
      <p className="mt-5 text-[11px] text-neutral-500">
        평균 측광 기준. 노출 보정({formatEv(settings.exposureCompensation)} EV)은 0점을 옮깁니다.
      </p>
    </div>
  )
}
