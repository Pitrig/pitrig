import type { ConfigurationDocumentId } from '../../shared/configuration-schema'
import type { DeviceConfiguration, DeviceSession } from '../../shared/device'
import { documentFamilyIds } from '../../shared/document-assets'
import type { ImageDeliveryPlan } from '../../shared/image-library'
import type { FontAssetService } from '../font-assets/font-asset-service'
import type { BuiltFontPackage } from '../font-assets/font-package'
import type { ImageLibraryService } from '../image-library/image-library-service'
import { plannedFamilies, plannedFontPackage, type FontSources } from './font-delivery'
import { plannedImages } from './image-delivery'
import { fitsBoardMemory, type BoardMemory } from './memory-check'
import type { SaveStep } from './save-results'

export interface AssetPlan {
  families: string[]
  dashboardFamilies: string[]
  images: ImageDeliveryPlan | undefined
}

export const NO_ASSETS: SaveStep<AssetPlan> = {
  ok: true,
  value: { families: [], dashboardFamilies: [], images: undefined }
}

export async function planAssets(input: {
  configuration: DeviceConfiguration
  session: DeviceSession
  changed: readonly ConfigurationDocumentId[]
  keepBoardAssets: boolean
  fonts: FontSources
  library: ImageLibraryService
  download: boolean
}): Promise<SaveStep<AssetPlan>> {
  const families = await plannedFamilies({
    configuration: input.configuration,
    session: input.session,
    changed: input.changed,
    keepBoardFonts: input.keepBoardAssets,
    sources: input.fonts,
    download: input.download
  })
  if (!families.ok) return families
  const images = await plannedImages({
    configuration: input.configuration,
    session: input.session,
    keepBoardImages: input.keepBoardAssets,
    library: input.library
  })
  if (!images.ok) return images
  return {
    ok: true,
    value: {
      families: families.value,
      dashboardFamilies: documentFamilyIds(input.configuration),
      images: images.value
    }
  }
}

export async function packageAssets(input: {
  plan: AssetPlan
  session: DeviceSession
  fontAssets: FontAssetService
  library: ImageLibraryService
  memory: () => Promise<BoardMemory | undefined>
  report: (message: string) => void
}): Promise<SaveStep<BuiltFontPackage | undefined>> {
  const fontPackage = await plannedFontPackage({
    families: input.plan.families,
    session: input.session,
    fontAssets: input.fontAssets,
    report: input.report
  })
  if (!fontPackage.ok) return fontPackage
  const memory = await fitsBoardMemory({
    session: input.session,
    memory: await input.memory(),
    fontPackage: fontPackage.value,
    dashboardFamilies: input.plan.dashboardFamilies,
    images: input.plan.images,
    library: input.library
  })
  if (!memory.ok) return memory
  return fontPackage
}
