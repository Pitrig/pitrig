import { useRef, useState } from 'react'
import { type WidgetSelection, parentContainerId, useDashboardEditorStore } from '../dashboard-editor'
import {
  type Draw,
  type Interaction,
  type InteractionMode,
  type Marquee,
  type Pan,
  type Placement,
  clampPan,
  logicalPoint
} from './canvas-geometry'
import { snapPoint } from './snapping'
import {
  type CanvasContext,
  type Feedback,
  type GestureHandlers,
  NO_FEEDBACK,
  drawnBox
} from './canvas-gesture-context'
import { commitMove, commitResize, drawLevel, finishDraw } from './gesture-commits'
import { dropAsCopy, settleMove } from './gesture-drop'
import { moveFollowers, preferences, resizeSubjects, snapField } from './gesture-fields'
import { useFrameCommits } from './gesture-frame'
import { finishMarquee, lockedAt, nextUnder, prepareSelection } from './gesture-pick'
import { type DocumentMark, markDocument, restoreDocument } from './gesture-session'
import { MOVE_THRESHOLD_PX, type PressFrame, openFrame, trackPointer } from './press-frame'
import { isPrimaryPress } from './platform-keys'
import { useGestureEdit } from './use-gesture-edit'

interface GestureRun {
  frame: PressFrame
  armed: boolean
  alt: boolean
  unselected?: boolean
  toggle?: string
  mark?: DocumentMark
}

