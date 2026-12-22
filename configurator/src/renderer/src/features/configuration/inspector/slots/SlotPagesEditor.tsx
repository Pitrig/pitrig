import { Pencil, Plus, Trash2 } from 'lucide-react'
import { pagesOf } from '@shared/configuration-access'
import {
  MAXIMUM_SLOT_PAGES,
  SLOT_TRIGGER_VALUES,
  type SlotPageConfiguration,
  type SlotWidgetConfiguration
} from '@shared/configuration-schema'
import { MAXIMUM_HOLD_MS } from '@shared/widget-conditions'
import { addSlotPage, deleteSlotPage, mutateSlotPage, useDashboardEditorStore } from '../../dashboard-editor'
import { visibleSlotPage } from '../../preview/canvas-geometry'
import { SlotChips } from '../../preview/toolbar/SlotChips'
import { authored } from '@/components/form/authored'
import { Group } from '@/components/form/Group'
import { t } from '@shared/ui-text'
import { GROUP_ICONS } from '../icons'
import { CheckboxField, NumberField, SelectField } from '@/components/form/fields'
import { DismissFields, DurationFromField } from './slot-controls'
import { chooseTrigger, clearTrigger } from './slot-page-edits'
import { LoopWhileFields, SlotPageRules, SlotSourceField } from './slot-page-rules'

interface PageFieldsProps {
  page: SlotPageConfiguration
  change: (mutation: (next: SlotPageConfiguration) => void) => void
}

function PageList({ slot, slotId, current }: {
  slot: SlotWidgetConfiguration
  slotId: string
  current: number
}): React.JSX.Element {
  const count = pagesOf(slot).length
  return (
    <div className="flex flex-wrap items-center gap-1">
      <SlotChips slot={slot} size="md" wrap />
      {count < MAXIMUM_SLOT_PAGES ? (
        <button
          type="button"
          aria-label={t('inspector.slotPagesEditor.addPage')}
          title={t('inspector.slotPagesEditor.addPage')}
          className="flex size-6 items-center justify-center rounded-md border text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={() => addSlotPage(slotId)}
        >
          <Plus aria-hidden className="size-3" />
        </button>
      ) : null}
      {count > 1 ? (
        <button
          type="button"
          aria-label={t('inspector.slotPagesEditor.deletePageNumber', { number: current + 1 })}
          title={t('inspector.slotPagesEditor.deletePageNumber', { number: current + 1 })}
          className="flex size-6 items-center justify-center rounded-md border text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={() => deleteSlotPage(slotId, current)}
        >
          <Trash2 aria-hidden className="size-3" />
        </button>
      ) : null}
    </div>
  )
}

function LoopFields({ page, change }: PageFieldsProps): React.JSX.Element {
  return (
    <>
      <CheckboxField
        label={t('inspector.slotPagesEditor.inLoop')}
        hint={t('inspector.hints.slot.loop')}
        checked={page.in_loop !== false}
        modified={authored(page.in_loop, true)}
        onReset={() => change((next) => { delete next.in_loop })}
        onChange={(checked) =>
          change((next) => {
            if (checked) {
              delete next.in_loop
              return
            }
            next.in_loop = false
            if (next.loop_while) {
              delete next.loop_while
              delete next.source
              delete next.conditions
            }
          })
        }
      />
      {(page.trigger ?? 'none') === 'none' && page.in_loop !== false ? (
        <LoopWhileFields page={page} change={change} />
      ) : null}
    </>
  )
}

function DurationField({ page, change }: PageFieldsProps): React.JSX.Element {
  return (
    <NumberField
      label={t('inspector.slotPagesEditor.duration')}
      hint={t('inspector.hints.slot.duration')}
      suffix="ms"
      value={page.duration_ms ?? 0}
      min={0}
      max={MAXIMUM_HOLD_MS}
      modified={authored(page.duration_ms, 0)}
      onReset={() =>
        change((next) => {
          delete next.duration_ms
          delete next.duration_from
        })
      }
      onChange={(duration_ms) =>
        change((next) => {
          if (duration_ms > 0) {
            next.duration_ms = Math.min(MAXIMUM_HOLD_MS, duration_ms)
            return
          }
          delete next.duration_ms
          delete next.duration_from
        })
      }
    />
  )
}

function ChangeStepField({ page, change }: PageFieldsProps): React.JSX.Element {
  return (
    <NumberField
      label={t('inspector.slotPagesEditor.changeStep')}
      hint={t('inspector.hints.slot.changeStep')}
      value={page.change_step ?? 0}
      min={0}
      step="any"
      modified={authored(page.change_step, 0)}
      onReset={() => change((next) => { delete next.change_step })}
      onChange={(change_step) =>
        change((next) => {
          if (!(change_step > 0)) delete next.change_step
          else next.change_step = change_step
        })
      }
    />
  )
}

function TriggerFields({ page, change }: PageFieldsProps): React.JSX.Element {
  const trigger = page.trigger ?? 'none'
  return (
    <>
      <SelectField
        label={t('inspector.slotPagesEditor.trigger')}
        hint={t('inspector.hints.slot.trigger')}
        value={trigger}
        options={SLOT_TRIGGER_VALUES}
        modified={authored(page.trigger, 'none')}
        onReset={() => change(clearTrigger)}
        onChange={(value) => change((next) => chooseTrigger(next, value))}
      />
      {trigger === 'none' ? null : (
        <>
          <SlotSourceField page={page} change={change} />
          <DurationField page={page} change={change} />
          {trigger === 'conditions' ? <DurationFromField page={page} change={change} /> : null}
          {trigger === 'value_changed' ? <ChangeStepField page={page} change={change} /> : null}
          {trigger === 'conditions' ? <SlotPageRules page={page} change={change} /> : null}
          <DismissFields page={page} change={change} />
        </>
      )}
    </>
  )
}

export function SlotPagesEditor({ slot }: { slot: SlotWidgetConfiguration }): React.JSX.Element {
  const slotId = slot.id ?? ''
  const pages = pagesOf(slot)
  const current = useDashboardEditorStore((state) => visibleSlotPage(slot, state.slotPage))
  const drillIn = useDashboardEditorStore((state) => state.drillIn)
  const setDrillIn = useDashboardEditorStore((state) => state.setDrillIn)
  const page = pages[current]
  const change: PageFieldsProps['change'] = (mutation) => mutateSlotPage(slotId, current, mutation)

  return (
    <Group
      id="Pages"
      title={t('inspector.slotPagesEditor.pages')}
      icon={GROUP_ICONS.pages}
      hint={t('inspector.hints.slot.pages')}
      summary={t('inspector.slotPagesEditor.lengthPageS', { length: pages.length })}
    >
      <PageList slot={slot} slotId={slotId} current={current} />
      <button
        type="button"
        className="flex h-7 w-full items-center justify-center gap-1 rounded-md border hover:bg-muted"
        onClick={() => setDrillIn(drillIn === slotId ? undefined : slotId)}
      >
        <Pencil aria-hidden className="size-3" />
        {drillIn === slotId ? t('inspector.slotPagesEditor.closeThisSlot') : t('inspector.slotPagesEditor.editPagesOnTheCanvas')}
      </button>
      {page ? (
        <>
          <LoopFields page={page} change={change} />
          <TriggerFields page={page} change={change} />
        </>
      ) : null}
    </Group>
  )
}
