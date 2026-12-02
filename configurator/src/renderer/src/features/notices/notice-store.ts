import { create } from 'zustand'

export type NoticeKind = 'progress' | 'success' | 'info' | 'error'

export interface NoticeAction {
  label: string
  run: () => void
  primary?: boolean
}

export interface Notice {
  source: string
  kind: NoticeKind
  title: string
  detail?: string
  percent?: number
  actions?: readonly NoticeAction[]
}

interface NoticeStore {
  notices: readonly Notice[]
}

export const useNoticeStore = create<NoticeStore>(() => ({ notices: [] }))

export function showNotice(notice: Notice): void {
  useNoticeStore.setState(({ notices }) => ({
    notices: [notice, ...notices.filter(({ source }) => source !== notice.source)]
  }))
}

export function clearNotice(source: string): void {
  useNoticeStore.setState(({ notices }) => ({
    notices: notices.filter((notice) => notice.source !== source)
  }))
}

export function dismissNotice(notice: Notice): void {
  useNoticeStore.setState(({ notices }) => ({
    notices: notices.filter((entry) => entry !== notice)
  }))
}
