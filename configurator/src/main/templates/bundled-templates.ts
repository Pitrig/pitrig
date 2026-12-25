import { BUNDLED_TEMPLATE_PREFIX, type TemplateCredit } from '../../shared/templates'
import type { UiStringKey, UiStringParameters } from '../../shared/ui-string-keys'
import enduranceClean from './bundled/endurance-clean.pitrigdash?asset'
import endurance from './bundled/endurance.pitrigdash?asset'
import endurance4 from './bundled/endurance-4.pitrigdash?asset'
import endurance4Clean from './bundled/endurance-4-clean.pitrigdash?asset'
import gfRallyMode from './bundled/gf-rally-mode.pitrigdash?asset'
import lilygoLap from './bundled/lilygo-lap.pitrigdash?asset'
import race from './bundled/race.pitrigdash?asset'
import rally from './bundled/rally.pitrigdash?asset'
import rally4 from './bundled/rally-4.pitrigdash?asset'
import retroCluster from './bundled/retro-cluster.json'
import roundDial480 from './bundled/round-dial-480.pitrigdash?asset'

interface BundledVariant {
  family: string
  label: Exclude<UiStringKey, keyof UiStringParameters>
}

interface BundledEntry {
  id: string
  credit?: TemplateCredit
  variant?: BundledVariant
}

export type BundledTemplateSource = BundledEntry & ({ source: unknown } | { file: string })

export const BUNDLED_TEMPLATE_SOURCES: readonly BundledTemplateSource[] = [
  { id: `${BUNDLED_TEMPLATE_PREFIX}lilygo-lap`, file: lilygoLap },
  { id: `${BUNDLED_TEMPLATE_PREFIX}round-dial-480`, file: roundDial480 },
  { id: `${BUNDLED_TEMPLATE_PREFIX}retro-cluster`, source: retroCluster },
  {
    id: `${BUNDLED_TEMPLATE_PREFIX}endurance`,
    file: endurance,
    variant: { family: 'endurance', label: 'templates.variants.full' }
  },
  {
    id: `${BUNDLED_TEMPLATE_PREFIX}endurance-clean`,
    file: enduranceClean,
    variant: { family: 'endurance', label: 'templates.variants.clean' }
  },
  { id: `${BUNDLED_TEMPLATE_PREFIX}race`, file: race },
  { id: `${BUNDLED_TEMPLATE_PREFIX}rally`, file: rally },
  {
    id: `${BUNDLED_TEMPLATE_PREFIX}endurance-4`,
    file: endurance4,
    variant: { family: 'endurance-4', label: 'templates.variants.full' }
  },
  {
    id: `${BUNDLED_TEMPLATE_PREFIX}endurance-4-clean`,
    file: endurance4Clean,
    variant: { family: 'endurance-4', label: 'templates.variants.clean' }
  },
  { id: `${BUNDLED_TEMPLATE_PREFIX}rally-4`, file: rally4 },
  {
    id: `${BUNDLED_TEMPLATE_PREFIX}gf-rally-mode`,
    file: gfRallyMode,
    credit: { name: 'GEAR FACTORY', url: 'https://www.youtube.com/@GEAR-FACTORY' }
  }
]
