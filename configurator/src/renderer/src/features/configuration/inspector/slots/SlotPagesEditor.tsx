import { Pencil, Plus, Trash2 } from 'lucide-react'
import { pagesOf } from '@shared/configuration-access'
import {
  MAXIMUM_SLOT_PAGES,
  SLOT_TRIGGER_VALUES,
  type SlotPageConfiguration,
  type SlotTrigger,
  type SlotWidgetConfiguration
} from '@shared/configuration-schema'
import { MAXIMUM_HOLD_MS } from '@shared/widget-conditions'
import { addSlotPage, deleteSlotPage, mutateSlotPage, useDashboardEditorStore } from '../../dashboard-editor'
import { visibleSlotPage } from '../../preview/canvas-geometry'
import { SlotChips } from '../../preview/toolbar/SlotChips'
import { TelemetryBindingField } from '../telemetry-picker/TelemetryBindingField'
import { authored } from '../authored'
import { Group } from '../Group'
import { t } from '@shared/ui-text'
import { GROUP_ICONS } from '../icons'
import { CheckboxField, NumberField, SelectField } from '../fields'
import { DismissFields, DurationFromField } from './slot-controls'
import { LoopWhileFields, SlotPageRules } from './slot-page-rules'

export function SlotPagesEditor({ slot }: { slot: SlotWidgetConfiguration }): React.JSX.Element {
  const slotId = slot.id ?? ''
  const pages = pagesOf(slot)
  const current = useDashboardEditorStore((state) => visibleSlotPage(slot, state.slotPage))
  const drillIn = useDashboardEditorStore((state) => state.drillIn)
  const setDrillIn = useDashboardEditorStore((state) => state.setDrillIn)
  const page = pages[current]
  const trigger = page?.trigger ?? 'none'
  const change = (mutation: (next: SlotPageConfiguration) => void): void =>
    mutateSlotPage(slotId, current, mutation)

  return (
    <Group
      id="Pages"
      title={t('inspector.slotPagesEditor.pages')}
      icon={GROUP_ICONS.pages}
      hint={t('inspector.hints.slot.pages')}
      summary={t('inspector.slotPagesEditor.lengthPageS', { length: pages.length })}
    >
      <div className="flex flex-wrap items-center gap-1">
        <SlotChips slot={slot} size="md" wrap />
        {pages.length < MAXIMUM_SLOT_PAGES ? (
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
        {pages.length > 1 ? (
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
          {trigger === 'none' && page.in_loop !== false ? <LoopWhileFields page={page} change={change} /> : null}
          <SelectField
            label={t('inspector.slotPagesEditor.trigger')}
            hint={t('inspector.hints.slot.trigger')}
            value={trigger}
            options={SLOT_TRIGGER_VALUES}
            modified={authored(page.trigger, 'none')}
            onReset={() =>
              change((next) => {
                delete next.trigger
                delete next.source
                delete next.conditions
                delete next.duration_ms
                delete next.duration_from
                delete next.change_step
              })
            }
            onChange={(value) =>
              change((next) => {
                const chosen = value as SlotTrigger
                if (chosen === 'none') {
                  delete next.trigger
                  delete next.source
                  delete next.conditions
                  delete next.duration_ms
                  delete next.duration_from
                  delete next.change_step
                  return
                }
                next.trigger = chosen
                delete next.loop_while
                if (chosen === 'value_changed') {
                  delete next.conditions
                  delete next.duration_from
                }
                if (chosen === 'conditions') delete next.change_step
                if (chosen === 'value_changed' && !next.duration_ms) next.duration_ms = 2000
                if (chosen === 'conditions' && !next.conditions?.length) {
                  next.conditions = [{ op: 'at_or_above', value: 1 }]
                }
              })
            }
          />
          {trigger === 'none' ? null : (
            <>
              <TelemetryBindingField
                label={t('inspector.conditionsEditor.watch')}
                value={page.source?.binding ?? ''}
                onReset={() => change((next) => { delete next.source })}
                onChange={(binding) =>
                  change((next) => {
                    if (!binding) delete next.source
                    else next.source = { ...next.source, binding }
                  })
                }
              />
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
              {trigger === 'conditions' ? <DurationFromField page={page} change={change} /> : null}
              {trigger === 'value_changed' ? (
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
              ) : null}
              {trigger === 'conditions' ? <SlotPageRules page={page} change={change} /> : null}
              <DismissFields page={page} change={change} />
            </>
          )}
        </>
      ) : null}
    </Group>
  )
}
