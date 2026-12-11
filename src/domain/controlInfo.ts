import type { SettingKey } from './camera'

export type Fidelity = 'physical' | 'physical-approx' | 'approx'

export const FIDELITY_LABEL: Record<Fidelity, string> = {
  physical: '물리 모델',
  'physical-approx': '물리 기반 근사',
  approx: '시각 근사',
}

export interface ControlInfo {
  label: string
  en: string
  meaning: string
  /** 슬라이더 왼쪽으로 갈 때 */
  left: { label: string; effect: string }
  /** 슬라이더 오른쪽으로 갈 때 */
  right: { label: string; effect: string }
  effects: { name: string; fidelity: Fidelity }[]
}

export const CONTROL_INFO: Record<SettingKey, ControlInfo> = {
  iso: {
    label: 'ISO 감도',
    en: 'ISO',
    meaning:
      '센서가 받은 신호를 얼마나 증폭할지 정합니다. 센서에 들어오는 빛의 양은 바뀌지 않습니다.',
    left: { label: '낮게', effect: '어두워지고 노이즈가 줄어듭니다. 밝기를 맞추려면 셔터·조리개로 빛을 더 모아야 합니다.' },
    right: { label: '높게', effect: '출력이 밝아지지만, 적은 빛을 키운 것이라 노이즈가 두드러지고 하이라이트 여유가 줄어듭니다.' },
    effects: [
      { name: '밝기(증폭)', fidelity: 'physical' },
      { name: '노이즈', fidelity: 'physical-approx' },
    ],
  },
  shutterSpeed: {
    label: '셔터 스피드',
    en: 'Shutter',
    meaning: '센서가 빛을 받는 시간(노출 시간)입니다. 시간이 두 배면 빛도 두 배(1스톱)입니다.',
    left: { label: '느리게', effect: '빛을 더 받아 밝아지고, 움직이는 피사체가 잔상으로 번집니다.' },
    right: { label: '빠르게', effect: '움직임이 선명하게 멈추지만 받는 빛이 줄어 어두워집니다.' },
    effects: [
      { name: '노출량', fidelity: 'physical' },
      { name: '잔상 길이', fidelity: 'physical' },
    ],
  },
  aperture: {
    label: '조리개',
    en: 'Aperture',
    meaning:
      '렌즈 구멍의 크기입니다. f값 = 초점거리 ÷ 구멍 지름이라 숫자가 작을수록 구멍이 큽니다.',
    left: { label: '열기(f값↓)', effect: '빛이 많이 들어오고 피사계 심도가 얕아져 초점 밖의 배경·전경이 흐려집니다.' },
    right: { label: '조이기(f값↑)', effect: '빛이 줄고 피사계 심도가 깊어져 앞뒤까지 선명해집니다.' },
    effects: [
      { name: '노출량', fidelity: 'physical' },
      { name: '흐림 크기', fidelity: 'physical' },
      { name: '보케 모양', fidelity: 'approx' },
    ],
  },
  whiteBalanceKelvin: {
    label: '화이트밸런스',
    en: 'WB',
    meaning:
      '카메라가 "조명이 이 색온도다"라고 가정하고 그 색을 상쇄합니다. 장면의 빛 자체는 바뀌지 않습니다.',
    left: { label: '낮은 K', effect: '붉은 조명으로 가정해 푸른 쪽으로 보정하므로 이미지가 차가워집니다.' },
    right: { label: '높은 K', effect: '푸른 조명으로 가정해 붉은 쪽으로 보정하므로 이미지가 따뜻해집니다.' },
    effects: [
      { name: '광원 색', fidelity: 'physical-approx' },
      { name: '색 보정', fidelity: 'approx' },
    ],
  },
  tint: {
    label: 'Tint',
    en: 'Tint',
    meaning:
      '색온도 축에 수직인 녹색↔자홍 편향을 보정합니다. 형광등처럼 스펙트럼이 고르지 않은 광원에 씁니다.',
    left: { label: '녹색(G)', effect: '자홍 조명으로 가정해 녹색을 더하므로 이미지가 녹색 쪽으로 갑니다.' },
    right: { label: '자홍(M)', effect: '녹색 조명으로 가정해 자홍을 더하므로 녹색 기운이 줄어듭니다.' },
    effects: [{ name: '색 보정', fidelity: 'approx' }],
  },
  exposureCompensation: {
    label: '노출 보정',
    en: 'EV',
    meaning:
      '노출계가 "적정"으로 판단하는 기준을 옮깁니다. 수동 노출에서는 이미지가 바뀌지 않고 노출계 눈금만 이동합니다.',
    left: { label: '−', effect: '더 어두운 결과를 적정으로 봅니다. 같은 설정이 노출계에서 과다(+) 쪽으로 표시됩니다.' },
    right: { label: '+', effect: '더 밝은 결과를 적정으로 봅니다. 같은 설정이 노출계에서 부족(−) 쪽으로 표시됩니다.' },
    effects: [{ name: '노출계 기준', fidelity: 'physical' }],
  },
}
