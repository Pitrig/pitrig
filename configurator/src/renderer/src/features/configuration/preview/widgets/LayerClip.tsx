import type { PreviewLayer } from '../canvas-geometry'

export function LayerClip({
  layer,
  id,
  children
}: {
  layer: PreviewLayer
  id: string
  children: React.ReactNode
}): React.JSX.Element {
  const cuts = layer.clip ? [layer.clip, ...layer.outlines] : []
  const cutId = (index: number): string => `${id}-${index}`
  return (
    <>
      {cuts.map((cut, index) => (
        <clipPath
          key={index}
          id={cutId(index)}
          clipPath={index > 0 ? `url(#${cutId(index - 1)})` : undefined}
        >
          <rect {...cut} x={cut.x - layer.offsetX} y={cut.y - layer.offsetY} />
        </clipPath>
      ))}
      <g clipPath={cuts.length > 0 ? `url(#${cutId(cuts.length - 1)})` : undefined}>{children}</g>
    </>
  )
}
