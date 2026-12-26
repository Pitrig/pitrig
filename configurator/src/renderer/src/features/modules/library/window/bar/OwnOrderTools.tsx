import { NumberInput } from '@/components/form/number-input'
import { t } from '@shared/ui-text'
import {
  mergedStep,
  movedStep,
  splitStep,
  stepWith,
  withoutLamp,
  type LampSteps
} from '../../rev-bar/own-order'
import { Pills } from '../Pills'
import type { OwnOrder } from './use-own-order'

const TOOL =
  'rounded border px-1.5 py-0.5 text-[11px] hover:bg-white/5 disabled:pointer-events-none disabled:opacity-40'

function Tool({
  label,
  disabled,
  onClick
}: {
  label: string
  disabled?: boolean
  onClick: () => void
}): React.JSX.Element {
  return (
    <button type="button" className={TOOL} disabled={disabled} onClick={onClick}>
      {label}
    </button>
  )
}

function hintFor(steps: LampSteps, at: number): string {
  if (steps.length === 0) return t('modules.library.ownOrder.draw')
  return at < 0 ? t('modules.library.ownOrder.pick') : t('modules.library.ownOrder.change')
}

export function OwnOrderTools({
  own,
  steps
}: {
  own: OwnOrder
  steps: LampSteps
}): React.JSX.Element {
  const { brush, picked, edit } = own
  const at = picked === undefined ? -1 : stepWith(steps, picked)
  const alone = (steps[at] ?? []).length < 2
  return (
    <div className="flex flex-col gap-2 text-xs">
      <p className="text-[11px] leading-4 text-muted-foreground">{hintFor(steps, at)}</p>
      <Pills
        label={t('modules.library.ownOrder.stroke')}
        value={brush.oneStep ? 'one' : 'each'}
        pills={[
          { value: 'each', label: t('modules.library.ownOrder.eachLamp') },
          { value: 'one', label: t('modules.library.ownOrder.oneStep') }
        ]}
        onChange={(value) => own.setBrush({ ...brush, oneStep: value === 'one' })}
      />
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={brush.mirror}
          onChange={(event) => own.setBrush({ ...brush, mirror: event.target.checked })}
        />
        {t('modules.library.ownOrder.mirror')}
      </label>
      {picked !== undefined && at >= 0 ? (
        <div className="flex flex-wrap items-center gap-1">
          <span>{t('modules.library.ownOrder.step')}</span>
          <div className="w-14">
            <NumberInput
              title={t('modules.library.ownOrder.step')}
              value={at + 1}
              min={1}
              max={steps.length}
              step={1}
              commitOnEnter
              onChange={(value) => edit((now) => movedStep(now, at, value - 1))}
            />
          </div>
          <span className="pr-1 text-muted-foreground">
            {t('modules.library.ownOrder.ofSteps', { total: steps.length })}
          </span>
          <Tool
            label={t('modules.library.ownOrder.earlier')}
            disabled={at < 1}
            onClick={() => edit((now) => movedStep(now, at, at - 1))}
          />
          <Tool
            label={t('modules.library.ownOrder.later')}
            disabled={at === steps.length - 1}
            onClick={() => edit((now) => movedStep(now, at, at + 1))}
          />
          <Tool
            label={t('modules.library.ownOrder.merge')}
            disabled={at < 1}
            onClick={() => edit((now) => mergedStep(now, at))}
          />
          {alone ? null : (
            <Tool
              label={t('modules.library.ownOrder.split')}
              onClick={() => edit((now) => splitStep(now, picked))}
            />
          )}
          <Tool
            label={t('modules.library.ownOrder.remove')}
            onClick={() => {
              edit((now) => withoutLamp(now, picked))
              own.pick(undefined)
            }}
          />
        </div>
      ) : null}
      <div className="flex flex-wrap gap-1">
        <Tool label={t('modules.lamps.undo')} disabled={!own.canUndo} onClick={own.undo} />
        <Tool
          label={t('modules.library.ownOrder.reverse')}
          disabled={steps.length < 2}
          onClick={own.reverse}
        />
        <Tool
          label={t('modules.library.ownOrder.clear')}
          disabled={steps.length === 0}
          onClick={() => {
            edit(() => [])
            own.pick(undefined)
          }}
        />
      </div>
    </div>
  )
}
