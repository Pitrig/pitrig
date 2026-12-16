import { useState } from 'react'
import { SlidersHorizontal, X } from 'lucide-react'

import { arrayOf } from '@shared/configuration-access'
import { REPEAT_ACTIONS, WRAP_ACTIONS } from '@shared/control-actions'
import { t } from '@shared/ui-text'
import { cn } from '@/lib/utils'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { controlsOf } from '@/features/configuration/dashboard-editor'
import { HELD_BY, isHeldAction, keyOf, keyOfBinding } from './action-targets'
import type { ActionRow as Row } from './action-rows'
import { buttonAt, chipsOf, shortLabel, type Chip } from './assign-model'
import { arm, cancel, chooseBoardKey, giveFree, useAssignStore } from './assign-store'
import { detach, setRowOption } from './assignments'
import { boardKeysOf } from './board-keys'
import { ClashQuestion } from './ClashQuestion'
import { Lamp } from './input-parts'
import { buttonLit, inputLit, useInputTester } from './input-tester'

function Toggle({
  label,
  checked,
  locked = false,
  hint,
  onChange
}: {
  label: string
  checked: boolean
  locked?: boolean
  hint?: string
  onChange: (checked: boolean) => void
}): React.JSX.Element {
  return (
    <label className="flex items-center gap-1 text-muted-foreground" title={hint}>
      <input
        type="checkbox"
        className="size-3.5"
        checked={checked}
        disabled={locked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  )
}

function ChipView({
  row,
  chip,
  lit
}: {
  row: Row
  chip: Chip
  lit: boolean
}): React.JSX.Element {
  return (
    <span
      title={chip.title}
      className={cn(
        'flex max-w-48 items-center gap-1 rounded border px-1.5 py-0.5 text-[11px]',
        chip.input === undefined
          ? 'border-dashed border-amber-400/60 text-amber-300'
          : lit
            ? 'border-emerald-400/60 text-emerald-300'
            : 'text-muted-foreground'
      )}
    >
      <span className="truncate">{chip.label}</span>
      <button
        type="button"
        aria-label={t('controls.inputParts.removeInput', { input: chip.title })}
        className="flex-none hover:text-foreground"
        onClick={() => detach(row, chip)}
      >
        <X aria-hidden="true" className="size-3" />
      </button>
    </span>
  )
}

function hasOptions(action: Row['action']): boolean {
  return WRAP_ACTIONS.has(action) || REPEAT_ACTIONS.has(action) || HELD_BY[action] !== undefined
}

function Options({ row }: { row: Row }): React.JSX.Element | null {
  const draft = useDraftStore((state) => state.draft)
  const first = arrayOf(controlsOf(draft).bindings).find((binding) => keyOfBinding(binding) === row.key)
  if (!first) return null
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-6 text-[11px]">
      {WRAP_ACTIONS.has(row.action) ? (
        <Toggle
          label={t('controls.actionLine.wrap')}
          checked={first.wrap ?? true}
          onChange={(wrap) => setRowOption(row.key, { wrap })}
        />
      ) : null}
      {REPEAT_ACTIONS.has(row.action) ? (
        <Toggle
          label={t('controls.actionLine.repeatWhileHeld')}
          checked={first.repeat ?? false}
          onChange={(repeat) => setRowOption(row.key, { repeat })}
        />
      ) : null}
      {HELD_BY[row.action] ? (
        <HoldToggle row={row} held={first.action !== undefined && isHeldAction(first.action)} />
      ) : null}
    </div>
  )
}

function HoldToggle({ row, held }: { row: Row; held: boolean }): React.JSX.Element {
  const locked = row.heldOnly === true && held
  return (
    <Toggle
      label={t('controls.assign.holdOnly')}
      checked={held}
      locked={locked}
      {...(row.heldOnly ? { hint: t('controls.assign.holdOnlyOutOfLoop') } : {})}
      onChange={(next) => setRowOption(row.key, { held: next })}
    />
  )
}

