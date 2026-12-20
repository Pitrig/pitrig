import { useEffect, useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { useCopy } from '@/lib/use-copy'
import type { ProblemReportCapture, ProblemReportFailure } from '@shared/problem-report'
import type { UpdatePage } from '@shared/app-updates'
import { t } from '@shared/ui-text'
import { ReportFields } from './ReportFields'
import { ReportIncludes, SentPreview } from './ReportIncludes'
import { failureMessage, initialForm, reportRequest, type ReportForm } from './report-form'
import { runningGame } from './report-game'

const PREVIEW_DELAY_MS = 300

type Outcome = { sent: string } | { failure: ProblemReportFailure } | { copyFailed: true }

export function ProblemReportDialog({
  capture,
  onClose
}: {
  capture: ProblemReportCapture
  onClose: () => void
}): React.JSX.Element {
  const boardConnected = useConnectionStore(
    (state) => state.session !== undefined || state.connection !== undefined || state.error !== undefined
  )
  const draft = useDraftStore((state) => state.draft)
  const [form, setForm] = useState(() => initialForm(runningGame(), boardConnected))
  const [showSent, setShowSent] = useState(false)
  const [preview, setPreview] = useState<{ body: string; picture?: string }>()
  const [sending, setSending] = useState(false)
  const [outcome, setOutcome] = useState<Outcome>()
  const { copied, copy } = useCopy()

  const sent = outcome !== undefined && 'sent' in outcome
  const unavailable = {
    ...(boardConnected ? {} : { board: t('reportDialog.noBoard') }),
    ...(draft ? {} : { configuration: '' }),
    ...(capture.preview ? {} : { picture: '' })
  }
  const effective = useMemo<ReportForm>(
    () => ({
      ...form,
      include: {
        ...form.include,
        board: form.include.board && boardConnected,
        configuration: form.include.configuration && draft !== undefined,
        picture: form.include.picture && capture.preview !== undefined
      }
    }),
    [form, boardConnected, draft, capture.preview]
  )
  const request = useMemo(() => reportRequest(effective, draft), [effective, draft])
  const ready = form.description.trim().length > 0

  useEffect(() => {
    if (!showSent) return undefined
    const timer = window.setTimeout(() => {
      void window.pitrig.problemReport.prepare(request).then((prepared) => {
        if (prepared) setPreview({ body: prepared.body, picture: prepared.picturePreview })
      })
    }, PREVIEW_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [showSent, request])

  const change = (update: Partial<ReportForm>): void => {
    setForm((current) => ({ ...current, ...update }))
    if (outcome && !sent) setOutcome(undefined)
  }

  const send = async (): Promise<void> => {
    setSending(true)
    try {
      const result = await window.pitrig.problemReport.send(request)
      setOutcome(result.ok ? { sent: result.code } : { failure: result.failure })
    } catch {
      setOutcome({ failure: 'failed' })
    } finally {
      setSending(false)
    }
  }

  const copyReport = async (): Promise<void> => {
    try {
      const prepared = await window.pitrig.problemReport.prepare(request)
      if (!prepared) throw new Error('not prepared')
      await copy(prepared.text)
    } catch {
      setOutcome({ copyFailed: true })
    }
  }

  const openPage = (page: UpdatePage): void => void window.pitrig.openUpdatePage({ page })
  const locked = sending || sent

  return (
    <ModalDialog
      label={t('report.title')}
      className="max-h-[90vh] w-[40rem] space-y-3 overflow-y-auto p-4"
      dismissible={!sending}
      onClose={onClose}
    >
      <h2 className="text-sm font-semibold text-foreground">{t('report.title')}</h2>
      <p className="text-muted-foreground">{t('report.intro')}</p>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        <LinkButton onClick={() => openPage('discord')}>{t('report.discord')}</LinkButton>
        <LinkButton onClick={() => openPage('issues')}>{t('report.github')}</LinkButton>
        <LinkButton onClick={() => openPage('privacy')}>{t('report.privacy')}</LinkButton>
      </div>
      <ReportFields form={form} disabled={locked} onChange={change} />
      <ReportIncludes
        include={effective.include}
        unavailable={unavailable}
        disabled={locked}
        onChange={(include) => change({ include })}
      />
      <LinkButton onClick={() => setShowSent((shown) => !shown)}>
        {showSent ? t('report.hideSent') : t('report.showSent')}
      </LinkButton>
      {showSent ? <SentPreview body={preview?.body} picture={preview?.picture} /> : null}
      {!capture.sends ? <p className="text-amber-400">{t('report.notOfficial')}</p> : null}
      {outcome && 'sent' in outcome ? (
        <p className="text-emerald-400">{t('report.sent', { code: outcome.sent })}</p>
      ) : null}
      {outcome && 'failure' in outcome ? <p className="text-red-400">{failureMessage(outcome.failure)}</p> : null}
      {outcome && 'copyFailed' in outcome ? <p className="text-red-400">{t('report.copyFailed')}</p> : null}
      <div className="flex justify-end gap-2 pt-1">
        {sent ? (
          <Button onClick={onClose}>{t('report.close')}</Button>
        ) : (
          <>
            <Button variant="outline" disabled={sending} onClick={onClose}>
              {t('report.cancel')}
            </Button>
            {!capture.sends || outcome ? (
              <Button variant="outline" disabled={!ready || sending} onClick={() => void copyReport()}>
                {copied ? t('report.copied') : t('report.copy')}
              </Button>
            ) : null}
            {capture.sends ? (
              <Button disabled={!ready || sending} onClick={() => void send()}>
                {sending ? t('report.sending') : t('report.send')}
              </Button>
            ) : null}
          </>
        )}
      </div>
    </ModalDialog>
  )
}

function LinkButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <button type="button" className="text-sky-400 underline-offset-2 hover:underline" onClick={onClick}>
      {children}
    </button>
  )
}
