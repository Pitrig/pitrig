import { X } from 'lucide-react'

import { useWorkspaceStore } from '@/app/workspace/workspace-store'
import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { leaveTextEntry } from '@/features/configuration/editor/keyboard'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { t } from '@shared/ui-text'
import { ProfileGrid } from './ProfileGrid'
import { ProfileTable } from './ProfileTable'

export function ProfilesWindow({ onClose }: { onClose: () => void }): React.JSX.Element {
  const settings = useDraftStore((state) => state.draft?.led_profiles)
  const groups = useDraftStore((state) => state.draft?.led_groups) ?? []
  const setTab = useWorkspaceStore((state) => state.setTab)
  const profiles = settings?.profiles ?? []
  const close = (): void => {
    leaveTextEntry()
    onClose()
  }
  return (
    <ModalDialog
      label={t('modules.profiles.title')}
      className="flex max-h-[92vh] w-[52rem] max-w-[95vw] flex-col overflow-hidden"
      onClose={close}
    >
      <header className="flex flex-none items-center gap-3 px-3 pt-3">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
          {t('modules.profiles.title')}
        </h2>
        <button
          type="button"
          aria-label={t('common.close')}
          title={t('common.close')}
          className="flex size-8 flex-none items-center justify-center rounded-md text-muted-foreground hover:bg-white/5"
          onClick={close}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-3">
        <p className="text-muted-foreground">{t('modules.profiles.intro')}</p>
        <section className="flex flex-col gap-2">
          <h3 className="font-medium">{t('modules.profiles.whatShows')}</h3>
          <ProfileGrid profiles={profiles} groups={groups} />
          <p className={groups.length > 0 ? 'text-muted-foreground' : 'text-amber-300'}>
            {groups.length > 0 ? t('modules.profiles.looseLayers') : t('modules.profiles.noGroups')}
          </p>
        </section>
        {settings && profiles.length > 0 ? (
          <section className="flex flex-col gap-2">
            <h3 className="font-medium">{t('modules.profiles.whenEach')}</h3>
            <p className="text-muted-foreground">{t('modules.profiles.pluginTells')}</p>
            <ProfileTable settings={settings} />
            <p className="pt-2 text-muted-foreground">
              {t('modules.profiles.buttonNote')}{' '}
              <button
                type="button"
                className="text-sky-300 underline underline-offset-2"
                onClick={() => {
                  close()
                  setTab('controls')
                }}
              >
                {t('modules.profiles.toControls')}
              </button>
            </p>
          </section>
        ) : null}
      </div>
      <footer className="flex flex-none justify-end border-t px-3 py-2">
        <Button onClick={close}>{t('modules.library.window.done')}</Button>
      </footer>
    </ModalDialog>
  )
}
