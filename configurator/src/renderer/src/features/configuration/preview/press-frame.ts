export const MOVE_THRESHOLD_PX = 4

export interface FrameView {
  zoom: number
  panX: number
  panY: number
}

export interface PressFrame {
  pressX: number
  pressY: number
  a: number
  d: number
  e: number
  f: number
  view: FrameView
  startX: number
  startY: number
}

export interface TrackedPointer {
  frame: PressFrame
  x: number
  y: number
  travelled: number
}

function readMatrix(svg: SVGSVGElement | null): DOMMatrix | undefined {
  const matrix = svg?.getScreenCTM()
  return matrix && matrix.a !== 0 && matrix.d !== 0 ? matrix : undefined
}

function sameView(left: FrameView, right: FrameView): boolean {
  return left.zoom === right.zoom && left.panX === right.panX && left.panY === right.panY
}

export function openFrame(
  svg: SVGSVGElement | null,
  clientX: number,
  clientY: number,
  view: FrameView
): PressFrame | undefined {
  const matrix = readMatrix(svg)
  if (!matrix) return undefined
  return {
    pressX: clientX,
    pressY: clientY,
    a: matrix.a,
    d: matrix.d,
    e: matrix.e,
    f: matrix.f,
    view: { ...view },
    startX: (clientX - matrix.e) / matrix.a,
    startY: (clientY - matrix.f) / matrix.d
  }
}

export function trackPointer(
  frame: PressFrame,
  svg: SVGSVGElement | null,
  clientX: number,
  clientY: number,
  view: FrameView
): TrackedPointer {
  let current = frame
  if (!sameView(frame.view, view)) {
    const matrix = readMatrix(svg)
    if (matrix) {
      current = {
        ...frame,
        a: matrix.a,
        d: matrix.d,
        e: matrix.e,
        f: matrix.f,
        view: { ...view }
      }
    }
  }
  return {
    frame: current,
    x: (clientX - current.e) / current.a,
    y: (clientY - current.f) / current.d,
    travelled: Math.hypot(clientX - frame.pressX, clientY - frame.pressY)
  }
}
