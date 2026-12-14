import { useEffect, useState } from 'react'

import wordmark from '@/assets/pitrig-wordmark.svg'
import { ConfirmDialogHost } from '@/components/ui/confirm-dialog'
import { WorkspaceRail } from './workspace/WorkspaceRail'
import { useWorkspaceStore } from './workspace/workspace-store'
import { ConfigsPage } from '@/features/configuration/ConfigsPage'
import { DashboardWorkspace } from '@/features/configuration/DashboardWorkspace'
import { saveFileWithNotice } from '@/features/notices/file-save'
import { NoticeBar } from '@/features/notices/NoticeBar'
import { isTextEntry } from '@/features/configuration/editor/keyboard'
import { BoardSyncDialog } from '@/features/device/save/BoardSyncDialog'
import { useBoardSync, useBoardSyncStore } from '@/features/device/save/board-sync-store'
import { DeviceConnection } from '@/features/device/DeviceConnection'
import { useAppInfo } from '@/features/device/app-info'
import { useDraftState } from '@/features/device/draft/draft-state'
import { InfoPage } from '@/features/device/InfoPage'
import { reportLiveApply } from '@/features/device/save/live-apply-store'
import { NewerBoardBanner } from '@/features/device/banners/NewerBoardBanner'
import { SafeModeBanner } from '@/features/device/banners/SafeModeBanner'
import { SchemaBanner } from '@/features/device/banners/SchemaBanner'
import { FirmwareBehindGate, UnresolvedFontsGate } from '@/features/device/save/save-to-board-ui'
import { useSaveToBoardStore } from '@/features/device/save/save-to-board-store'
import { useDraftKeeper } from '@/features/device/draft/use-draft-keeper'
import { usePageRevision } from '@/features/device/use-held-session'
import { useLiveApply } from '@/features/device/save/use-live-apply'
import { useBoardPreview } from '@/features/modules/preview/use-board-preview'
import { useModulesStore } from '@/features/modules/modules-store'
import { useDeviceStore } from '@/features/device/device-store'
import { FirmwarePage } from '@/features/firmware-update/FirmwarePage'
import { useBoardUpdateStore } from '@/features/firmware-update/board-update-store'
import { UpdatesButton } from '@/features/updates/UpdatesButton'
import { UpdateAllDialog } from '@/features/updates/UpdateAllDialog'
import { subscribeToUpdateAll, useUpdateAllStore } from '@/features/updates/update-all-store'
import { subscribeToUpdates } from '@/features/updates/update-store'
import { subscribeToFontLibrary } from '@/features/font-library/font-library-store'
import { subscribeToImageLibrary } from '@/features/image-assets/image-library-store'
import { ModulesPage } from '@/features/modules/ModulesPage'
import { ControlsPage } from '@/features/controls/ControlsPage'
import { ProtocolPage } from '@/features/protocol/ProtocolPage'
import { subscribeToTelemetryBridge } from '@/features/telemetry/bridge-store'
import { startLiveTelemetry } from '@/features/telemetry/live-telemetry'
import { useTelemetryInterest } from '@/features/telemetry/telemetry-interest'
import { t } from '@shared/ui-text'

export function App(): React.JSX.Element {
  const [deviceStatusText, setDeviceStatusText] = useState<string>()
  const appInfo = useAppInfo()
  const tab = useWorkspaceStore((state) => state.tab)
  const pageRevision = usePageRevision()
  const saving = useSaveToBoardStore((state) => state.running)
  const updating = useBoardUpdateStore((state) => state.running)
  const updatingAll = useUpdateAllStore((state) => state.running)
  const syncQuestion = useBoardSyncStore((state) => state.question)
  const writingBoard = useDeviceStore(
    (state) => state.activity === 'save' || state.activity === 'update'
  )
  const newerBoard = useDeviceStore((state) => (state.session?.newerDocuments.length ?? 0) > 0)
  const { liveApplyAllowed, dirtyDocuments } = useDraftState()
  const layerPreview = useModulesStore((state) => state.preview)

  useEffect(() => subscribeToFontLibrary(), [])
  useEffect(() => subscribeToUpdates(), [])
  useEffect(() => subscribeToUpdateAll(), [])
  useEffect(() => subscribeToImageLibrary(), [])
  useEffect(() => subscribeToTelemetryBridge(), [])
  useEffect(() => startLiveTelemetry(), [])
  useTelemetryInterest()
  useDraftKeeper()
  useBoardSync(dirtyDocuments, updating || saving || writingBoard || newerBoard, updatingAll)

  const mirroring = liveApplyAllowed && !saving && !updating && !updatingAll && syncQuestion === undefined
  useLiveApply(mirroring && layerPreview.length === 0, reportLiveApply)
  useBoardPreview(mirroring)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 's') return
      if (isTextEntry(event.target)) return
      event.preventDefault()
      void saveFileWithNotice()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="grid h-screen overflow-hidden grid-rows-[3.5rem_auto_minmax(0,1fr)_2.5rem] bg-background text-foreground">
      <header className="flex items-center justify-between border-b px-5">
        <div className="flex items-center gap-4">
          <img alt={t('app.app.pitrig')} src={wordmark} className="h-6 w-auto flex-none" />
          <UpdatesButton />
        </div>
        <DeviceConnection onDetailedStatusChange={setDeviceStatusText} />
      </header>

      <div className="min-w-0">
        <SafeModeBanner />
        <SchemaBanner />
        <NewerBoardBanner />
      </div>

      <main className="flex min-h-0 overflow-hidden">
        <WorkspaceRail />
        <WorkspacePage key={`${tab}-${pageRevision}`} />
      </main>

      <UnresolvedFontsGate />
      <FirmwareBehindGate />
      <BoardSyncDialog />
      <UpdateAllDialog />
      <ConfirmDialogHost />

      <footer className="relative flex min-w-0 items-center justify-between gap-4 border-t px-5 text-xs text-muted-foreground">
        <NoticeBar fallback={deviceStatusText ?? t('app.app.applicationReady')} />
        <span className="flex-none">
          {appInfo ? t('app.app.nameVersion', { name: appInfo.name, version: appInfo.version }) : t('app.app.loadingApplicationInfo')}
        </span>
      </footer>
    </div>
  )
}

function WorkspacePage(): React.JSX.Element {
  const tab = useWorkspaceStore((state) => state.tab)
  switch (tab) {
    case 'dashboard':
      return <DashboardWorkspace />
    case 'info':
      return <InfoPage />
    case 'protocol':
      return <ProtocolPage />
    case 'configs':
      return <ConfigsPage />
    case 'modules':
      return <ModulesPage />
    case 'controls':
      return <ControlsPage />
    case 'firmware':
      return <FirmwarePage />
  }
}
