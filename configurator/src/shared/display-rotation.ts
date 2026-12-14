export const DEVICE_DISPLAY_ROTATION_SET_CHANNEL = 'device:display-rotation:set' as const

export const DISPLAY_ROTATIONS = [0, 180] as const
export type DisplayRotation = (typeof DISPLAY_ROTATIONS)[number]

export type SessionDisplayRotation = DisplayRotation | 'unsupported'

export interface DeviceDisplayRotationRequest {
  rotation: DisplayRotation
}

export function isDisplayRotation(value: unknown): value is DisplayRotation {
  return DISPLAY_ROTATIONS.some((rotation) => rotation === value)
}
