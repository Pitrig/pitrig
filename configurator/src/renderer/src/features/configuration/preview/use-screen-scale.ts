import { type RefObject, useLayoutEffect, useState } from 'react'

export function useScreenScale(
  svgRef: RefObject<SVGSVGElement | null>,
  dependency: unknown
): number {
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const element = svgRef.current
    if (!element) return
    const read = (): void => {
      const matrix = element.getScreenCTM()
      if (matrix && matrix.a > 0) setScale(matrix.a)
    }
    read()
    const observer = new ResizeObserver(read)
    observer.observe(element)
    return () => observer.disconnect()
  }, [svgRef, dependency])
  return scale
}
