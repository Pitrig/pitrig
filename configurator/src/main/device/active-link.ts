import type { SerialPort } from 'serialport'

import { listenToActivePort } from './serial/active-port-listeners'
import type { SerialTrafficReporter } from './serial/serial-traffic-reporter'

export interface ReleasedLink {
  port: SerialPort
  traffic: SerialTrafficReporter
}

interface LinkEvents {
  onClose: () => void
  onError: (error: Error) => void
}

export class ActiveLink {
  private held: (ReleasedLink & { detach: () => void }) | undefined

  get port(): SerialPort | undefined {
    return this.held?.port
  }

  get traffic(): SerialTrafficReporter | undefined {
    return this.held?.traffic
  }

  attach({ port, traffic }: ReleasedLink, { onClose, onError }: LinkEvents): void {
    const detach = listenToActivePort(port, traffic, {
      onClose: () => {
        if (this.held?.port !== port) return
        this.release()
        traffic.flush()
        onClose()
      },
      onError: (error) => {
        if (this.held?.port === port) onError(error)
      }
    })
    this.held = { port, traffic, detach }
  }

  release(): ReleasedLink | undefined {
    const held = this.held
    if (!held) return undefined
    this.held = undefined
    held.detach()
    return { port: held.port, traffic: held.traffic }
  }
}
