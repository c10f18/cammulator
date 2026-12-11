import { useId, useState } from 'react'
import { type ControlInfo, FIDELITY_LABEL, type Fidelity } from '../../domain/controlInfo'

interface SettingSliderProps {
  info: ControlInfo
  valueText: string
  /** 프리셋 추천값과 다르면 표시 */
  changed: boolean
  min: number
  max: number
  step?: number
  position: number
  minText: string
  maxText: string
  onChange: (position: number) => void
}

const FIDELITY_STYLE: Record<Fidelity, string> = {
  physical: 'border-emerald-500/40 text-emerald-300',
  'physical-approx': 'border-sky-500/40 text-sky-300',
  approx: 'border-amber-500/40 text-amber-300',
}

export function SettingSlider({
  info,
  valueText,
  changed,
  min,
  max,
  step = 1,
  position,
  minText,
  maxText,
  onChange,
}: SettingSliderProps) {
  const id = useId()
  const [open, setOpen] = useState(false)

  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-neutral-100">
          {info.label}
          <span className="ml-1.5 text-xs text-neutral-500">{info.en}</span>
        </label>
        <span
          className={`font-mono text-sm tabular-nums ${changed ? 'text-amber-300' : 'text-neutral-100'}`}
          title={changed ? '프리셋 추천값에서 변경됨' : undefined}
        >
          {valueText}
        </span>
      </div>

      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={position}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full cursor-pointer"
        aria-valuetext={valueText}
      />
      <div className="flex justify-between text-[11px] text-neutral-500">
        <span>
          {info.left.label} · {minText}
        </span>
        <span>
          {maxText} · {info.right.label}
        </span>
      </div>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="mt-2 text-xs text-neutral-400 underline-offset-2 hover:text-neutral-200 hover:underline"
        aria-expanded={open}
      >
        {open ? '설명 접기' : '이 설정은?'}
      </button>
      {open && (
        <div className="mt-2 space-y-2 text-xs leading-relaxed text-neutral-300">
          <p>{info.meaning}</p>
          <p>
            <span className="text-neutral-500">◀ {info.left.label}: </span>
            {info.left.effect}
          </p>
          <p>
            <span className="text-neutral-500">{info.right.label} ▶: </span>
            {info.right.effect}
          </p>
          <div className="flex flex-wrap gap-1">
            {info.effects.map((e) => (
              <span
                key={e.name}
                className={`rounded border px-1.5 py-0.5 text-[10px] ${FIDELITY_STYLE[e.fidelity]}`}
              >
                {e.name}: {FIDELITY_LABEL[e.fidelity]}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
