import { select } from 'd3-selection'

import { INITIAL_STATE } from '../state'
import { ClickedButton, LinkType } from '../typings'
import { linkCellKey, linkHitRadius } from '../helpers'
import { State } from '../typings/state'

export type HandleHandlersParams = {
  state: State
  getPointerCoords: (clientX: number, clientY: number) => [number, number]
}

export function handleHandlers({
  state,
  getPointerCoords,
}: HandleHandlersParams) {
  state.unSubscribeFeatures.handleHandlers?.()

  function findHoveredNode(gx: number, gy: number, radius: number) {
    return state.nodesCache?.find(gx, gy, radius) || null
  }

  /** HANDLE HOVER */
  function handleHover() {
    function handleMove(event: PointerEvent) {
      if (state!.isDragging) return

      const [x, y] = getPointerCoords(event.clientX, event.clientY)

      const hoveredNode = findHoveredNode(
        x,
        y,
        state!.externalState?.settings?.nodeRadius ??
          INITIAL_STATE.externalState.settings.nodeRadius!,
      )

      const hoveredLink = hoveredNode ? null : findLink(state, x, y)

      if (
        (hoveredNode?.id && state!.hoveredData.node?.id === hoveredNode?.id) ||
        (hoveredLink?.id && state!.hoveredData.link?.id === hoveredLink?.id)
      )
        return

      state!.hoveredData.link = hoveredLink
      state!.hoveredData.node = hoveredNode
      state!.hoveredData.pointer = { x, y }
    }

    function clearHover() {
      state.hoveredData.node = null
      state.hoveredData.link = null
      state.hoveredData.pointer = null
    }

    state.canvas?.addEventListener('pointermove', handleMove)
    state.canvas?.addEventListener('pointerleave', clearHover)

    return () => {
      state.canvas?.removeEventListener('pointermove', handleMove)
      state.canvas?.removeEventListener('pointerleave', clearHover)
    }
  }

  /** HANDLE CLICKS */
  function handleClicks() {
    const canvas = select(state!.canvas!)

    canvas.on('contextmenu', (event) => {
      event.preventDefault()
    })
    canvas.on('pointerup', (event: MouseEvent) => {
      const { button, ctrlKey } = event

      if (state!.isDragging) return

      function handleTarget(type: ClickedButton) {
        const [x, y] = getPointerCoords(event.clientX, event.clientY)

        const clickedNode = findHoveredNode(
          x,
          y,
          state!.externalState?.settings?.nodeRadius ??
            INITIAL_STATE.externalState.settings.nodeRadius!,
        )

        if (clickedNode)
          return state?.externalState.handlers?.onClick?.(
            clickedNode,
            'node',
            type,
            event,
          )

        const clickedLink = findLink(state, x, y)

        if (clickedLink)
          return state?.externalState.handlers?.onClick?.(
            clickedLink,
            'link',
            type,
            event,
          )

        return state?.externalState.handlers?.onClick?.(
          null,
          'background',
          type,
          event,
        )
      }

      switch (true) {
        case button === 0 && ctrlKey:
          return handleTarget('ctrl-left')
        case button === 0:
          return handleTarget('left')
        case button === 2 && ctrlKey:
          return handleTarget('ctrl-right')
        case button === 2:
          return handleTarget('right')
      }
    })
    return () => {
      canvas.on('pointerup', null)
      canvas?.on?.('contextmenu', null)
    }
  }

  const unSubscribeHandleHover = handleHover()
  const unSubscribeHandleClicks = handleClicks()

  return () => {
    unSubscribeHandleHover()
    unSubscribeHandleClicks()
  }
}

function findLink(state: State, x: number, y: number) {
  const { context, linksGrid } = state
  if (!context || !linksGrid) return null

  const cell = linksGrid.cells.get(linkCellKey(x, y)) ?? []
  const candidates = linksGrid.oversized.length
    ? [...cell, ...linksGrid.oversized].sort(
        (a, b) => a.drawIndex! - b.drawIndex!,
      )
    : cell
  if (!candidates.length) return null

  context.save()
  context.resetTransform()
  context.setLineDash([])
  const hit = candidates.find((link: LinkType) => {
    const { start, end, isSelf } = link._viewSettings ?? {}
    const { control, control2 } = link
    if (!start || !end || !control) return false

    const path = new Path2D()
    path.moveTo(start.x, start.y)
    if (isSelf && control2) {
      path.bezierCurveTo(
        control.x,
        control.y,
        control2.x,
        control2.y,
        end.x,
        end.y,
      )
    } else {
      path.quadraticCurveTo(control.x, control.y, end.x, end.y)
    }

    context.lineWidth = 2 * linkHitRadius(link)
    return context.isPointInStroke(path, x, y)
  })
  context.restore()
  return hit ?? null
}
