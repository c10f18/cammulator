import { useEffect, useRef, useState } from 'react'
import type { CameraSettings } from '../../domain/camera'
import { type PresetId, getPreset } from '../../domain/presets'
import { getScene } from '../../domain/scenes'
import { RENDER_HEIGHT, RENDER_WIDTH, getRenderClient } from '../../engine/renderClient'
import type { RenderSlot, RenderTimings } from '../../engine/types'
import { type CompareMode, useSimulatorStore } from '../../store/simulatorStore'

const MODES: { id: CompareMode; label: string }[] = [
  { id: 'after', label: 'After' },
  { id: 'split', label: '분할' },
  { id: 'before', label: 'Before' },
]

/** slot의 렌더링 결과를 canvas에 그리고, 현재 장면 프레임이 준비됐는지 돌려준다. */
function useSlotRender(
  slot: RenderSlot,
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  presetId: PresetId,
  settings: CameraSettings,
) {
  const [readySceneId, setReadySceneId] = useState<string | null>(null)
  const [timings, setTimings] = useState<RenderTimings | null>(null)
  const preset = getPreset(presetId)

  useEffect(() => {
    const client = getRenderClient()
    return client.subscribe(slot, (frame) => {
      canvasRef.current?.getContext('2d')?.putImageData(frame.image, 0, 0)
      setReadySceneId(frame.params.sceneId)
      setTimings(frame.timings)
    })
  }, [slot, canvasRef])

  useEffect(() => {
    getRenderClient().request(slot, getScene(preset.sceneId), {
      sceneId: preset.sceneId,
      environment: preset.environment,
      settings,
    })
  }, [slot, preset, settings])

  return { ready: readySceneId === preset.sceneId, timings }
}

export function SimulatorView() {
  const presetId = useSimulatorStore((s) => s.activePresetId)
  const settings = useSimulatorStore((s) => s.settings)
  const baseline = useSimulatorStore((s) => s.baseline)
  const baselineLabel = useSimulatorStore((s) => s.baselineLabel)
  const mode = useSimulatorStore((s) => s.compareMode)
  const split = useSimulatorStore((s) => s.splitPosition)
  const setMode = useSimulatorStore((s) => s.setCompareMode)
  const setSplit = useSimulatorStore((s) => s.setSplitPosition)
  const setBaselineToCurrent = useSimulatorStore((s) => s.setBaselineToCurrent)

  const afterRef = useRef<HTMLCanvasElement>(null)
  const beforeRef = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const after = useSlotRender('after', afterRef, presetId, settings)
  const before = useSlotRender('before', beforeRef, presetId, baseline)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => getRenderClient().onError(setError), [])

  const beforeClip =
    mode === 'before' ? 'none' : mode === 'after' ? 'inset(0 100% 0 0)' : `inset(0 ${(1 - split) * 100}% 0 0)`

  const dragTo = (clientX: number) => {
    const rect = frameRef.current?.getBoundingClientRect()
    if (rect) setSplit((clientX - rect.left) / rect.width)
  }

  const scene = getScene(getPreset(presetId).sceneId)

  return (
    <section aria-label="결과 이미지" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border border-neutral-700 p-0.5" role="group" aria-label="비교 방식">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              aria-pressed={mode === m.id}
              className={`rounded px-3 py-1 text-sm ${
                mode === m.id ? 'bg-neutral-700 text-white' : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={setBaselineToCurrent}
          className="rounded-md border border-neutral-700 px-3 py-1 text-sm text-neutral-300 hover:bg-neutral-800"
        >
          현재 설정을 Before로
        </button>
        <span className="text-xs text-neutral-500">Before 기준: {baselineLabel}</span>
      </div>

      <div
        ref={frameRef}
        className="relative aspect-[3/2] w-full select-none overflow-hidden rounded-lg bg-neutral-900"
        onPointerDown={(e) => {
          if (mode !== 'split') return
          e.currentTarget.setPointerCapture(e.pointerId)
          dragTo(e.clientX)
        }}
        onPointerMove={(e) => {
          if (mode === 'split' && e.currentTarget.hasPointerCapture(e.pointerId)) dragTo(e.clientX)
        }}
      >
        <canvas ref={afterRef} width={RENDER_WIDTH} height={RENDER_HEIGHT} className="absolute inset-0 h-full w-full" />
        <canvas
          ref={beforeRef}
          width={RENDER_WIDTH}
          height={RENDER_HEIGHT}
          className="absolute inset-0 h-full w-full"
          style={{ clipPath: beforeClip }}
        />

        {mode === 'split' && (
          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/80 shadow"
            style={{ left: `${split * 100}%` }}
          >
            <span className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white px-1.5 py-0.5 text-xs text-neutral-900">
              ⇔
            </span>
          </div>
        )}
        {mode !== 'after' && (
          <span className="absolute left-2 top-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">Before</span>
        )}
        {mode !== 'before' && (
          <span className="absolute right-2 top-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">After</span>
        )}
        <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-0.5 text-[11px] text-neutral-200">
          시뮬레이션 이미지 · {scene.name} (임시 레이어)
        </span>
        {(!after.ready || (mode !== 'after' && !before.ready)) && (
          <div className="absolute inset-0 grid place-items-center bg-neutral-950/60 text-sm text-neutral-300">
            장면 준비 중…
          </div>
        )}
        {error && (
          <div className="absolute inset-x-0 bottom-0 bg-red-900/80 px-3 py-2 text-xs text-red-100">
            렌더링 오류: {error}
          </div>
        )}
      </div>

      {after.timings && (
        <p className="text-right font-mono text-[10px] text-neutral-600">
          광학 {after.timings.opticsCached ? '캐시' : `${after.timings.opticsMs.toFixed(0)}ms`} · 센서·현상{' '}
          {after.timings.sensorMs.toFixed(0)}ms
        </p>
      )}
    </section>
  )
}
