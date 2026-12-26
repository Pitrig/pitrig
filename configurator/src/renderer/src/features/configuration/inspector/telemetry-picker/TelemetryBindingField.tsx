import { ChevronsUpDown } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { arrayOf } from '@shared/configuration-access'
import { MAXIMUM_OWN_FIELDS, type OwnField } from '@shared/configuration-schema'
import { ownFieldOf } from '@shared/own-fields'
import { OWN_FIELD_CATEGORY, fieldOfName } from '@shared/telemetry-fields'
import { telemetryCategory, telemetryTitle } from '@shared/telemetry-text'
import { usePopoverAnchor } from '@/components/ui/popover-anchor'
import { OwnFieldDialog } from '@/features/own-fields/OwnFieldDialog'
import { OwnFieldNote } from '@/features/own-fields/OwnFieldNote'
import { useOwnEntries, useOwnFields } from '@/features/own-fields/own-entries'
import { GameMarks } from '@/features/telemetry/GameMarks'
import { t } from '@shared/ui-text'
import { PropertyRow } from '@/components/form/PropertyRow'
import { TelemetryPickerDetails } from './TelemetryPickerDetails'
import { TelemetryPickerFilters } from './TelemetryPickerFilters'
import { TelemetryPickerList } from './TelemetryPickerList'
import { type CatalogFilter, groupCatalog, optionId, searchCatalog } from './telemetry-search'

const MINIMUM_WIDTH_PX = 480
const HEIGHT_PX = 560
const DETAILS_MINIMUM_HEIGHT_PX = 400
const FOOTER_BUTTON =
  'min-h-7 flex-none border-t px-2 py-1 text-left text-xs text-muted-foreground enabled:hover:bg-muted'
const NO_GROUPS: ReturnType<typeof groupCatalog> = []

