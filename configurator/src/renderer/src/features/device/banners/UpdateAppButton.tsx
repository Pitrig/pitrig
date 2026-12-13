import { Button } from '@/components/ui/button'
import { installAppUpdate, useUpdateStore } from '@/features/updates/update-store'
import { t } from '@shared/ui-text'

export function UpdateAppButton(): React.JSX.Element {
  const downloaded = useUpdateStore((state) => state.status?.app.state === 'ready')
  return (
    <Button
      className="h-7 flex-none"
      variant="outline"
      onClick={() =>
        void (downloaded
          ? installAppUpdate()
          : window.pitrig.openUpdatePage({ page: 'release' }))
      }
    >
      {downloaded ? t('updates.banner.restartAndUpdate') : t('updates.banner.download')}
    </Button>
  )
}
