import { useMemo } from 'react'
import { X } from 'lucide-react'

import { ModalDialog } from '@/components/ui/modal-dialog'
import type { LedSpriteConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { SCHEMES, type SchemeId } from '../color-schemes'
import { FLAG_PICTURES, SIGN_PICTURES, type IconPicture } from '../icon-pictures'
import { BASIC_PANEL, type LayerParts, type PanelSize } from '../library-types'
import type { LampSize } from '../play/lamp-player'
import type { LampStory } from '../play/lamp-story'
import { LampStageProvider } from '../play/LampStageProvider'
import { LampView } from '../play/LampView'

const STILL: LampStory = { at: () => ({ values: {}, idle: false }) }
const SHOWN: LampSize = { ...BASIC_PANEL, strip: false }

function IconTile({
  icon,
  scheme,
  onChoose
}: {
  icon: IconPicture
  scheme: SchemeId
  onChoose: () => void
}): React.JSX.Element {
  const parts = useMemo((): LayerParts => {
    const drawn = icon.draw(SCHEMES[scheme], BASIC_PANEL)
    return { effects: [{ type: 'sprite', sprite: drawn.id }], sprites: [drawn] }
  }, [icon, scheme])
  return (
    <button
      type="button"
      className="flex flex-col gap-1 rounded-md border p-1 text-[10px] hover:bg-white/5"
      onClick={onChoose}
    >
      <LampView parts={parts} size={SHOWN} story={STILL} />
      <span className="line-clamp-2 text-center leading-3">{icon.name}</span>
    </button>
  )
}

export function IconWindow({
  scheme,
  panel,
  warning,
  onChoose,
  onClose
}: {
  scheme: SchemeId
  panel: PanelSize
  warning?: string
  onChoose: (picture: LedSpriteConfiguration) => void
  onClose: () => void
}): React.JSX.Element {
  const groups = [
    { title: t('modules.library.icons.signs'), icons: SIGN_PICTURES },
    { title: t('modules.library.icons.flags'), icons: FLAG_PICTURES }
  ]
  return (
    <ModalDialog
      label={t('modules.library.icons.title')}
      className="flex max-h-[92vh] w-[40rem] max-w-[95vw] flex-col overflow-hidden"
      onClose={onClose}
    >
      <LampStageProvider>
        <header className="flex flex-none items-center gap-3 px-3 pt-3">
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
            {t('modules.library.icons.title')}
          </h2>
          <button
            type="button"
            aria-label={t('common.close')}
            title={t('common.close')}
            className="flex size-8 flex-none items-center justify-center rounded-md text-muted-foreground hover:bg-white/5"
            onClick={onClose}
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </header>
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto p-3">
          <p role="status" className={warning ? 'text-amber-300' : 'text-muted-foreground'}>
            {warning ?? t('modules.library.icons.hint')}
          </p>
          {groups.map(({ title, icons }) => (
            <section key={title} className="flex flex-col gap-1.5">
              <h3 className="text-xs font-medium">{title}</h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-1">
                {icons.map((icon) => (
                  <IconTile
                    key={icon.id}
                    icon={icon}
                    scheme={scheme}
                    onChoose={() => onChoose(icon.draw(SCHEMES[scheme], panel))}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </LampStageProvider>
    </ModalDialog>
  )
}
