import { useDraftStore } from './draft/draft-store'

export function withEditGroup<T>(work: () => T): T {
  const { beginEdit, endEdit } = useDraftStore.getState()
  beginEdit()
  try {
    return work()
  } finally {
    endEdit()
  }
}
