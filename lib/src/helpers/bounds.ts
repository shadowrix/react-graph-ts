import type { NodeType } from '../typings'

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
