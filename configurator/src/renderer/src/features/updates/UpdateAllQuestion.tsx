import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { t } from '@shared/ui-text'
import { useUpdateAllAsk, type UpdateAllQuestion as Question } from './update-all-ask'

const ARM_AFTER_MS = 700

export function UpdateAllQuestion(): React.JSX.Element | null {
  const question = useUpdateAllAsk((state) => state.question)
  if (!question) return null
  return question.kind === 'port' ? (
    <PortQuestion key={question.ports.map(({ portId }) => portId).join()} question={question} />
  ) : (
    <BoardQuestion question={question} />
  )
}

function PortQuestion({
  question
}: {
  question: Extract<Question, { kind: 'port' }>
}): React.JSX.Element {
  const [chosen, setChosen] = useState(question.suggested)
  return (
    <div className="space-y-2 pt-1">
      {question.problem === undefined ? null : (
        <p className="whitespace-pre-line text-red-300">{question.problem}</p>
      )}
      <p>{t(question.another ? 'updates.all.anotherPort' : 'updates.all.choosePort')}</p>
      <div role="radiogroup" aria-label={t('updates.all.choosePort')} className="max-h-48 space-y-1 overflow-y-auto">
        {question.ports.map((port) => (
          <label key={port.portId} className="flex cursor-pointer items-start gap-2">
            <input
              type="radio"
              name="update-all-port"
              className="mt-0.5 accent-sky-400"
              checked={chosen === port.portId}
              onChange={() => setChosen(port.portId)}
            />
            <span className="min-w-0">
              <span className="block break-all text-foreground">{port.displayName}</span>
              <span className="block text-xs">{port.hint}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          className="h-7"
          disabled={chosen === undefined}
          onClick={() => chosen !== undefined && question.answer({ kind: 'use', portId: chosen })}
        >
          {t('updates.all.usePort')}
        </Button>
        <Button className="h-7" variant="outline" onClick={() => question.answer({ kind: 'refresh' })}>
          {t('device.connection.refresh')}
        </Button>
        <Button className="h-7" variant="outline" onClick={() => question.answer({ kind: 'skip' })}>
          {t('updates.all.skipBoard')}
        </Button>
      </div>
    </div>
  )
}

function BoardQuestion({
  question
}: {
  question: Extract<Question, { kind: 'board' }>
}): React.JSX.Element {
  const { board, port, running, released } = question
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setArmed(true), ARM_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div className="space-y-2 pt-1">
      <p className="text-foreground">
        {t('updates.all.confirmBoard', { board, port, running, released })}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button className="h-7" disabled={!armed} onClick={() => question.answer('update')}>
          {t('updates.all.updateThisBoard')}
        </Button>
        <Button className="h-7" variant="outline" onClick={() => question.answer('other')}>
          {t('updates.all.otherPort')}
        </Button>
      </div>
    </div>
  )
}
