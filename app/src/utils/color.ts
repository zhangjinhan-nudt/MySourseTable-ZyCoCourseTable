export function hexToRgb(hex: string): number[] {
  const h = hex.replace('#', '')
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16)
  ]
}

export function rgbaStr(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r},${g},${b},${alpha})`
}

export function darken(hex: string, f: number): string {
  const [r, g, b] = hexToRgb(hex).map(v => Math.round(v * f))
  return `rgb(${r},${g},${b})`
}

/** 向白色方向混合：f=0 原色，f=1 纯白 */
export function lighten(hex: string, f: number): string {
  const [r, g, b] = hexToRgb(hex).map(v => Math.round(v + (255 - v) * f))
  return `rgb(${r},${g},${b})`
}
