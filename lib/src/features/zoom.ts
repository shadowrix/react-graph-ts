import {
  zoom as d3Zoom,
  zoomIdentity,
  zoomTransform,
  ZoomTransform,
} from 'd3-zoom'
import { select } from 'd3-selection'
import 'd3-transition'

import {
  clamp,
  constrainCameraOffset,
  getNodeBounds,
  hasPosition,
} from '../helpers/bounds'
import { INITIAL_SETTINGS } from '../state'
import { State } from '../typings/state'

const CAMERA_TRANSITION = 'camera'

export type HandleZoomParameters = {
  state: State
}

export function handleZoom({ state }: HandleZoomParameters) {
  state.unSubscribeFeatures.handleZoom?.()

  const canvas = state.canvas!
  const selection = select(canvas)
  const zoomBehavior = d3Zoom<HTMLCanvasElement, unknown>()
    .extent(() => viewportExtent(canvas))
    .constrain(
      (
        transform,
        [[left, top], [right, bottom]],
        [[minX, minY], [maxX, maxY]],
      ) => {
        const { k, x, y } = transform
        const radius =
          state.externalState.settings.nodeRadius ?? INITIAL_SETTINGS.nodeRadius
        const nextX =
          left +
          constrainCameraOffset(x - left, right - left, k, radius, minX, maxX)
        const nextY =
          top +
          constrainCameraOffset(y - top, bottom - top, k, radius, minY, maxY)
        return nextX === x && nextY === y
          ? transform
          : zoomIdentity.translate(nextX, nextY).scale(k)
      },
    )
    .on('start', (event) => {
      if (event.sourceEvent) selection.interrupt(CAMERA_TRANSITION)
    })
    .on('zoom', (event) => {
      state.transform = event.transform
      state.isDragging = true
    })
    .on('end', () => (state.isDragging = false))

  selection.call(zoomBehavior)
  state.transform = zoomTransform(canvas)
  state.zoomBehavior = zoomBehavior
  updateZoomLimits(state)

  return () => {
    selection.interrupt(CAMERA_TRANSITION).interrupt().on('.zoom', null)
  }
}

function viewportExtent(
  canvas: HTMLCanvasElement,
): [[number, number], [number, number]] {
  return [
    [0, 0],
    [canvas.width, canvas.height],
  ]
}

function centeredTransform(
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
  scale: number,
) {
  return zoomIdentity
    .translate(canvas.width / 2 - x * scale, canvas.height / 2 - y * scale)
    .scale(scale)
}

function constrainTransform(state: State, transform: ZoomTransform) {
  const canvas = state.canvas!
  const behavior = state.zoomBehavior!
  const scale = clamp(transform.k, ...behavior.scaleExtent())
  if (scale !== transform.k) {
    transform = centeredTransform(
      canvas,
      transform.invertX(canvas.width / 2),
      transform.invertY(canvas.height / 2),
      scale,
    )
  }
  return behavior.constrain()(
    transform,
    viewportExtent(canvas),
    behavior.translateExtent(),
  )
}

export function updateZoomLimits(state: State) {
  const { canvas, zoomBehavior } = state
  if (!canvas || !zoomBehavior) return

  const { settings, nodes } = state.externalState
  const {
    minZoom = INITIAL_SETTINGS.minZoom,
    maxZoom = INITIAL_SETTINGS.maxZoom,
  } = settings
  const scaleExtent: [number, number] =
    Number.isFinite(minZoom) &&
    Number.isFinite(maxZoom) &&
    minZoom > 0 &&
    minZoom <= maxZoom
      ? [minZoom, maxZoom]
      : [INITIAL_SETTINGS.minZoom, INITIAL_SETTINGS.maxZoom]

  const bounds = settings.constrainPan ? getNodeBounds(nodes, 0) : null
  zoomBehavior.translateExtent(
    bounds
      ? [
          [bounds.minX, bounds.minY],
          [bounds.maxX, bounds.maxY],
        ]
      : [
          [-Infinity, -Infinity],
          [Infinity, Infinity],
        ],
  )
  // D3 constrains only the endpoint of its double-click tween.
  const duration = bounds ? 0 : 250
  const [previousMin, previousMax] = zoomBehavior.scaleExtent()
  if (
    previousMin !== scaleExtent[0] ||
    previousMax !== scaleExtent[1] ||
    zoomBehavior.duration() !== duration
  ) {
    select(canvas).interrupt()
  }
  zoomBehavior.scaleExtent(scaleExtent).duration(duration)

  if (!canvas.width || !canvas.height) return
  const current = state.transform
  const next = constrainTransform(state, current)
  if (current.k !== next.k || current.x !== next.x || current.y !== next.y) {
    const isDragging = state.isDragging
    select(canvas).call(zoomBehavior.transform, next)
    state.isDragging = isDragging
  }
}

