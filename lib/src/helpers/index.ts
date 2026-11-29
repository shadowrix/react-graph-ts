import {
  computeQuadraticControlPoint,
  computeCubicControlCoords,
} from './links'
import { LinkType, NodeType } from '../typings'
import { hasPosition } from './bounds'

export { computeQuadraticControlPoint, computeCubicControlCoords }

const LINK_CELL_SIZE = 150

export function linkCellKey(x: number, y: number) {
  return `${Math.floor(x / LINK_CELL_SIZE)},${Math.floor(y / LINK_CELL_SIZE)}`
}

export function linkHitRadius(link: LinkType) {
  return Math.max(2, ((link._viewSettings?.width ?? 1) + 1) / 2)
}

export function buildLinkGrid(links: LinkType[]) {
  const cells = new Map<string, LinkType[]>()
  const oversized: LinkType[] = []

  for (const link of links) {
    const { start, end, isSelf } = link._viewSettings ?? {}
    const { control, control2 } = link
    if (
      !start ||
      !end ||
      !control ||
      !hasPosition(link.source as NodeType) ||
      !hasPosition(link.target as NodeType)
    )
      continue

    const bounds =
      isSelf && control2
        ? cubicBezierBBox(
            start.x,
            start.y,
            control.x,
            control.y,
            control2.x,
            control2.y,
            end.x,
            end.y,
          )
        : quadraticBezierBBox(
            start.x,
            start.y,
            control.x,
            control.y,
            end.x,
            end.y,
          )

    const padding = linkHitRadius(link)
    const startX = Math.floor((bounds.minX - padding) / LINK_CELL_SIZE)
    const endX = Math.floor((bounds.maxX + padding) / LINK_CELL_SIZE)
    const startY = Math.floor((bounds.minY - padding) / LINK_CELL_SIZE)
    const endY = Math.floor((bounds.maxY + padding) / LINK_CELL_SIZE)

    // A very wide or long link can intersect too many cells to index individually.
    if (
      ![startX, endX, startY, endY].every(Number.isSafeInteger) ||
      (endX - startX + 1) * (endY - startY + 1) > 1024
    ) {
      oversized.push(link)
      continue
    }

    for (let x = startX; x <= endX; x++) {
      for (let y = startY; y <= endY; y++) {
        const key = `${x},${y}`
        const cell = cells.get(key)
        if (cell) cell.push(link)
        else cells.set(key, [link])
      }
    }
  }

  return { cells, oversized }
}

function quadraticBezierBBox(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  function extrema(p0: number, p1: number, p2: number) {
    const denom = p0 - 2 * p1 + p2
    if (denom === 0) return [] // no interior extrema
    const t = (p0 - p1) / denom
    return t > 0 && t < 1 ? [t] : []
  }

  const ts = [...extrema(x0, x1, x2), ...extrema(y0, y1, y2), 0, 1]

  let minX = Infinity,
    minY = Infinity
  let maxX = -Infinity,
    maxY = -Infinity

  for (const t of ts) {
    const mt = 1 - t
    const x = mt * mt * x0 + 2 * mt * t * x1 + t * t * x2
    const y = mt * mt * y0 + 2 * mt * t * y1 + t * t * y2

    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }

  return { minX, minY, maxX, maxY }
}

export function cubicBezierBBox(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
) {
  function extrema(p0: number, p1: number, p2: number, p3: number) {
    const a = -p0 + 3 * p1 - 3 * p2 + p3
    const b = 2 * (p0 - 2 * p1 + p2)
    const c = -p0 + p1

    const ts: number[] = []

    if (Math.abs(a) < 1e-8) {
      if (Math.abs(b) < 1e-8) return ts
      const t = -c / b
      if (t > 0 && t < 1) ts.push(t)
      return ts
    }

    const disc = b * b - 4 * a * c
    if (disc < 0) return ts

    const s = Math.sqrt(disc)
    const t1 = (-b + s) / (2 * a)
    const t2 = (-b - s) / (2 * a)

    if (t1 > 0 && t1 < 1) ts.push(t1)
    if (t2 > 0 && t2 < 1) ts.push(t2)

    return ts
  }

  const ts = [0, 1, ...extrema(x0, x1, x2, x3), ...extrema(y0, y1, y2, y3)]

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity

  for (const t of ts) {
    const mt = 1 - t
    const x =
      mt * mt * mt * x0 +
      3 * mt * mt * t * x1 +
      3 * mt * t * t * x2 +
      t * t * t * x3

    const y =
      mt * mt * mt * y0 +
      3 * mt * mt * t * y1 +
      3 * mt * t * t * y2 +
      t * t * t * y3

    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }

  return { minX, minY, maxX, maxY }
}

export function assignCurves(links: LinkType[]): LinkType[] {
  const groups = new Map<string, LinkType[]>()
  const selfGroups = new Map<string, LinkType[]>()

  for (const link of links) {
    const sourceId =
      typeof link.source === 'string' ? link.source : link.source.id
    const targetId =
      typeof link.target === 'string' ? link.target : link.target.id

    if (sourceId === targetId) {
      const key = JSON.stringify([sourceId])
      const group = selfGroups.get(key)
      if (group) {
        group.push(link)
        continue
      }
      selfGroups.set(key, [link])
      continue
    }

    const normalized =
      sourceId.localeCompare(targetId) <= 0
        ? [sourceId, targetId]
        : [targetId, sourceId]

    const key = JSON.stringify(normalized)

    const group = groups.get(key)
    if (group) group.push(link)
    else groups.set(key, [link])
  }
  for (const group of groups.values()) {
    const n = group.length
    const center = n - 1

    for (let i = 0; i < n; i++) {
      const link = group[i]
      if (!link._viewSettings) link._viewSettings = {}
      link._viewSettings.curveIndex = i + 1 - center // -1, 0, +1, ...
      link._viewSettings.curveGroupSize = n
    }
  }
  for (const group of selfGroups.values()) {
    for (let i = 0; i < group.length; i++) {
      const link = group[i]
      if (!link._viewSettings) link._viewSettings = {}
      link._viewSettings.isSelf = true
      link._viewSettings.curveIndex = i + 1
      link._viewSettings.curveGroupSize = group.length
    }
  }

  return links
}
