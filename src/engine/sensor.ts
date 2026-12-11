/**
 * 가상 센서 노이즈 모델 (물리 기반 근사).
 *
 * - 센서가 모은 전자 수 e는 빛의 양에 비례하고 ISO와 무관하다.
 * - 샷 노이즈: 광자 도달의 통계적 요동, 표준편차 √e
 * - 읽기 노이즈: 증폭 전 성분(READ_NOISE_PRE)과 증폭 후 성분(READ_NOISE_POST)
 *   증폭 후 성분은 입력 기준으로 게인만큼 작아진다.
 * - 출력 = 게인 × 신호. 같은 출력 밝기라도 빛을 적게 모으고 게인을 키우면 노이즈가 커진다.
 *
 * 파라미터는 실제 특정 센서가 아닌 가상값이며, 미리보기 한 픽셀을 센서 한 픽셀로 본다.
 */

/** ISO 100에서 출력 1.0(포화)에 해당하는 전자 수 */
export const FULL_WELL_ELECTRONS = 20000
export const READ_NOISE_PRE = 2.5
export const READ_NOISE_POST = 12

/** 입력 기준 읽기 노이즈(전자) */
export function readNoiseElectrons(gain: number): number {
  const post = READ_NOISE_POST / gain
  return Math.sqrt(READ_NOISE_PRE * READ_NOISE_PRE + post * post)
}

/**
 * 출력 단위 노이즈 표준편차.
 * @param exposure ISO 100 기준 정규화 노출량 (1.0 = 포화 전자 수)
 * @param gain ISO/100
 */
export function noiseSigma(exposure: number, gain: number): number {
  const electrons = Math.max(exposure, 0) * FULL_WELL_ELECTRONS
  const read = readNoiseElectrons(gain)
  return (gain * Math.sqrt(electrons + read * read)) / FULL_WELL_ELECTRONS
}

/** 신호 대 잡음비 */
export function signalToNoise(exposure: number, gain: number): number {
  return (exposure * gain) / noiseSigma(exposure, gain)
}

/** 고정 시드 의사난수 (mulberry32) */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 표준정규분포 값 count개 (Box–Muller). 같은 시드면 같은 패턴. */
export function createNoiseField(count: number, seed = 20261211): Float32Array {
  const rand = mulberry32(seed)
  const out = new Float32Array(count)
  for (let i = 0; i < count; i += 2) {
    const u1 = Math.max(rand(), 1e-12)
    const u2 = rand()
    const mag = Math.sqrt(-2 * Math.log(u1))
    out[i] = mag * Math.cos(2 * Math.PI * u2)
    if (i + 1 < count) out[i + 1] = mag * Math.sin(2 * Math.PI * u2)
  }
  return out
}
