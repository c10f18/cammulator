/**
 * RGBA 인터리브 Float32 버퍼용 블러. 가장자리는 끝 픽셀을 연장(clamp)한다.
 * 이동 합(running sum)이라 반경과 무관하게 픽셀당 비용이 일정하다.
 */

/** 수평 박스 블러. 창 크기 = 2r+1 */
export function boxBlurH(src: Float32Array, dst: Float32Array, w: number, h: number, r: number) {
  const win = 2 * r + 1
  const inv = 1 / win
  for (let y = 0; y < h; y++) {
    const row = y * w * 4
    for (let c = 0; c < 4; c++) {
      const first = src[row + c]
      const last = src[row + (w - 1) * 4 + c]
      let acc = first * (r + 1)
      for (let i = 1; i <= r; i++) acc += src[row + Math.min(i, w - 1) * 4 + c]
      for (let x = 0; x < w; x++) {
        dst[row + x * 4 + c] = acc * inv
        const addX = x + r + 1
        const subX = x - r
        const add = addX < w ? src[row + addX * 4 + c] : last
        const sub = subX > 0 ? src[row + subX * 4 + c] : first
        acc += add - sub
      }
    }
  }
}

/** 수직 박스 블러 */
export function boxBlurV(src: Float32Array, dst: Float32Array, w: number, h: number, r: number) {
  const win = 2 * r + 1
  const inv = 1 / win
  const stride = w * 4
  for (let x = 0; x < w; x++) {
    for (let c = 0; c < 4; c++) {
      const col = x * 4 + c
      const first = src[col]
      const last = src[(h - 1) * stride + col]
      let acc = first * (r + 1)
      for (let i = 1; i <= r; i++) acc += src[Math.min(i, h - 1) * stride + col]
      for (let y = 0; y < h; y++) {
        dst[y * stride + col] = acc * inv
        const addY = y + r + 1
        const subY = y - r
        const add = addY < h ? src[addY * stride + col] : last
        const sub = subY > 0 ? src[subY * stride + col] : first
        acc += add - sub
      }
    }
  }
}

/**
 * 표준편차 sigma의 가우시안을 박스 n번으로 근사할 때의 반경들 (Kovesi의 방법).
 */
export function boxRadiiForGauss(sigma: number, n = 3): number[] {
  const wIdeal = Math.sqrt((12 * sigma * sigma) / n + 1)
  let wl = Math.floor(wIdeal)
  if (wl % 2 === 0) wl--
  const wu = wl + 2
  const mIdeal = (12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4)
  const m = Math.round(mIdeal)
  const radii: number[] = []
  for (let i = 0; i < n; i++) radii.push(((i < m ? wl : wu) - 1) / 2)
  return radii
}

/**
 * 지름 diameterPx의 원형 착란원을 가우시안으로 근사한 블러 (시각 근사).
 * 반지름 R인 균일 원판의 축 방향 표준편차는 R/2다.
 * buf는 결과로 덮어쓰고, tmp는 작업 버퍼.
 */
export function defocusBlur(
  buf: Float32Array,
  tmp: Float32Array,
  w: number,
  h: number,
  diameterPx: number,
): void {
  const sigma = diameterPx / 4
  if (sigma < 0.35) return
  for (const r of boxRadiiForGauss(sigma, 3)) {
    if (r < 1) continue
    boxBlurH(buf, tmp, w, h, r)
    boxBlurV(tmp, buf, w, h, r)
  }
}

/**
 * 수평 모션 블러: 노출 동안 lengthPx만큼 등속 이동한 상의 누적 (박스 커널).
 * 이동 거리가 이미지 폭을 넘으면 피사체는 거의 사라진다(장노출의 실제 현상).
 */
export function motionBlurH(
  buf: Float32Array,
  tmp: Float32Array,
  w: number,
  h: number,
  lengthPx: number,
): void {
  if (lengthPx < 1) return
  const len = Math.min(Math.round(lengthPx), w * 4)
  const win = len
  const inv = 1 / win
  const left = Math.floor((win - 1) / 2)
  for (let y = 0; y < h; y++) {
    const row = y * w * 4
    for (let c = 0; c < 4; c++) {
      // 창 [x-left, x-left+win-1], 이미지 밖은 투명(0): 움직이는 피사체 레이어는 화면 밖에서 오므로
      let acc = 0
      for (let i = -left; i < win - left; i++) {
        if (i >= 0 && i < w) acc += buf[row + i * 4 + c]
      }
      for (let x = 0; x < w; x++) {
        tmp[row + x * 4 + c] = acc * inv
        const addX = x - left + win
        const subX = x - left
        if (addX >= 0 && addX < w) acc += buf[row + addX * 4 + c]
        if (subX >= 0 && subX < w) acc -= buf[row + subX * 4 + c]
      }
    }
  }
  buf.set(tmp)
}
