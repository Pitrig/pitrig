import type { UiStringKey } from '@shared/ui-string-keys'
import { t } from '@shared/ui-text'
import type { FlagLook } from './flag-looks'
import type { FlagId } from './flag-signs'
import type { Demo, PanelBuild, StripBuild } from './library-types'

export type ItemGroup =
  | 'gear'
  | 'revs'
  | 'pedals'
  | 'aids'
  | 'pit'
  | 'flags'
  | 'race'
  | 'tyres'
  | 'near'
  | 'idle'

export type NamedId<Branch extends string> = UiStringKey extends infer Key
  ? Key extends `${Branch}.${infer Id}.name`
    ? Id
    : never
  : never

export interface LibraryItem<Build> {
  id: string
  group: ItemGroup
  name: string
  note: string
  build: Build
  demo: Demo
  flag?: FlagId
  looks?: readonly FlagLook[]
  flows?: boolean
  anySize?: boolean
  changes?: boolean
}

export type PanelItem = LibraryItem<PanelBuild>
export type StripItem = LibraryItem<StripBuild>

type More = Pick<LibraryItem<unknown>, 'flows' | 'anySize' | 'flag' | 'looks' | 'changes'>

export function panelItem(
  id: NamedId<'modules.library.panel'>,
  group: ItemGroup,
  build: PanelBuild,
  demo: Demo,
  more: More = {}
): PanelItem {
  return {
    id,
    group,
    name: t(`modules.library.panel.${id}.name`),
    note: t(`modules.library.panel.${id}.note`),
    build,
    demo,
    ...more
  }
}

export function stripItem(
  id: NamedId<'modules.library.strip'>,
  group: ItemGroup,
  build: StripBuild,
  demo: Demo,
  more: More = {}
): StripItem {
  return {
    id,
    group,
    name: t(`modules.library.strip.${id}.name`),
    note: t(`modules.library.strip.${id}.note`),
    build,
    demo,
    ...more
  }
}
