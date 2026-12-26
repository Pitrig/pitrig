import type { Scheme } from '../color-schemes'
import type { LampKind, SetFlag, SetLook } from '../flag-looks'
import type { LayerParts, PanelSize } from '../library-types'
import type { RevBar } from '../rev-bar/rev-bar'
import type { SceneId } from './scenes'

export interface SetContext {
  lamps: number
  panel: PanelSize
  bar: RevBar
  shared: boolean
  has: (part: string) => boolean
  flag: (flag: SetFlag) => boolean
  look: (flag: SetFlag) => SetLook
}

export interface SetPart {
  id: string
  name: string
  scenes: readonly SceneId[]
  build: (scheme: Scheme, context: SetContext) => LayerParts
  off?: boolean
  base?: boolean
  ownBar?: boolean
  flags?: readonly SetFlag[]
}

export interface LampSet {
  id: string
  kind: LampKind
  name: string
  note: string
  parts: readonly SetPart[]
  tour: readonly SceneId[]
  fewestLamps?: number
  wholePanel?: PanelSize
}

export interface SetChoice {
  parts: Readonly<Record<string, boolean>>
  flags: Readonly<Record<SetFlag, boolean>>
  look?: SetLook
  looks: Readonly<Partial<Record<SetFlag, SetLook>>>
}

export const FLAGS_PART = 'flags'
