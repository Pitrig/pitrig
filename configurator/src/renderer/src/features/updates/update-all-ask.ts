import { create } from 'zustand'

export interface PortChoice {
  portId: string
  path: string
  displayName: string
  hint: string
  recognised: boolean
  likely: boolean
  connected: boolean
  rates: readonly number[]
}

export type PortAnswer = { kind: 'use'; portId: string } | { kind: 'refresh' } | { kind: 'skip' }
export type BoardAnswer = 'update' | 'other'

export type UpdateAllQuestion =
  | {
      kind: 'port'
      ports: readonly PortChoice[]
      suggested?: string
      problem?: string
      another: boolean
      answer: (answer: PortAnswer) => void
    }
  | {
      kind: 'board'
      board: string
      port: string
      running: string
      released: string
      answer: (answer: BoardAnswer) => void
    }

export const useUpdateAllAsk = create<{ question?: UpdateAllQuestion }>(() => ({}))

type PortQuestion = Omit<Extract<UpdateAllQuestion, { kind: 'port' }>, 'kind' | 'answer'>
type BoardQuestion = Omit<Extract<UpdateAllQuestion, { kind: 'board' }>, 'kind' | 'answer'>

export function askPort(question: PortQuestion): Promise<PortAnswer> {
  return new Promise((resolve) => {
    useUpdateAllAsk.setState({ question: { ...question, kind: 'port', answer: answering(resolve) } })
  })
}

export function askBoard(question: BoardQuestion): Promise<BoardAnswer> {
  return new Promise((resolve) => {
    useUpdateAllAsk.setState({ question: { ...question, kind: 'board', answer: answering(resolve) } })
  })
}

function answering<T>(resolve: (answer: T) => void): (answer: T) => void {
  return (answer) => {
    useUpdateAllAsk.setState({ question: undefined })
    resolve(answer)
  }
}
