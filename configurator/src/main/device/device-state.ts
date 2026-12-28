import type { DeviceActivity, DeviceState } from '../../shared/device'

export class DeviceStateHolder {
  private state: DeviceState = { status: 'disconnected' }
  private activity: DeviceActivity | undefined
  private selected: string | undefined

  constructor(private readonly onChanged: (state: DeviceState) => void) {}

  get current(): DeviceState {
    return this.state
  }

  get board(): string | undefined {
    return this.selected
  }

  set(state: DeviceState): void {
    this.state = this.marked(state)
    this.onChanged(this.state)
  }

  setActivity(activity: DeviceActivity | undefined): void {
    if (this.activity === activity) return
    this.activity = activity
    this.set(this.state)
  }

  markBoard(board: string | undefined): void {
    this.selected = board
  }

  private marked(state: DeviceState): DeviceState {
    if (state.activity === this.activity && state.board === this.selected) return state
    const next = { ...state }
    delete next.activity
    delete next.board
    if (this.activity !== undefined) next.activity = this.activity
    if (this.selected !== undefined) next.board = this.selected
    return next
  }
}
