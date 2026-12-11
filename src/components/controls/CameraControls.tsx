import { type CameraSettings } from '../../domain/camera'
import { CONTROL_INFO } from '../../domain/controlInfo'
import { getPreset } from '../../domain/presets'
import {
  APERTURE_VALUES,
  EXPOSURE_COMPENSATION_VALUES,
  ISO_VALUES,
  SHUTTER_VALUES,
  TINT_MAX,
  TINT_MIN,
  WB_MAX_KELVIN,
  WB_MIN_KELVIN,
  WB_SLIDER_MAX,
  formatAperture,
  formatEv,
  formatKelvin,
  formatShutter,
  formatTint,
  kelvinToSliderPosition,
  nearestLinearIndex,
  nearestLogIndex,
  sliderPositionToKelvin,
} from '../../domain/scales'
import { useSimulatorStore } from '../../store/simulatorStore'
import { SettingSlider } from './SettingSlider'

function StepSlider({
  settingKey,
  values,
  format,
  log = true,
}: {
  settingKey: keyof CameraSettings
  values: readonly number[]
  format: (v: number) => string
  log?: boolean
}) {
  const value = useSimulatorStore((s) => s.settings[settingKey])
  const recommended = useSimulatorStore((s) => getPreset(s.activePresetId).settings[settingKey])
  const setSetting = useSimulatorStore((s) => s.setSetting)
  const index = log ? nearestLogIndex(values, value) : nearestLinearIndex(values, value)
  return (
    <SettingSlider
      info={CONTROL_INFO[settingKey]}
      valueText={format(value)}
      changed={value !== recommended}
      min={0}
      max={values.length - 1}
      position={index}
      minText={format(values[0])}
      maxText={format(values[values.length - 1])}
      onChange={(i) => setSetting(settingKey, values[i])}
    />
  )
}

function WhiteBalanceSlider() {
  const value = useSimulatorStore((s) => s.settings.whiteBalanceKelvin)
  const recommended = useSimulatorStore(
    (s) => getPreset(s.activePresetId).settings.whiteBalanceKelvin,
  )
  const setSetting = useSimulatorStore((s) => s.setSetting)
  return (
    <SettingSlider
      info={CONTROL_INFO.whiteBalanceKelvin}
      valueText={formatKelvin(value)}
      changed={value !== recommended}
      min={0}
      max={WB_SLIDER_MAX}
      position={kelvinToSliderPosition(value)}
      minText={formatKelvin(WB_MIN_KELVIN)}
      maxText={formatKelvin(WB_MAX_KELVIN)}
      onChange={(p) => setSetting('whiteBalanceKelvin', sliderPositionToKelvin(p))}
    />
  )
}

function TintSlider() {
  const value = useSimulatorStore((s) => s.settings.tint)
  const recommended = useSimulatorStore((s) => getPreset(s.activePresetId).settings.tint)
  const setSetting = useSimulatorStore((s) => s.setSetting)
  return (
    <SettingSlider
      info={CONTROL_INFO.tint}
      valueText={formatTint(value)}
      changed={value !== recommended}
      min={TINT_MIN}
      max={TINT_MAX}
      position={value}
      minText={formatTint(TINT_MIN)}
      maxText={formatTint(TINT_MAX)}
      onChange={(p) => setSetting('tint', p)}
    />
  )
}

export function CameraControls() {
  return (
    <section aria-labelledby="camera-heading" className="space-y-3">
      <h2 id="camera-heading" className="text-xs font-semibold tracking-widest text-neutral-500">
        CAMERA
      </h2>
      <StepSlider settingKey="iso" values={ISO_VALUES} format={(v) => String(v)} />
      <StepSlider settingKey="shutterSpeed" values={SHUTTER_VALUES} format={formatShutter} />
      <StepSlider settingKey="aperture" values={APERTURE_VALUES} format={formatAperture} />
      <WhiteBalanceSlider />
      <TintSlider />
      <StepSlider
        settingKey="exposureCompensation"
        values={EXPOSURE_COMPENSATION_VALUES}
        format={(v) => `${formatEv(v)} EV`}
        log={false}
      />
    </section>
  )
}
