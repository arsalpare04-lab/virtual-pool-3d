export interface Vector3 { x: number; y: number; z: number }
export const clamp = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : 0;