export function ActionRow({
  row,
  listening,
  onFocus
}: {
  row: Row
  listening: boolean
  onFocus: (row: Row | undefined) => void
}): React.JSX.Element {
  const draft = useDraftStore((state) => state.draft)
  const tester = useInputTester()
  const armed = tester.capture?.key === row.key
  const clash = useAssignStore((state) =>
    state.guide === undefined && state.clash && keyOf(state.clash.target) === row.key
      ? state.clash
      : undefined
  )
  const free = useAssignStore((state) => state.free)
  const [options, setOptions] = useState(false)
  const chips = chipsOf(draft, row.key)
  const lit = chips.some((chip) => buttonLit(tester, chip.button - 1, buttonAt(draft, chip.button)))
  const keys = boardKeysOf(draft)
  const ready = listening || keys.length > 0
  const waiting = !ready ? t('controls.buttonList.startSimhubToAssign') : undefined
  const prompt =
    keys.length === 0
      ? t('controls.assign.pressOnWheel')
      : listening
        ? t('controls.boardKeys.pressOrChoose')
        : t('controls.boardKeys.choose')
  return (
    <div
      className={cn('space-y-1 rounded-md px-2 py-1.5', lit ? 'bg-emerald-400/5' : undefined)}
      onPointerEnter={() => onFocus(row)}
      onPointerLeave={() => onFocus(undefined)}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Lamp lit={lit} />
        <div className="min-w-0 flex-1 basis-40">
          <div className={cn('truncate text-sm', row.broken ? 'text-amber-300' : undefined)}>
            {row.title}
          </div>
          {row.hint ? <div className="truncate text-[11px] text-muted-foreground">{row.hint}</div> : null}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1">
          {chips.map((chip) => (
            <ChipView
              key={`${chip.button}:${chip.input ?? ''}`}
              row={row}
              chip={chip}
              lit={inputLit(tester, chip.input)}
            />
          ))}
          {armed ? (
            <>
              <button
                type="button"
                className="h-6 animate-pulse rounded-md border border-sky-400 bg-sky-400/10 px-2 text-[11px] text-sky-300"
                onClick={cancel}
              >
                {prompt}
              </button>
              {keys.map((key) => (
                <button
                  key={key}
                  type="button"
                  title={t('controls.boardKeys.onBoard', { number: key })}
                  className="h-6 rounded-md border border-sky-400/60 px-2 text-[11px] text-sky-300 hover:bg-sky-400/10"
                  onClick={() => chooseBoardKey(row, key)}
                >
                  {t('controls.boardKeys.key', { number: key })}
                </button>
              ))}
            </>
          ) : row.broken ? null : free !== undefined ? (
            <button
              type="button"
              className="h-6 rounded-md border border-sky-400/60 px-2 text-[11px] text-sky-300 hover:bg-sky-400/10"
              onClick={() => giveFree(row)}
            >
              {t('controls.assign.give', { button: shortLabel(free) })}
            </button>
          ) : chips.length === 0 ? (
            <button
              type="button"
              disabled={!ready}
              title={waiting}
              className="h-6 rounded-md border px-2 text-[11px] text-muted-foreground hover:bg-white/5 hover:text-foreground disabled:opacity-40"
              onClick={() => arm(row)}
            >
              {t('controls.inputParts.assign')}
            </button>
          ) : (
            <button
              type="button"
              disabled={!ready}
              title={waiting ?? t('controls.assign.addAnother', { action: row.title })}
              aria-label={t('controls.assign.addAnother', { action: row.title })}
              className="h-6 rounded-md border px-2 text-[11px] text-muted-foreground hover:bg-white/5 hover:text-foreground disabled:opacity-40"
              onClick={() => arm(row)}
            >
              +
            </button>
          )}
          {chips.length > 0 && hasOptions(row.action) ? (
            <button
              type="button"
              aria-label={t('controls.assign.options', { action: row.title })}
              title={t('controls.assign.options', { action: row.title })}
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground',
                options ? 'bg-white/10' : undefined
              )}
              onClick={() => setOptions(!options)}
            >
              <SlidersHorizontal aria-hidden="true" className="size-3.5" />
            </button>
          ) : null}
        </div>
      </div>
      {clash ? <ClashQuestion clash={clash} className="pl-6" /> : null}
      {options && chips.length > 0 && hasOptions(row.action) ? <Options row={row} /> : null}
    </div>
  )
}
