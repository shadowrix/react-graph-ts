import type { LinkType, NodeType, VisibleCounts } from '../typings'

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

export function hasPosition(
  node: NodeType | undefined,
): node is NodeType & { x: number; y: number } {
  return Number.isFinite(node?.x) && Number.isFinite(node?.y)
}

export function getNodeBounds(nodes: NodeType[], radius: number) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const node of nodes) {
    if (!hasPosition(node)) continue
    minX = Math.min(minX, node.x - radius)
    minY = Math.min(minY, node.y - radius)
    maxX = Math.max(maxX, node.x + radius)
    maxY = Math.max(maxY, node.y + radius)
  }

  return minX === Infinity ? null : { minX, minY, maxX, maxY }
}

export function constrainCameraOffset(
  offset: number,
  viewportSize: number,
  scale: number,
  radius: number,
  min: number,
  max: number,
) {
  const inset = Math.min(radius * scale, viewportSize / 2)
  return clamp(offset, inset - max * scale, viewportSize - inset - min * scale)
}

type Bounds = { minX: number; minY: number; maxX: number; maxY: number }
type Point = { x: number; y: number }

function pointInBounds({ x, y }: Point, bounds: Bounds) {
  return (
    x >= bounds.minX && x <= bounds.maxX && y >= bounds.minY && y <= bounds.maxY
  )
}

function curveInBounds(
  points: Point[],
  bounds: Bounds,
  tolerance: number,
  depth = 0,
): boolean {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const { x, y } of points) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  if (
    maxX < bounds.minX ||
    minX > bounds.maxX ||
    maxY < bounds.minY ||
    minY > bounds.maxY
  )
    return false
  if (
    pointInBounds(points[0], bounds) ||
    pointInBounds(points[points.length - 1], bounds)
  )
    return true
  // shortcut: resolve grazing strokes to within a fraction of a pixel, refine for pixel-exact clipping.
  if (depth === 16 || Math.max(maxX - minX, maxY - minY) <= tolerance)
    return true

  const left = [points[0]]
  const right = [points[points.length - 1]]
  let level = points
  while (level.length > 1) {
    const previous = level
    level = previous.slice(1).map((point, i) => ({
      x: (previous[i].x + point.x) / 2,
      y: (previous[i].y + point.y) / 2,
    }))
    left.push(level[0])
    right.push(level[level.length - 1])
  }
  return (
    curveInBounds(left, bounds, tolerance, depth + 1) ||
    curveInBounds(right, bounds, tolerance, depth + 1)
  )
}

export function countVisibleGraph(
  nodes: NodeType[],
  links: LinkType[],
  viewport: Bounds,
  nodeRadius: number,
  scale: number,
): VisibleCounts {
  let visibleNodes = 0
  let visibleLinks = 0
  for (const node of nodes) {
    if (!hasPosition(node)) continue
    const dx = node.x - clamp(node.x, viewport.minX, viewport.maxX)
    const dy = node.y - clamp(node.y, viewport.minY, viewport.maxY)
    if (dx * dx + dy * dy <= nodeRadius * nodeRadius) visibleNodes++
  }

  const tolerance = 0.25 / scale
  for (const link of links) {
    const { start, end, width, isSelf } = link._viewSettings ?? {}
    const { control, control2 } = link
    if (
      !start ||
      !end ||
      !control ||
      !hasPosition(link.source as NodeType) ||
      !hasPosition(link.target as NodeType)
    )
      continue
    const padding = (width ?? 1) / 2
    const bounds = {
      minX: viewport.minX - padding,
      minY: viewport.minY - padding,
      maxX: viewport.maxX + padding,
      maxY: viewport.maxY + padding,
    }
    const points =
      isSelf && control2
        ? [start, control, control2, end]
        : [start, control, end]
    if (curveInBounds(points, bounds, tolerance)) visibleLinks++
  }
  return { nodes: visibleNodes, links: visibleLinks }
}
