/** 背景图模式的染色浓度映射到 20%–40%，用户仍能通过原来的滑杆微调。 */
export function wallpaperGlassAlpha(cardAlpha: number): number {
  return 0.2 + (Math.max(0.3, Math.min(1, cardAlpha)) - 0.3) / 0.7 * 0.2
}
