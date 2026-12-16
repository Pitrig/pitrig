import { useState } from 'react'
import type { FontSpec } from '@shared/configuration-schema'
import { MAXIMUM_FONT_SIZE_PX } from '@shared/font-assets'
import { authored } from '@/components/form/authored'
import { t } from '@shared/ui-text'
import { InfoHint } from '@/components/form/InfoHint'
import { PropertyRow } from '@/components/form/PropertyRow'
import { draftFontFamily, useDashboardEditorStore } from '../dashboard-editor'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { FontPicker } from '@/features/font-library/FontPicker'
import { previewFontFamily, useFontFaceStore } from '@/features/font-library/font-face-store'
import { isIconFace } from '@/features/font-library/icon-face'
import { findFontEntry, useFontLibraryStore } from '@/features/font-library/font-library-store'

import { NumberInput } from '@/components/form/fields'

function FontFamilyPicker({ family, onChange }: { family?: string; onChange: (family: string) => void }): React.JSX.Element {
  const [picking, setPicking] = useState(false)
  const entries = useFontLibraryStore((state) => state.entries)
  const loaded = useFontFaceStore((state) => state.loaded)
  const entry = findFontEntry(entries, family)
  const painted = family && loaded[family] && !isIconFace(family, entry?.category)
  return (
    <>
      <button
        type="button"
        onClick={() => setPicking(true)}
        className={`flex h-7 w-full min-w-0 items-center justify-between gap-2 rounded-md border bg-background px-2 text-left ${entry ? 'text-foreground' : 'text-amber-500'}`}
        title={entry ? entry.id : family}
      >
        <span
          className="min-w-0 flex-1 truncate"
          style={painted ? { fontFamily: previewFontFamily(family) } : undefined}
        >
          {entry ? entry.name : family ? t('inspector.fontFields.unresolvedFamily', { family: family }) : t('inspector.fontFields.chooseFont')}
        </span>
        <BrowseIcon />
      </button>
      {picking ? (
        <FontPicker
          value={family}
          onChoose={(chosen) => { onChange(chosen); setPicking(false) }}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  )
}

export function FontFamilyField({
  label = t('inspector.fontFields.font'),
  family,
  onChange,
  hint
}: {
  label?: string
  family?: string
  onChange: (family: string) => void
  hint?: string
}): React.JSX.Element {
  return (
    <PropertyRow label={label} hint={hint}>
      <FontFamilyPicker family={family} onChange={onChange} />
    </PropertyRow>
  )
}

function BrowseIcon(): React.JSX.Element {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className="size-3.5 shrink-0 text-muted-foreground"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      <circle cx="7" cy="7" r="4.25" />
      <path d="M10.2 10.2 13.5 13.5" />
    </svg>
  )
}

export function FontEditor({
  font,
  defaultSizePx,
  onChange,
  hint
}: {
  font?: FontSpec
  defaultSizePx: number
  onChange: (font: FontSpec) => void
  hint?: string
}): React.JSX.Element {
  const family = draftFontFamily(
    useDraftStore((state) => state.draft),
    useDashboardEditorStore((state) => state.defaultFontFamily)
  )
  return (
    <PropertyRow
      label={t('inspector.fontFields.font')}
      hint={hint}
      modified={authored(font?.family, family) || authored(font?.size_px, defaultSizePx)}
      onReset={() => onChange({ family, size_px: defaultSizePx })}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_3.5rem] gap-1">
        <FontFamilyPicker family={font?.family} onChange={(chosen) => onChange({ ...font, family: chosen, size_px: font?.size_px ?? defaultSizePx })} />
        <NumberInput
          title={t('inspector.fontFields.sizeInPixels')}
          value={font?.size_px ?? defaultSizePx}
          min={1}
          max={MAXIMUM_FONT_SIZE_PX}
          onChange={(size_px) => onChange({ ...font, family: font?.family ?? family, size_px })}
        />
      </div>
      <FallbackRow font={font} onChange={onChange} />
    </PropertyRow>
  )
}

function FallbackRow({ font, onChange }: { font?: FontSpec; onChange: (font: FontSpec) => void }): React.JSX.Element {
  const [adding, setAdding] = useState(false)
  if (!font?.fallback && !adding) {
    return (
      <span className="mt-1 flex items-center gap-1">
        <button
          type="button"
          className="text-[10px] text-muted-foreground hover:text-foreground"
          onClick={() => setAdding(true)}
        >
          {t('inspector.fontFields.fallbackFamily')}</button>
        <InfoHint text={t('inspector.hints.title.fallback')} label={t('inspector.fontFields.fallbackFamily')} />
      </span>
    )
  }
  return (
    <div className="mt-1 grid grid-cols-[minmax(0,1fr)_1.75rem] gap-1">
      <FontFamilyPicker family={font?.fallback} onChange={(fallback) => onChange({ ...font, fallback })} />
      <button
        type="button"
        aria-label={t('inspector.fontFields.removeTheFallbackFamily')}
        title={t('inspector.fontFields.drawMissingGlyphsAsNothing')}
        className="h-7 rounded-md border text-muted-foreground hover:text-foreground"
        onClick={() => {
          setAdding(false)
          const next = { ...font }
          delete next.fallback
          onChange(next)
        }}
      >
        ×
      </button>
    </div>
  )
}
