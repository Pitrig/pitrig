import { useEffect, useState } from 'react'

import { LampStage, LampStageContext } from './lamp-stage'

export function LampStageProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [stage] = useState(() => new LampStage())
  useEffect(() => stage.start(), [stage])
  return <LampStageContext.Provider value={stage}>{children}</LampStageContext.Provider>
}
