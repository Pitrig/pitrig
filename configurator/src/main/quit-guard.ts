import { app, autoUpdater, dialog, powerMonitor, type BrowserWindow, type Event } from 'electron'

import type { DeviceActivity } from '../shared/device'
import { t } from '@shared/ui-text'

const ASKED_ACTIVITIES = ['install', 'update', 'save', 'upload'] as const
const STAY = 0
const STOP = 1
const SESSION_END_MS = 60_000

type AskedActivity = (typeof ASKED_ACTIVITIES)[number]

export class QuitGuard {
  private stopping = false
  private asking = false
  private sessionEndsAt = Number.NEGATIVE_INFINITY

  constructor(private readonly activity: () => DeviceActivity | undefined) {
    void app.whenReady().then(() => powerMonitor.on('shutdown', this.sessionEnds))
    autoUpdater.on('before-quit-for-update', () => {
      this.stopping = true
    })
  }

  watch(window: BrowserWindow): void {
    if (process.platform === 'darwin') return
    window.on('query-session-end', this.sessionEnds)
    window.on('session-end', this.sessionEnds)
    window.on('close', (event) => {
      this.holds(event, window, () => window.close())
    })
  }

  holds(event: Event, window: BrowserWindow | undefined, proceed: () => void): boolean {
    const activity = ASKED_ACTIVITIES.find((asked) => asked === this.activity())
    if (!activity || this.stopping || this.sessionEnding()) return false
    event.preventDefault()
    if (!this.asking) void this.ask(activity, window, proceed)
    return true
  }

  private readonly sessionEnds = (): void => {
    this.sessionEndsAt = Date.now()
  }

  private sessionEnding(): boolean {
    return Date.now() - this.sessionEndsAt < SESSION_END_MS
  }

  private async ask(
    activity: AskedActivity,
    window: BrowserWindow | undefined,
    proceed: () => void
  ): Promise<void> {
    const question = {
      type: 'warning' as const,
      message: t(`app.quitGuard.${activity}`),
      detail: t(`app.quitGuard.${activity}Stopped`),
      buttons: [t('app.quitGuard.stay'), t('app.quitGuard.stop')],
      defaultId: STAY,
      cancelId: STAY,
      noLink: true
    }
    this.asking = true
    try {
      const { response } = window
        ? await dialog.showMessageBox(window, question)
        : await dialog.showMessageBox(question)
      if (response !== STOP) return
      this.stopping = true
    } finally {
      this.asking = false
    }
    proceed()
  }
}
