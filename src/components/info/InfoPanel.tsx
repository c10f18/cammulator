import type { ReactNode } from 'react'
import { VIRTUAL_CAMERA } from '../../domain/camera'
import { FIDELITY_LABEL } from '../../domain/controlInfo'
import { computeExposure } from '../../domain/exposure'
import { depthOfField } from '../../domain/optics'
import { getPreset } from '../../domain/presets'
import { exactFNumber, formatAperture, formatEv, formatShutter } from '../../domain/scales'
import { getScene } from '../../domain/scenes'
import { layerOptics } from '../../engine/pipeline'
import { RENDER_WIDTH } from '../../engine/renderClient'
import { useSimulatorStore } from '../../store/simulatorStore'

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-3">
      <h3 className="mb-2 text-xs font-semibold tracking-widest text-neutral-500">{title}</h3>
      <div className="space-y-1 text-sm text-neutral-300">{children}</div>
    </section>
  )
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-neutral-500">{label}</span>
      <span className="text-right font-mono tabular-nums text-neutral-100">{value}</span>
    </div>
  )
}

const formatMeters = (m: number) => (m === Infinity ? '∞' : m >= 100 ? `${m.toFixed(0)}m` : `${m.toFixed(2)}m`)

export function InfoPanel() {
  const settings = useSimulatorStore((s) => s.settings)
  const preset = getPreset(useSimulatorStore((s) => s.activePresetId))
  const scene = getScene(preset.sceneId)
  const { environment } = preset
  const exposure = computeExposure(settings, environment.sceneEv100)
  const dof = depthOfField(
    exactFNumber(settings.aperture),
    scene.focusDistanceM,
    VIRTUAL_CAMERA.focalLengthMm,
    VIRTUAL_CAMERA.cocLimitMm,
  )
  const optics = layerOptics(scene, settings.aperture, settings.shutterSpeed, RENDER_WIDTH)
  const movers = scene.layers.filter((l) => l.motion)
  const background = optics[0]

  return (
    <aside aria-label="노출 정보와 학습 노트" className="space-y-3">
      <Card title="조명 환경">
        <p className="text-neutral-100">
          {preset.name} <span className="text-neutral-500">· {preset.description}</span>
        </p>
        <Row label="장면 밝기" value={`EV ${environment.sceneEv100}`} />
        <Row label="광원 색온도" value={`${environment.lightKelvin}K`} />
        {environment.lightDuv !== 0 && <Row label="녹색 편향(duv)" value={`+${environment.lightDuv}`} />}
        <p className="pt-1 text-xs leading-relaxed text-neutral-400">{environment.summary}</p>
      </Card>

      <Card title="노출 계산">
        <Row label="조리개 AV" value={`${exposure.av.toFixed(1)} (${formatAperture(settings.aperture)})`} />
        <Row label="셔터 TV" value={`${exposure.tv.toFixed(1)} (${formatShutter(settings.shutterSpeed)})`} />
        <Row label="카메라 EV (ISO 100)" value={(exposure.av + exposure.tv).toFixed(1)} />
        <Row label="센서가 받은 빛" value={`${formatEv(exposure.lightStops)} 스톱`} />
        <Row label="ISO 증폭 SV" value={`${formatEv(exposure.sv)} 스톱`} />
        <Row label="출력 노출 차이" value={`${formatEv(exposure.exposureDelta)} EV`} />
        <p className="pt-1 text-xs leading-relaxed text-neutral-400">
          빛 = 장면 EV − AV − TV, 출력 = 빛 + ISO 증폭. 0이면 평균 밝기가 18% 회색으로 기록됩니다.
        </p>
      </Card>

      <Card title="피사계 심도">
        <Row label="초점 거리" value={formatMeters(scene.focusDistanceM)} />
        <Row label="선명한 범위" value={`${formatMeters(dof.nearM)} ~ ${formatMeters(dof.farM)}`} />
        <Row label="과초점 거리" value={formatMeters(dof.hyperfocalM)} />
        <Row label="배경 흐림 지름" value={`${background.defocusPx.toFixed(1)}px`} />
        <p className="pt-1 text-xs leading-relaxed text-neutral-400">
          50mm 렌즈, 풀프레임, 허용 착란원 {VIRTUAL_CAMERA.cocLimitMm}mm 기준.
        </p>
      </Card>

      <Card title="움직임 잔상">
        {movers.length === 0 && <p className="text-xs text-neutral-500">이 장면에는 움직이는 피사체가 없습니다.</p>}
        {movers.map((layer) => {
          const px = optics.find((o) => o.layerId === layer.id)?.motionPx ?? 0
          return (
            <Row
              key={layer.id}
              label={`${layer.id} (${layer.motion!.speedMps}m/s, ${layer.distanceM}m)`}
              value={px < 1 ? '정지' : `${px.toFixed(px < 10 ? 1 : 0)}px`}
            />
          )
        })}
        <p className="pt-1 text-xs leading-relaxed text-neutral-400">
          잔상 길이 = 상의 이동 속도 × 노출 시간. 삼각대에 고정해 손떨림은 없다고 가정합니다.
        </p>
      </Card>

      <Card title="학습 노트">
        <p className="text-xs leading-relaxed text-neutral-300">{preset.learningNote}</p>
      </Card>

      <Card title="모델 구분">
        <ul className="space-y-1 text-xs text-neutral-400">
          <li>
            <span className="text-emerald-300">{FIDELITY_LABEL.physical}</span>: 노출량, ISO 증폭, 착란원·잔상 크기, 노출계
          </li>
          <li>
            <span className="text-sky-300">{FIDELITY_LABEL['physical-approx']}</span>: 센서 노이즈(가상 센서), 광원 색
          </li>
          <li>
            <span className="text-amber-300">{FIDELITY_LABEL.approx}</span>: 보케 모양, 레이어 평면 장면, RGB 화이트밸런스
          </li>
        </ul>
      </Card>
    </aside>
  )
}
