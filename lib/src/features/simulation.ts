import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  ForceCollide,
} from 'd3-force'

import { assignCurves } from '../helpers/links'
import { INITIAL_SETTINGS } from '../state'
import { NodeType } from '../typings'
import { State } from '../typings/state'
import { updateZoomLimits } from './zoom'

export type HandleSimulationParams = {
  state: State
  setIsGraphChange: (isChanged: boolean) => void
}

export function updateSimulationLayout(state: State) {
  const { simulationEngine } = state
  if (!simulationEngine) return

  const { settings } = state.externalState
  const {
    nodeRadius = INITIAL_SETTINGS.nodeRadius,
    nodeGap = INITIAL_SETTINGS.nodeGap,
  } = settings
  const gap =
    Number.isFinite(nodeGap) && nodeGap >= 0
      ? nodeGap
      : INITIAL_SETTINGS.nodeGap
  simulationEngine
    .force<ForceCollide<NodeType>>('collision')
    ?.radius(nodeRadius + gap / 2)

  simulationEngine.alpha(Math.max(0.3, simulationEngine.alpha())).restart()
}

export function handleSimulation({
  state,
  setIsGraphChange,
}: HandleSimulationParams) {
  state.unSubscribeFeatures.handleSimulation?.()
  /** INITIALIZE */
  const canvas = state.canvas!
  const context = canvas.getContext('2d')!
  state.context = context
  let tickCounter = 0

  state.simulationEngine?.stop()
  assignCurves(state.externalState.links)

  state.simulationEngine = forceSimulation(state.externalState.nodes)
    .force(
      'link',
      forceLink(state.externalState.links)
        .id((d) => (d as { id: string }).id)
        .distance(
          state?.externalState?.settings?.linkDistance ??
            INITIAL_SETTINGS.linkDistance,
        )
        .strength(
          state?.externalState?.settings?.linkStrength ??
            INITIAL_SETTINGS.linkStrength,
        ),
    )
    .force('charge', forceManyBody().strength(-200))
    .force(
      'center',
      forceCenter(
        state.externalState.width / 2,
        state.externalState.height / 2,
      ),
    )
    .force('collision', forceCollide())
    .alphaDecay(
      state?.externalState?.settings?.alphaDecay ?? INITIAL_SETTINGS.alphaDecay,
    )
    .on('tick', () => {
      if (state.externalState.settings.constrainPan) updateZoomLimits(state)
      tickCounter++
      if (tickCounter % 6 === 0) {
        setIsGraphChange(true)
      }
    })
    .on('end', () => {
      if (state?.externalState?.settings?.isFixed) {
        state.externalState.nodes.forEach((node) => {
          node.fx = node.fx ?? node.x
          node.fy = node.fy ?? node.y
        })
      }
      setIsGraphChange(true)
    })

  updateSimulationLayout(state)

  return () => {
    state.simulationEngine?.stop()
  }
}
