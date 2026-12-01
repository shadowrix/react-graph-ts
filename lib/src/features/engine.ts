import { quadtree } from 'd3-quadtree'

import { INITIAL_STATE } from '../state'
import { NodeType, VisibleCounts } from '../typings'
import { buildLinkGrid } from '../helpers'
import { countVisibleGraph } from '../helpers/bounds'
import { collectNeighborIds } from '../helpers/links'
import { drawAllLinks, drawAllNodes, drawLasso, drawLinkTooltip } from './draw'
import { State } from '../typings/state'

export function engine(state: State) {
  state.unSubscribeFeatures.engine?.()

  let frameId: number | null = null
  const neighborIds = new Set<string>()
  let neighborSourceId: string | undefined
  let lastCounts: VisibleCounts | undefined
  let lastReporter: State['externalState']['handlers']['onVisibleCountsChange']
  //TODO: isRequestRendering Remove from state
  let isRequestRendering = false

  function updateNodesCache() {
    state!.nodesCache = quadtree<NodeType>()
      .x((d) => d.x!)
      .y((d) => d.y!)
      .addAll(state!.externalState.nodes)
  }

  function clearCanvas(context: CanvasRenderingContext2D) {
    context.save()
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.fillStyle =
      state!.externalState?.colors?.background ??
      INITIAL_STATE.externalState.colors.background!
    context.fillRect(
      0,
      0,
      state!.externalState.width,
      state!.externalState.height,
    )
    context.restore()
  }

  function draw() {
    if (!state?.context) return
    clearCanvas(state.context)
    state.context?.setTransform(
      state.transform.k,
      0,
      0,
      state.transform.k,
      state.transform.x,
      state.transform.y,
    )
    // console.log(state.externalState.nodes)
    const widthsChanged = drawAllLinks(state)
    const hoveredNodeId = state.hoveredData.node?.id
    if (hoveredNodeId !== neighborSourceId) {
      collectNeighborIds(state.externalState.links, hoveredNodeId, neighborIds)
      neighborSourceId = hoveredNodeId
    }
    drawAllNodes(state, neighborIds.size ? neighborIds : undefined)
    if (state!.hoveredData.pointer?.x && state!.hoveredData.pointer?.y) {
      drawLinkTooltip(
        state,
        state!.hoveredData.pointer?.x,
        state!.hoveredData.pointer?.y,
      )
    }
    if (state.isLassoing) {
      drawLasso(state)
    }
    return widthsChanged
  }

  function reportVisibleCounts() {
    const { canvas, transform } = state
    const { handlers, nodes, links, settings } = state.externalState
    const report = handlers.onVisibleCountsChange
    if (typeof report !== 'function' || !canvas) {
      lastReporter = undefined
      return
    }

    const counts =
      canvas.width && canvas.height
        ? countVisibleGraph(
            nodes,
            links,
            {
              minX: transform.invertX(0),
              minY: transform.invertY(0),
              maxX: transform.invertX(canvas.width),
              maxY: transform.invertY(canvas.height),
            },
            settings.nodeRadius ??
              INITIAL_STATE.externalState.settings.nodeRadius!,
            transform.k,
          )
        : { nodes: 0, links: 0 }
    if (
      report !== lastReporter ||
      counts.nodes !== lastCounts?.nodes ||
      counts.links !== lastCounts?.links
    ) {
      lastReporter = report
      lastCounts = counts
      report(counts)
    }
  }

  function animate() {
    const graphChanged = state.isGraphChanged
    state.isGraphChanged = false
    if (graphChanged) updateNodesCache()
    const widthsChanged = draw()
    if (graphChanged || widthsChanged || !state.linksGrid) {
      state.linksGrid = buildLinkGrid(state.externalState.links)
    }
    // console.log(state.externalState.nodes, state.externalState.links, state.canvas, state.context)
    frameId = requestAnimationFrame(animate)
    reportVisibleCounts()
  }
  state.isGraphChanged = true
  frameId = requestAnimationFrame(animate)

  return () => {
    if (frameId) {
      cancelAnimationFrame(frameId)
    }
  }
}
