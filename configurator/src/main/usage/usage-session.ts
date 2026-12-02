import { BOARD_PROFILES, type DeviceConfiguration, type DeviceSession } from '../../shared/device'
import type { UsageReporter } from './usage-reporter'
import { dashboardOrigin, type StarterDashboard } from './usage-dashboard'
import { dashboardSetup, modulesSetup, protocolSetup } from './usage-setup'

export type LoadStarters = () => Promise<StarterDashboard[]>

function panelOf(session: DeviceSession): string | undefined {
  const panel = session.displayPanel
  if (panel === undefined || panel === 'unsupported') return undefined
  return panel === 'check' ? panel : BOARD_PROFILES[session.info.boardId].displayPanels?.[panel]
}

export class SessionUsage {
  private configuration: DeviceConfiguration | undefined
  private starters: LoadStarters | undefined

  constructor(private readonly reporter: UsageReporter) {}

  useStarters(load: LoadStarters): void {
    this.starters = load
  }

  observe(session: DeviceSession): void {
    const panel = panelOf(session)
    if (panel) void this.reporter.report('panel', session.info.boardId, panel)
    if (!this.reporter.active || !this.starters || this.configuration === session.configuration) return
    this.configuration = session.configuration
    void this.reportConfiguration(session, this.starters).catch(() => undefined)
  }

  private async reportConfiguration(session: DeviceSession, load: LoadStarters): Promise<void> {
    const { info, configuration, newerDocuments } = session
    const board = info.boardId
    const valid = (id: keyof typeof info.documents): boolean =>
      info.documents[id].outcome === 'valid' && !newerDocuments.includes(id)
    const setup: string[] = []
    if (info.display && info.documents.dashboard.outcome === 'absent') {
      await this.reporter.report('dashboard', board, 'none')
    }
    if (info.display && valid('dashboard')) {
      await this.reporter.report('dashboard', board, dashboardOrigin(configuration, await load()))
      setup.push(...dashboardSetup(configuration))
    }
    if (valid('modules')) setup.push(...modulesSetup(configuration))
    if (valid('protocol')) setup.push(...protocolSetup(configuration))
    for (const detail of setup) await this.reporter.report('setup', board, detail)
  }
}
