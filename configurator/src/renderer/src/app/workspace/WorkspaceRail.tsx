import {
  Cable,
  Cpu,
  Files,
  Gamepad2,
  Info,
  LayoutDashboard,
  type LucideIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Puzzle
} from 'lucide-react'
import { useEffect } from 'react'

import { cn } from '@/lib/utils'
import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { canonicalJson } from '@shared/configuration-access'
import type { DeviceConfiguration } from '@shared/device'
import type { ConfigurationDocumentId } from '@shared/configuration-schema'
import { useDraftState } from '@/features/device/draft/draft-state'
import { ReportProblemButton } from './ReportProblemButton'
import { useWorkspaceStore, WORKSPACE_TABS, type WorkspaceTab } from './workspace-store'
import { t } from '@shared/ui-text'

const COLLAPSED_WIDTH = '3.5rem'
const EXPANDED_WIDTH = '11.25rem'

interface RailEntry {
  label: string
  icon: LucideIcon
  hint: string
}

const ENTRIES: Record<WorkspaceTab, RailEntry> = {
  dashboard: {
    label: t('documents.label.dashboard'),
    icon: LayoutDashboard,
    hint: t('misc.workspaceRail.drawTheDashboardAndThe')
  },
  modules: { label: t('documents.label.modules'), icon: Puzzle, hint: t('misc.workspaceRail.ledsAndMatricesWiredTo') },
  controls: { label: t('controls.controlsPage.controls'), icon: Gamepad2, hint: t('misc.workspaceRail.whatYourWheelAndButtons') },
  protocol: { label: t('documents.label.protocol'), icon: Cable, hint: t('misc.workspaceRail.telemetryLinkAndSimhub') },
  configs: { label: t('dashboard.configsPage.configs'), icon: Files, hint: t('dashboard.configsPage.yourSetupFiles') },
  firmware: { label: t('device.infoPage.firmware'), icon: Cpu, hint: t('misc.workspaceRail.installAFirmwareImageOver') },
  info: { label: t('device.infoPage.info'), icon: Info, hint: t('misc.workspaceRail.whatTheConnectedBoardIs') }
}

const OWNED_DOCUMENT: Partial<Record<WorkspaceTab, ConfigurationDocumentId>> = {
  dashboard: 'dashboard',
  modules: 'modules',
  protocol: 'protocol'
}

function controlsOf(configuration: DeviceConfiguration | undefined): string {
  return canonicalJson([configuration?.inputs ?? null, configuration?.dashboard?.controls ?? null])
}

export function WorkspaceRail(): React.JSX.Element {
  const tab = useWorkspaceStore((state) => state.tab)
  const setTab = useWorkspaceStore((state) => state.setTab)
  const expanded = useWorkspaceStore((state) => state.railExpanded)
  const toggleRail = useWorkspaceStore((state) => state.toggleRail)
  const session = useConnectionStore((state) => state.session)
  const draft = useDraftStore((state) => state.draft)
  const board = useDraftStore((state) => state.activeConfiguration)
  const { dirty, dirtyDocuments } = useDraftState()
  const controlsDiffer = controlsOf(draft) !== controlsOf(session ? board : undefined)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return
      const target = WORKSPACE_TABS[Number(event.key) - 1]
      if (!target || document.querySelector('[aria-modal="true"]')) return
      event.preventDefault()
      setTab(target)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setTab])

  const firmwarePending = Boolean(session?.firmware?.rebootRequired || session?.firmware?.pendingVerify)
  const dotFor = (candidate: WorkspaceTab): string | undefined => {
    if (candidate === 'firmware' && firmwarePending) return 'bg-amber-400'
    if (candidate === 'configs' && dirty) return 'bg-sky-400'
    if (candidate === 'controls' && controlsDiffer) return 'bg-sky-400'
    const owned = OWNED_DOCUMENT[candidate]
    if (owned && dirtyDocuments.includes(owned)) return 'bg-sky-400'
    return undefined
  }

  const ToggleIcon = expanded ? PanelLeftClose : PanelLeftOpen
  return (
    <nav
      aria-label={t('app.workspaceRail.workspace')}
      className="flex min-h-0 flex-none flex-col gap-1 border-r p-2 transition-[width] duration-150"
      style={{ width: expanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH }}
    >
      <button
        type="button"
        aria-label={expanded ? t('app.workspaceRail.collapseTheWorkspaceRail') : t('app.workspaceRail.expandTheWorkspaceRail')}
        title={expanded ? t('app.workspaceRail.collapse') : t('app.workspaceRail.expand')}
        className="flex h-9 flex-none items-center gap-2.5 rounded-md px-2.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        onClick={toggleRail}
      >
        <ToggleIcon aria-hidden="true" className="size-4 flex-none" />
        {expanded ? <span className="truncate text-xs">{t('app.workspaceRail.collapse')}</span> : null}
      </button>

      <div className="mt-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
        {WORKSPACE_TABS.map((candidate) => {
          const entry = ENTRIES[candidate]
          const active = candidate === tab
          const dot = dotFor(candidate)
          return (
            <button
              key={candidate}
              type="button"
              aria-current={active ? 'page' : undefined}
              title={expanded ? entry.hint : t('app.workspaceRail.labelHint', { label: entry.label, hint: entry.hint })}
              className={cn(
                'relative flex h-10 flex-none items-center gap-2.5 rounded-md px-2.5 text-left text-xs font-medium transition-colors',
                active
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              )}
              onClick={() => setTab(candidate)}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'absolute inset-y-2 left-0 w-0.5 rounded-full transition-colors',
                  active ? 'bg-primary' : 'bg-transparent'
                )}
              />
              <span className="relative flex-none">
                <entry.icon aria-hidden="true" className="size-4" />
                {dot ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute -top-0.5 -right-1 size-1.5 rounded-full ring-2 ring-background',
                      dot
                    )}
                  />
                ) : null}
              </span>
              {expanded ? <span className="truncate">{entry.label}</span> : null}
              <span className="sr-only">{expanded ? '' : entry.label}</span>
            </button>
          )
        })}
      </div>
      <ReportProblemButton expanded={expanded} />
    </nav>
  )
}