export function useCanvasGestures(
  context: CanvasContext,
  spaceHeld: boolean,
  placePendingInsert: (event: React.PointerEvent<SVGSVGElement>) => boolean,
  updateGhost: (event: React.PointerEvent<SVGSVGElement>) => void
): GestureHandlers {
  const [interaction, setInteraction] = useState<Interaction>()
  const [draw, setDraw] = useState<Draw>()
  const [dropContainer, setDropContainer] = useState<string>()
  const [marquee, setMarquee] = useState<Marquee>()
  const [pan, setPan] = useState<Pan>()
  const [feedback, setFeedback] = useState<Feedback>(NO_FEEDBACK)
  const [hoverLocked, setHoverLocked] = useState<string>()
  const { svgRef, display } = context
  const run = useRef<GestureRun | undefined>(undefined)
  const commits = useFrameCommits()
  const active = interaction ?? draw ?? marquee ?? pan

  const releaseCapture = (pointerId: number): void => {
    const element = svgRef.current
    if (element?.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId)
  }

  const abort = (): boolean => {
    if (!active) return false
    releaseCapture(active.pointerId)
    commits.drop()
    restoreDocument(run.current?.mark)
    run.current = undefined
    setInteraction(undefined)
    setDraw(undefined)
    setMarquee(undefined)
    setPan(undefined)
    setDropContainer(undefined)
    setFeedback(NO_FEEDBACK)
    return true
  }

  const { startEdit, finishEdit } = useGestureEdit(abort)

  const begin = (event: React.PointerEvent<SVGElement>): boolean => {
    const frame = openFrame(svgRef.current, event.clientX, event.clientY, context.view)
    if (!frame) return false
    svgRef.current?.setPointerCapture(event.pointerId)
    run.current = { frame, armed: false, alt: event.altKey }
    return true
  }

  const track = (event: React.PointerEvent): { x: number; y: number; crossed: boolean } | undefined => {
    const current = run.current
    if (!current) return undefined
    const tracked = trackPointer(current.frame, svgRef.current, event.clientX, event.clientY, context.view)
    current.frame = tracked.frame
    const crossed = !current.armed && tracked.travelled >= MOVE_THRESHOLD_PX
    if (crossed) current.armed = true
    return current.armed ? { x: tracked.x, y: tracked.y, crossed } : undefined
  }

  const beginInteraction = (
    event: React.PointerEvent<SVGElement>,
    target: WidgetSelection,
    mode: InteractionMode,
    placement: Placement
  ): void => {
    if (!isPrimaryPress(event)) return
    event.preventDefault()
    event.stopPropagation()
    const widget = target.type === 'widget' ? target.id : undefined
    const unselected = mode === 'move' && event.altKey && !context.selectedIds.includes(widget ?? '')
    const toggle = unselected
      ? undefined
      : prepareSelection(context, target, mode === 'move' && event.shiftKey)
    const selected = unselected ? [widget ?? ''] : useDashboardEditorStore.getState().selectedIds
    const group = widget === undefined ? [] : selected
    if (!begin(event) || !run.current) return
    run.current.toggle = toggle
    run.current.unselected = unselected
    const frame = run.current.frame
    setInteraction({
      pointerId: event.pointerId,
      target,
      mode,
      start: { x: frame.startX, y: frame.startY },
      placement,
      level: parentContainerId(context.configuration, target),
      followers: mode === 'move' ? moveFollowers(context, group, widget ?? '') : [],
      subjects: mode === 'move' ? [] : resizeSubjects(context, group.length > 1 ? group : [widget ?? ''])
    })
  }

  const moveInteraction = (event: React.PointerEvent<SVGSVGElement>, gesture: Interaction): void => {
    const tracked = track(event)
    if (!tracked) return
    if (tracked.crossed) {
      if (run.current?.unselected) context.select(gesture.target)
      if (run.current) run.current.mark = markDocument()
      startEdit()
    }
    const dx = tracked.x - gesture.start.x
    const dy = tracked.y - gesture.start.y
    const modifiers = {
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey
    }
    const pointer = { x: tracked.x, y: tracked.y }
    const report = (next: Feedback): void =>
      setFeedback({ ...next, pointer: { x: event.clientX, y: event.clientY } })
    commits.schedule(() => {
      if (gesture.mode === 'move')
        commitMove(context, gesture, dx, dy, modifiers, pointer, report, setDropContainer)
      else commitResize(context, gesture, dx, dy, modifiers, report)
    })
  }

  const movePointer = (event: React.PointerEvent<SVGSVGElement>): void => {
    updateGhost(event)
    if (!active) {
      const point = logicalPoint(svgRef.current, event.clientX, event.clientY)
      setHoverLocked(point ? lockedAt(context, point) : undefined)
      return
    }
    if (event.pointerId !== active.pointerId) return
    if (pan) {
      const frame = run.current?.frame
      if (!frame) return
      useDashboardEditorStore.getState().setView(
        clampPan(
          {
            panX: pan.startPanX - (event.clientX - pan.startClientX) / frame.a,
            panY: pan.startPanY - (event.clientY - pan.startClientY) / frame.d
          },
          display,
          context.view.zoom
        )
      )
      return
    }
    if (interaction) {
      moveInteraction(event, interaction)
      return
    }
    const tracked = track(event)
    if (!tracked) return
    if (draw) {
      const corner = snapPoint(
        tracked,
        snapField(context, drawLevel(context, draw), new Set()),
        display,
        preferences(context, event)
      )
      setDraw({ ...draw, current: corner })
      setFeedback({
        guides: corner.guides,
        gaps: [],
        highlighted: corner.highlighted,
        badge: { placement: drawnBox(draw.start, corner), mode: 'resize' },
        pointer: { x: event.clientX, y: event.clientY }
      })
      return
    }
    if (marquee) setMarquee({ ...marquee, current: { x: tracked.x, y: tracked.y } })
  }

  const finishInteraction = (event: React.PointerEvent<SVGSVGElement>, gesture: Interaction): void => {
    const finished = run.current
    run.current = undefined
    if (finished?.armed) {
      commits.flush()
      const tracked = trackPointer(finished.frame, svgRef.current, event.clientX, event.clientY, context.view)
      if (event.altKey && gesture.mode === 'move') dropAsCopy(finished.mark, gesture)
      else settleMove(context, gesture, event, { x: tracked.x, y: tracked.y })
      finishEdit()
    } else {
      commits.drop()
      if (finished?.toggle) context.extendSelection(finished.toggle)
      else if (finished?.alt && gesture.mode === 'move') {
        const next = nextUnder(context, { x: gesture.start.x, y: gesture.start.y })
        if (next) context.select({ type: 'widget', id: next })
      }
    }
    setInteraction(undefined)
    setDropContainer(undefined)
    setFeedback(NO_FEEDBACK)
  }

  const finishPointer = (event: React.PointerEvent<SVGSVGElement>): void => {
    if (!active || active.pointerId !== event.pointerId) return
    if (!pan && event.button !== 0) return
    releaseCapture(event.pointerId)
    const armed = run.current?.armed ?? false
    if (pan) {
      run.current = undefined
      setPan(undefined)
    } else if (draw) {
      run.current = undefined
      finishDraw(context, draw)
      setDraw(undefined)
      setFeedback(NO_FEEDBACK)
    } else if (marquee) {
      run.current = undefined
      finishMarquee(context, marquee, armed)
      setMarquee(undefined)
    } else if (interaction) {
      finishInteraction(event, interaction)
    }
  }

  const cancelPointer = (event: React.PointerEvent<SVGSVGElement>): void => {
    if (active?.pointerId !== event.pointerId) return
    abort()
    finishEdit()
  }

  const beginBackground = (event: React.PointerEvent<SVGSVGElement>): void => {
    const panning = event.button === 1 || (spaceHeld && isPrimaryPress(event))
    if (!panning && !isPrimaryPress(event)) return
    if (!panning && placePendingInsert(event)) return
    const point = logicalPoint(svgRef.current, event.clientX, event.clientY)
    if (!point || !begin(event) || !run.current) return
    const frame = run.current.frame
    if (panning) {
      event.preventDefault()
      setPan({
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startPanX: context.view.panX,
        startPanY: context.view.panY
      })
      return
    }
    const start = { x: frame.startX, y: frame.startY }
    if (context.activeTool !== 'select') {
      const corner = snapPoint(
        start,
        snapField(context, context.drillIn, new Set()),
        display,
        preferences(context, event)
      )
      setDraw({ pointerId: event.pointerId, tool: context.activeTool, start: corner, current: corner })
      return
    }
    setMarquee({ pointerId: event.pointerId, start, current: start, additive: event.shiftKey })
  }

  return {
    interaction,
    draw,
    marquee,
    feedback,
    dropContainer,
    hoverLocked,
    beginInteraction,
    movePointer,
    finishPointer,
    cancelPointer,
    beginBackground,
    leavePointer: () => setHoverLocked(undefined)
  }
}
