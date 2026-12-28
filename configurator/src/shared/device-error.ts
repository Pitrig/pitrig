export type DeviceErrorCode =
  | 'board_busy'
  | 'board_refused'
  | 'busy'
  | 'cancelled'
  | 'configuration_rejected'
  | 'damaged_reply'
  | 'invalid_request'
  | 'multiple_devices'
  | 'no_answer'
  | 'no_device'
  | 'no_port'
  | 'not_pitrig'
  | 'permission_denied'
  | 'port_busy'
  | 'port_missing'
  | 'serial_error'
  | 'unknown_board'

export interface DeviceBoardChoice {
  portId: string
  displayName: string
  baudRate: number
  boardId: string
}

export interface DeviceError {
  code: DeviceErrorCode
  message: string
  token?: string
  boards?: DeviceBoardChoice[]
  port?: string
}
