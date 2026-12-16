import { createContext, useContext } from 'react'

import type { RgbColor } from '@shared/configuration-schema'

export interface FormEnvironment {
  beginEdit: () => void
  endEdit: () => void
  usePalette: () => readonly RgbColor[]
  useFold: (id: string) => boolean | undefined
  setFold: (id: string, open: boolean) => void
}

export const FormEnvironmentContext = createContext<FormEnvironment | undefined>(undefined)

export function useFormEnvironment(): FormEnvironment {
  const environment = useContext(FormEnvironmentContext)
  if (!environment) throw new Error('Form parts need a FormEnvironmentProvider above them')
  return environment
}
