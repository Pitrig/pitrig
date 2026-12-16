import type { ReactNode } from 'react'

import { FormEnvironmentContext, type FormEnvironment } from '@/components/form/form-environment'
import { dashboardPalette } from '@/features/configuration/dashboard-editor'
import { useEditorPanelStore } from '@/features/configuration/editor/panel-store'
import { useDraftStore } from '@/features/device/draft/draft-store'

const ENVIRONMENT: FormEnvironment = {
  beginEdit: () => useDraftStore.getState().beginEdit(),
  endEdit: () => useDraftStore.getState().endEdit(),
  usePalette: () => dashboardPalette(useDraftStore((state) => state.draft)),
  useFold: (id) => useEditorPanelStore((state) => state.groups[id]),
  setFold: (id, open) => useEditorPanelStore.getState().setGroupOpen(id, open)
}

export function FormEnvironmentProvider({ children }: { children: ReactNode }): React.JSX.Element {
  return <FormEnvironmentContext value={ENVIRONMENT}>{children}</FormEnvironmentContext>
}