export function interruptCamera(canvas: HTMLCanvasElement) {
  select(canvas).interrupt(CAMERA_TRANSITION).interrupt()
}

export function centerAt(
  state: State,
  x: number,
  y: number,
  scale = state.transform.k,
  duration = 0,
) {
  const { canvas, zoomBehavior } = state
  if (
    !canvas?.width ||
    !canvas.height ||
    !zoomBehavior ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(scale)
  )
    return

  const selection = select(canvas)
  const target = () =>
    constrainTransform(
      state,
      centeredTransform(
        canvas,
        x,
        y,
        clamp(scale, ...zoomBehavior.scaleExtent()),
      ),
    )
  interruptCamera(canvas)
  if (!(duration > 0 && Number.isFinite(duration))) {
    selection.call(zoomBehavior.transform, target())
    return
  }

  selection
    .transition(CAMERA_TRANSITION)
    .duration(duration)
    .tween('camera', () => {
      const start = state.transform
      const end = target()
      const center: [number, number] = [canvas.width / 2, canvas.height / 2]
      const span = Math.max(canvas.width, canvas.height)
      const interpolate = zoomBehavior.interpolate()(
        [...start.invert(center), span / start.k],
        [...end.invert(center), span / end.k],
      )
      return (t) => {
        const [x, y, width] = interpolate(t)
        const k = clamp(span / width, ...zoomBehavior.scaleExtent())
        const transform =
          t === 1
            ? target()
            : constrainTransform(state, centeredTransform(canvas, x, y, k))
        selection.call(zoomBehavior.transform, transform)
        state.isDragging = t < 1
      }
    })
    .on('interrupt end', () => {
      state.isDragging = false
    })
}

export function zoom(state: State, scale: number, duration?: number) {
  const { canvas } = state
  if (!canvas) return
  const [x, y] = state.transform.invert([canvas.width / 2, canvas.height / 2])
  centerAt(state, x, y, scale, duration)
}

export function centerGraph(state: State, duration = 450) {
  const bounds = getNodeBounds(state.externalState.nodes, 0)
  if (!bounds) return

  const { minX, minY, maxX, maxY } = bounds
  centerAt(state, (minX + maxX) / 2, (minY + maxY) / 2, 1, duration)
}

export function zoomToFit(state: State, duration = 450, padding = 24) {
  const { canvas, zoomBehavior } = state
  if (!canvas?.width || !canvas.height || !zoomBehavior) return
  const { settings, nodes } = state.externalState
  const bounds = getNodeBounds(
    nodes,
    settings.nodeRadius ?? INITIAL_SETTINGS.nodeRadius,
  )
  if (!bounds) return

  const { minX, minY, maxX, maxY } = bounds
  const margin = clamp(
    Number.isFinite(padding) ? padding : 24,
    0,
    (Math.min(canvas.width, canvas.height) - 1) / 2,
  )
  const scale = Math.min(
    (canvas.width - 2 * margin) / (maxX - minX),
    (canvas.height - 2 * margin) / (maxY - minY),
  )
  const [minZoom, maxZoom] = zoomBehavior.scaleExtent()
  const x = (minX + maxX) / 2
  const y = (minY + maxY) / 2
  if (scale < minZoom) {
    const halfWidth = canvas.width / (2 * minZoom)
    const halfHeight = canvas.height / (2 * minZoom)
    let distance = Infinity
    let nearest = null
    for (const node of nodes) {
      if (!hasPosition(node)) continue
      const dx = Math.abs(node.x - x)
      const dy = Math.abs(node.y - y)
      if (dx <= halfWidth && dy <= halfHeight) {
        nearest = null
        break
      }
      const offset = Math.hypot(dx, dy)
      if (offset < distance) {
        nearest = node
        distance = offset
      }
    }
    if (nearest) return centerAt(state, nearest.x, nearest.y, minZoom, duration)
  }
  centerAt(state, x, y, clamp(scale, minZoom, maxZoom), duration)
}
