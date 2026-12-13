import { CircleArrowUp } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useWorkspaceStore } from '@/app/workspace/workspace-store'

import { CONFIGURATION_SCHEMA_VERSION } from '@shared/configuration-schema'
import { UpdateAppButton } from './UpdateAppButton'
import { useHeldSession } from '../use-held-session'
import { t } from '@shared/ui-text'

export function SchemaBanner(): React.JSX.Element | null {
  const session = useHeldSession()
  const schema = session?.info.schemaVersion
  const newer = (session?.newerDocuments.length ?? 0) > 0
  if (schema === undefined || schema === CONFIGURATION_SCHEMA_VERSION || newer) return null
  const boardNewer = schema > CONFIGURATION_SCHEMA_VERSION

  return (
    <div
      role="status"
      className="flex items-start gap-3 border-b border-sky-500/40 bg-sky-500/10 px-5 py-2.5 text-xs text-sky-200"
    >
      <CircleArrowUp aria-hidden="true" className="mt-0.5 size-4 flex-none" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-sky-100">
          {boardNewer
            ? t('device.schemaBanner.boardNewerTitle')
            : t('device.schemaBanner.updateTheBoardFirmware')}
        </p>
        <p className="mt-0.5 text-sky-200/90">
          {boardNewer
            ? t('device.schemaBanner.boardNewerExplanation')
            : t('device.schemaBanner.explanation', { schema, expected: CONFIGURATION_SCHEMA_VERSION })}
        </p>
      </div>
      {boardNewer ? (
        <UpdateAppButton />
      ) : (
        <Button
          className="h-7 flex-none"
          variant="outline"
          onClick={() => useWorkspaceStore.getState().setTab('firmware')}
        >
          {t('updates.banner.openFirmware')}
        </Button>
      )}
    </div>
  )
}
