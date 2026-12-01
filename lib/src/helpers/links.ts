import type { LinkType, NodeType } from '../typings'

function endpointId(endpoint: LinkType['source']) {
  return typeof endpoint === 'string' ? endpoint : endpoint.id
}

export function collectNeighborIds(
  links: LinkType[],
  nodeId: string | undefined,
  neighbors: Set<string>,
) {
  neighbors.clear()
  if (nodeId === undefined) return

  for (const link of links) {
    const source = endpointId(link.source)
    const target = endpointId(link.target)
    if (source === target) continue
    if (source === nodeId) neighbors.add(target)
    if (target === nodeId) neighbors.add(source)
  }
}

export function assignCurves(links: LinkType[]) {
  const counts = new Map<string, number>()

  for (const link of links) {
    const source = endpointId(link.source)
    const target = endpointId(link.target)
    const reversed = source > target
    const key = JSON.stringify(reversed ? [target, source] : [source, target])
    const index = counts.get(key) ?? 0
    counts.set(key, index + 1)

    const view = (link._viewSettings ??= {})
    if (index === 0 || source === target) {
      view.curveIndex = index
      continue
    }

    const curve = index % 2 === 0 ? -index / 2 : (index + 1) / 2
    // Reversing a link also reverses its perpendicular direction.
    view.curveIndex = reversed ? -curve : curve
  }
}

/** For quadratic bezier curve */
export function computeQuadraticControlPoint(
  source: NodeType,
  target: NodeType,
  curveIndex: number,
) {
  const sx = source.x!,
    sy = source.y!,
    tx = target.x!,
    ty = target.y!
  const mx = (sx + tx) * 0.5
  const my = (sy + ty) * 0.5
  const dx = tx - sx,
    dy = ty - sy
  const length = Math.hypot(dx, dy)
  const offset = (curveIndex * 24) / (length || 1)

  return {
    x: mx - dy * offset,
    y: my + dx * offset,
  }
}

function pointOnCircle(cx: number, cy: number, radius: number, angle: number) {
  return {
    x: cx + Math.cos(angle) * radius,
    y: cy + Math.sin(angle) * radius,
  }
}

export function computeCubicControlCoords(
  nodeX: number,
  nodeY: number,
  radius: number,
  index: number,
) {
  const spread = Math.PI / 1.5
  const baseAngle = -Math.PI / 3 // top
  const offset = 0.2

  const a1 = baseAngle - spread / 2 - offset
  const a2 = baseAngle - spread / 2 + offset

  const start = pointOnCircle(nodeX, nodeY, radius, a1)
  const end = pointOnCircle(nodeX, nodeY, radius, a2)

  const loopRadius = radius * (10 + 3 * index)

  const control = pointOnCircle(nodeX, nodeY, loopRadius, a1)
  const control2 = pointOnCircle(nodeX, nodeY, loopRadius, a2)

  return {
    start,
    control,
    control2,
    end,
  }
}