export function TelemetryBindingField({
  value,
  onChange,
  onReset,
  label = t('inspector.telemetryBindingField.binding'),
  hint = t('inspector.hints.data.binding')
}: {
  value: string
  onChange: (value: string) => void
  onReset?: () => void
  label?: string
  hint?: string
}): React.JSX.Element {
  const buttonId = useId()
  const listId = useId()
  const searchRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<CatalogFilter>({})
  const [active, setActive] = useState<string>()
  const [width, setWidth] = useState(MINIMUM_WIDTH_PX)
  const [defining, setDefining] = useState<{ field?: OwnField }>()
  const own = useOwnEntries()
  const ownFields = useOwnFields()
  const ownField = ownFieldOf(ownFields, value)
  const isFull = arrayOf(ownFields).length >= MAXIMUM_OWN_FIELDS
  const known = fieldOfName(value)
  const isOwn = known?.category === OWN_FIELD_CATEGORY
  const selected = isOwn ? own.find(({ name }) => name === value) : known
  const shownValue = selected ? telemetryTitle(selected) : value || t('inspector.telemetryBindingField.choose')
  const wasOpen = useRef(false)
  const close = useCallback(() => setOpen(false), [])
  const { trigger, popover, anchor } = usePopoverAnchor(open, width, close, HEIGHT_PX)
  const groups = useMemo(
    () => (open ? groupCatalog(searchCatalog(query, filter, own), filter.category) : NO_GROUPS),
    [open, query, filter, own]
  )
  const matches = useMemo(() => groups.flatMap(({ entries }) => entries), [groups])
  const currentEntry = matches.find(({ name }) => name === active) ?? matches[0]
  const current = currentEntry?.name

  useEffect(() => {
    if (!open && wasOpen.current) trigger.current?.focus()
    wasOpen.current = open
  }, [open, trigger])

  const shown = open && anchor !== undefined
  useEffect(() => {
    if (!shown) return
    searchRef.current?.focus({ preventScroll: true })
    searchRef.current?.select()
  }, [shown])

  useEffect(() => {
    if (shown && current) document.getElementById(optionId(listId, current))?.scrollIntoView({ block: 'nearest' })
  }, [current, listId, shown])

  const openPicker = (): void => {
    setWidth(Math.max(MINIMUM_WIDTH_PX, trigger.current?.offsetWidth ?? 0))
    setQuery('')
    setFilter(({ game }) => ({ game }))
    setActive(value)
    setOpen(true)
  }

  const pick = (name: string): void => {
    close()
    if (name !== value) onChange(name)
  }

  const define = (field?: OwnField): void => {
    wasOpen.current = false
    close()
    setDefining({ field })
  }

  const defined = (): void => {
    setDefining(undefined)
    trigger.current?.focus()
  }

  const step = (delta: number): void => {
    const index = matches.findIndex(({ name }) => name === current)
    const next = matches[Math.min(Math.max(index + delta, 0), matches.length - 1)]
    if (next) setActive(next.name)
  }

  return (
    <PropertyRow label={label} controlId={buttonId} hint={hint} modified={value !== ''} onReset={onReset} block>
      <div className="space-y-1 text-muted-foreground">
        <button
          id={buttonId}
          ref={trigger}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          className="flex min-h-7 w-full items-center gap-1 rounded-md border bg-background px-2 py-1 text-left text-foreground"
          onClick={() => (open ? close() : openPicker())}
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs" title={shownValue}>{shownValue}</span>
            {selected ? <span className="block truncate text-[10px] text-muted-foreground">{selected.name}</span> : null}
          </span>
          <ChevronsUpDown aria-hidden className="size-3 flex-none text-muted-foreground" />
        </button>
        {shown
          ? createPortal(
              <div
                ref={popover}
                role="dialog"
                aria-label={label}
                className="fixed z-50 flex flex-col rounded-md border bg-popover shadow-md"
                style={{ left: anchor.left, top: anchor.top, bottom: anchor.bottom, width, height: Math.min(anchor.maxHeight, HEIGHT_PX) }}
              >
                <input
                  ref={searchRef}
                  type="search"
                  role="combobox"
                  aria-expanded
                  aria-controls={listId}
                  aria-activedescendant={current ? optionId(listId, current) : undefined}
                  aria-label={t('protocol.catalogSection.searchTelemetryFields')}
                  className="m-2 h-7 flex-none rounded-md border bg-background px-2 text-xs text-foreground"
                  placeholder={t('protocol.catalogSection.searchTelemetryFields')}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                      event.preventDefault()
                      step(event.key === 'ArrowDown' ? 1 : -1)
                    } else if (event.key === 'Enter' && current) {
                      event.preventDefault()
                      pick(current)
                    }
                  }}
                />
                <TelemetryPickerFilters filter={filter} hasOwn={own.length > 0} onChange={setFilter} />
                <TelemetryPickerList id={listId} groups={groups} value={value} active={current} onActive={setActive} onPick={pick} />
                {currentEntry && anchor.maxHeight >= DETAILS_MINIMUM_HEIGHT_PX ? <TelemetryPickerDetails entry={currentEntry} /> : null}
                <button type="button" className={FOOTER_BUTTON} disabled={isFull} onClick={() => define()}>
                  {isFull ? t('ownFields.tooMany', { count: MAXIMUM_OWN_FIELDS }) : `${t('ownFields.add')}…`}
                </button>
                {value !== '' ? (
                  <button type="button" className={FOOTER_BUTTON} onClick={() => pick('')}>
                    {t('inspector.telemetryBindingField.noValue')}
                  </button>
                ) : null}
              </div>,
              document.body
            )
          : null}
        {defining ? (
          <OwnFieldDialog field={defining.field} onClose={defined} onSaved={defining.field ? undefined : pick} />
        ) : null}
        {isOwn ? (
          <OwnFieldNote field={ownField} onEdit={() => define(ownField)} />
        ) : selected ? (
          <span className="block text-[11px] leading-4">
            {t('inspector.telemetryBindingField.fieldSummary', { category: telemetryCategory(selected), type: selected.type, unit: selected.unit, rate: selected.rate, wireId: selected.wireId })}
            {' '}
            <GameMarks entry={selected} />
          </span>
        ) : value ? (
          <span role="status" className="block text-[11px] leading-4 text-amber-400">{t('inspector.telemetryBindingField.unknownTelemetryBinding')}</span>
        ) : null}
      </div>
    </PropertyRow>
  )
}
