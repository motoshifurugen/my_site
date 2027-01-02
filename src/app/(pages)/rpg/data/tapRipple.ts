export const toRipplePosition = (
  clientX: number,
  clientY: number,
  rect: { left: number; top: number },
): { x: number; y: number } => ({
  x: clientX - rect.left,
  y: clientY - rect.top,
})

// キーボード（Enter・Space）で起きた click は detail が 0 になるため、波紋を出さない
export const shouldRippleOnClick = (detail: number): boolean => detail > 0
