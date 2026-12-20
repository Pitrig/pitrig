import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { screensOf, screenWidgetsOf } from '@shared/configuration-access'
import { MAXIMUM_SCREENS } from '@shared/configuration-schema'
import { BOARD_PROFILES, type DeviceConfiguration } from '@shared/device'
import { TEMPLATE_FORMAT, type DashboardTemplateSummary } from '@shared/templates'
import { useDashboardEditorStore } from '@/features/configuration/dashboard-editor'
import {
  PreviewImageOverrides,
  type PreviewImages
} from '@/features/configuration/preview/preview-assets'
import { useEditorPanelStore } from '@/features/configuration/editor/panel-store'
import { displaySize } from '@/features/configuration/board-labels'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { insertScreensFromDocument } from './insert-screen'
import { useInsertScreenStore } from './insert-screen-store'
import { ScreenView } from './ScreenGallery'
import { summariesOf } from './template-variants'
import { NO_TEMPLATES, useTemplatesStore } from './templates-store'
import { t } from '@shared/ui-text'

export function InsertScreenDialog(): React.JSX.Element | null {
  const open = useInsertScreenStore((state) => state.open)
  const preselected = useInsertScreenStore((state) => state.template)
  const close = useInsertScreenStore((state) => state.close)
  const dashboards = useTemplatesStore((state) => state.library ?? NO_TEMPLATES).dashboards
  const draft = useDraftStore((state) => state.draft)
  const fit = useEditorPanelStore((state) => state.transferFit)
  const setActiveScreen = useDashboardEditorStore((state) => state.setActiveScreen)
  const [chosen, setChosen] = useState<DashboardTemplateSummary>()
  const [document, setDocument] = useState<DeviceConfiguration>()
  const [images, setImages] = useState<PreviewImages>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const request = useRef(0)

  useEffect(() => {
    if (!open || !preselected) return
    void choose(preselected)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, preselected?.id])

  if (!open) return null

  const dismiss = (): void => {
    request.current += 1
    setBusy(false)
    setChosen(undefined)
    setDocument(undefined)
    setImages(undefined)
    setError(undefined)
    close()
  }

  async function choose(summary: DashboardTemplateSummary): Promise<void> {
    const ticket = (request.current += 1)
    setBusy(true)
    setError(undefined)
    try {
      const result = await window.pitrig.readTemplate({ id: summary.id, kind: 'dashboard' })
      if (ticket !== request.current) return
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      if (result.value.format !== TEMPLATE_FORMAT) {
        setError(t('templates.dashboardSection.thatEntryIsNotA'))
        return
      }
      setChosen(summary)
      setDocument(result.value.configuration)
      setImages(
        Object.fromEntries((result.value.previews ?? []).map((image) => [image.name, image]))
      )
    } finally {
      if (ticket === request.current) setBusy(false)
    }
  }

  const take = async (indices: readonly number[]): Promise<void> => {
    if (!document || !draft || !chosen) return
    const room = MAXIMUM_SCREENS - Math.max(screensOf(draft).length, 1)
    if (indices.length > room) {
      setError(
        room === 0
          ? t('templates.insertScreenDialog.thisDashboardAlreadyHoldsMaximum', { mAXIMUM_SCREENS: MAXIMUM_SCREENS })
          : t('templates.insertScreenDialog.onlyCountMoreScreensFit', { count: room, adding: indices.length })
      )
      return
    }
    const ticket = (request.current += 1)
    setBusy(true)
    try {
      const adopted = await window.pitrig.adoptTemplate({ id: chosen.id, kind: 'dashboard' })
      if (ticket !== request.current) return
      if (!adopted.ok) {
        setError(adopted.error.message)
        return
      }
      const result = insertScreensFromDocument(adopted.value.configuration, indices, {
        board: draft.board,
        fit
      })
      if (!result.ok) {
        setError(result.error)
        return
      }
      setActiveScreen(result.index)
      dismiss()
    } finally {
      if (ticket === request.current) setBusy(false)
    }
  }

  const screens = document ? screensOf(document) : []
  const display = chosen ? BOARD_PROFILES[chosen.board]?.display : undefined

  return (
    <ModalDialog
      label={t('templates.insertScreenDialog.addAScreen')}
      className="flex max-h-[34rem] w-[30rem] flex-col gap-3 p-4"
      onClose={dismiss}
    >
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-foreground">
            {chosen ? t('templates.insertScreenDialog.screensInName', { name: chosen.name }) : t('templates.insertScreenDialog.addAScreen')}
          </h2>
          <p className="text-muted-foreground">
            {chosen
              ? t('templates.insertScreenDialog.addedAtTheEndNothing')
              : t('templates.insertScreenDialog.pickTheDashboardToTake')}
          </p>
        </div>

        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {!chosen ? (
            <>
              {dashboards.flatMap(summariesOf).map((summary) => (
                <button
                  key={summary.id}
                  type="button"
                  disabled={busy}
                  className="flex w-full items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left hover:bg-muted disabled:opacity-50"
                  onClick={() => void choose(summary)}
                >
                  <span className="min-w-0 truncate">{summary.name}</span>
                  <span className="flex-none text-[11px] text-muted-foreground">
                    {`${t('configs.librarySection.screenCount', { count: summary.screenCount })} · ${displaySize(summary.board) ?? summary.board}`}
                  </span>
                </button>
              ))}
              {dashboards.length === 0 ? (
                <p className="text-muted-foreground">{t('templates.insertScreenDialog.theLibraryHoldsNoDashboards')}</p>
              ) : null}
            </>
          ) : (
            <>
              {screens.length > 1 ? (
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-dashed px-2 py-2 text-left hover:bg-muted"
                  disabled={busy}
                  onClick={() => void take(screens.map((_, index) => index))}
                >
                  <span>{t('templates.insertScreenDialog.allScreens')}</span>
                  <span className="flex-none text-[11px] text-muted-foreground">
                    {t('templates.insertScreenDialog.addsLength', { length: screens.length })}
                  </span>
                </button>
              ) : null}
              {display
                ? screens.map((screen, index) => (
                    <button
                      key={screen.id ?? index}
                      type="button"
                      className="flex w-full items-center gap-2.5 rounded-md border p-2 text-left hover:bg-muted"
                      disabled={busy}
                      onClick={() => void take([index])}
                    >
                      <span className="h-16 w-24 flex-none overflow-hidden rounded border bg-black/40 p-1">
                        <PreviewImageOverrides.Provider value={images}>
                          <ScreenView screen={screen} display={display} configuration={document} />
                        </PreviewImageOverrides.Provider>
                      </span>
                      <span className="min-w-0 flex-1">
                        {/* eslint-disable-next-line no-restricted-syntax */}
                        <span className="block truncate">{screen.id ?? `screen${index + 1}`}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {t('templates.insertScreenDialog.lengthWidgets', { length: screenWidgetsOf(screen).length })}
                        </span>
                      </span>
                    </button>
                  ))
                : null}
              {busy ? <p className="text-muted-foreground">{t('templates.dashboardThumbnail.reading')}</p> : null}
            </>
          )}
        </div>

        {error ? <p className="text-red-400">{error}</p> : null}

        <div className="flex justify-between gap-2">
          {chosen && !preselected ? (
            <Button variant="outline" onClick={() => setChosen(undefined)}>
              {t('templates.insertScreenDialog.back')}</Button>
          ) : (
            <span />
          )}
          <Button variant="outline" onClick={dismiss}>
            {t('common.cancel')}</Button>
        </div>
    </ModalDialog>
  )
}
