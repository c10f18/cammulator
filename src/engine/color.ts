/**
 * 색 계산: 광원 색온도 → 선형 sRGB, 화이트밸런스 게인, sRGB 전달 함수.
 *
 * 구분: 플랑크 궤적 좌표는 물리 기반 근사식(Kim et al. 2002)이고,
 * 스펙트럼 대신 RGB 3채널로 광원과 반사를 곱하는 것은 시각 근사다.
 */

export type Rgb = [number, number, number]

/** 플랑크 궤적의 CIE 1931 xy (1667K ~ 25000K, Kim et al. 3차 근사식) */
export function planckianXy(kelvin: number): [number, number] {
  const t = Math.min(25000, Math.max(1667, kelvin))
  const t2 = t * t
  const t3 = t2 * t
  const x =
    t <= 4000
      ? -0.2661239e9 / t3 - 0.234358e6 / t2 + 0.8776956e3 / t + 0.17991
      : -3.0258469e9 / t3 + 2.1070379e6 / t2 + 0.2226347e3 / t + 0.24039
  const x2 = x * x
  const x3 = x2 * x
  let y: number
  if (t <= 2222) y = -1.1063814 * x3 - 1.3481102 * x2 + 2.18555832 * x - 0.20219683
  else if (t <= 4000) y = -0.9549476 * x3 - 1.37418593 * x2 + 2.09137015 * x - 0.16748867
  else y = 3.081758 * x3 - 5.8733867 * x2 + 3.75112997 * x - 0.37001483
  return [x, y]
}

function xyToUv(x: number, y: number): [number, number] {
  const d = -2 * x + 12 * y + 3
  return [(4 * x) / d, (6 * y) / d]
}

function uvToXy(u: number, v: number): [number, number] {
  const d = 2 * u - 8 * v + 4
  return [(3 * u) / d, (2 * v) / d]
}

/** 색온도 + duv(CIE 1960 uv에서 궤적에 수직인 편차, + 녹색) → xy */
export function lightXy(kelvin: number, duv: number): [number, number] {
  const [x, y] = planckianXy(kelvin)
  if (duv === 0) return [x, y]
  const [u, v] = xyToUv(x, y)
  const [u1, v1] = xyToUv(...planckianXy(kelvin - 1))
  const [u2, v2] = xyToUv(...planckianXy(kelvin + 1))
  const du = u2 - u1
  const dv = v2 - v1
  const len = Math.hypot(du, dv)
  // 궤적의 법선 중 v가 커지는 쪽(녹색 방향)
  let nu = -dv / len
  let nv = du / len
  if (nv < 0) {
    nu = -nu
    nv = -nv
  }
  return uvToXy(u + nu * duv, v + nv * duv)
}

/** xy (Y=1) → 선형 sRGB (D65 기준 행렬) */
export function xyToLinearSrgb(x: number, y: number): Rgb {
  const X = x / y
  const Y = 1
  const Z = (1 - x - y) / y
  return [
    3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z,
    -0.969266 * X + 1.8760108 * Y + 0.041556 * Z,
    0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z,
  ]
}

export function luminance([r, g, b]: Rgb): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** 광원의 색을 휘도 1로 정규화한 선형 sRGB. 음수 채널은 작은 양수로 자른다. */
export function illuminantRgb(kelvin: number, duv: number): Rgb {
  const rgb = xyToLinearSrgb(...lightXy(kelvin, duv))
  const clamped: Rgb = [Math.max(rgb[0], 1e-3), Math.max(rgb[1], 1e-3), Math.max(rgb[2], 1e-3)]
  const y = luminance(clamped)
  return [clamped[0] / y, clamped[1] / y, clamped[2] / y]
}

/**
 * 화이트밸런스 게인. 카메라가 "광원이 kelvin·duv이다"라고 가정하고,
 * 그 광원 아래의 회색이 중립 회색이 되도록 채널마다 곱할 값 (von Kries 대각 보정).
 */
export function whiteBalanceGains(kelvin: number, duv: number): Rgb {
  const [r, g, b] = illuminantRgb(kelvin, duv)
  return [1 / r, 1 / g, 1 / b]
}

/** 선형 → sRGB 감마 (0~1) */
export function linearToSrgb(c: number): number {
  if (c <= 0.0031308) return 12.92 * c
  return 1.055 * c ** (1 / 2.4) - 0.055
}

/** sRGB 감마 → 선형 (0~1) */
export function srgbToLinear(c: number): number {
  if (c <= 0.04045) return c / 12.92
  return ((c + 0.055) / 1.055) ** 2.4
}

export const SRGB_ENCODE_LUT_SIZE = 4096

/** 선형 0~1 → 8bit sRGB 조회표 */
export function buildSrgbEncodeLut(): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(SRGB_ENCODE_LUT_SIZE + 1)
  for (let i = 0; i <= SRGB_ENCODE_LUT_SIZE; i++) {
    lut[i] = Math.round(linearToSrgb(i / SRGB_ENCODE_LUT_SIZE) * 255)
  }
  return lut
}

/** 8bit sRGB → 선형 조회표 */
export function buildSrgbDecodeLut(): Float32Array {
  const lut = new Float32Array(256)
  for (let i = 0; i < 256; i++) lut[i] = srgbToLinear(i / 255)
  return lut
}

/** "#rrggbb" → [r,g,b] 0~255 */
export function parseHexColor(hex: string): Rgb {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}
