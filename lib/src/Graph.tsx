import React from 'react'

import {
  LinkColorFn,
  DetectNodeColorFn,
  NodeLabelFn,
  LinkType,
  NodeType,
  OnClickFn,
  LinkLabelFn,
  LinkWidthFn,
  GraphRef,
  OnSelectedNodesFn,
  DrawNodeFn,
  UpdaterFn,
  VisibleCounts,
} from './typings'
import { createGraph } from './features/createGraph'
import { Colors, Settings } from './typings/state'

export type GraphProps<TNode extends object, TLink extends object> = {
  id: string
  // isFixed?: boolean
  settings?: Partial<Settings>
  onClick?: OnClickFn<TNode, TLink>
  onVisibleCountsChange?: (counts: VisibleCounts) => void

  //LINKS
  links: LinkType<TLink, TNode>[]
  colors?: Partial<Colors>
  linkColor?: LinkColorFn<TLink, TNode>
  linkLabel?: LinkLabelFn<TLink, TNode>
  linkWidth?: LinkWidthFn<TLink, TNode>
  //NODES
  nodes: NodeType<TNode>[]
  nodeLabel?: NodeLabelFn<TNode>
  nodeColor?: DetectNodeColorFn<TNode>
  onSelectedNode?: OnSelectedNodesFn<TNode>
  drawNode?: DrawNodeFn<TNode>
}

function GraphComponent<TNode extends object, TLink extends object>(
  props: GraphProps<TNode, TLink>,
  ref: React.ForwardedRef<GraphRef>,
) {
  const graphRef = React.useRef<HTMLCanvasElement | null>(null)
  const graphApiRef = React.useRef<ReturnType<typeof createGraph> | null>(null)
  const [updater, setUpdater] = React.useState<UpdaterFn<TNode, TLink>>()
  // const { refs: state, register } = useRefManager()
  const [sizes, setSizes] = React.useState({
    width: 0,
    height: 0,
  })

  React.useImperativeHandle(
    ref,
    () => ({
      getPointerCoords: (x, y) => graphApiRef.current!.getPointerCoords(x, y),
      zoom: (scale, duration) => graphApiRef.current!.zoom(scale, duration),
      zoomToFit: (duration, padding) =>
        graphApiRef.current?.zoomToFit(duration, padding),
      centerGraph: (duration) => graphApiRef.current?.centerGraph(duration),
      centerAt: (x, y, transform, duration) =>
        graphApiRef.current!.centerAt(x, y, transform, duration),
    }),
    [],
  )

  React.useEffect(() => {
    const graphApi = createGraph<TNode, TLink>({
      id: props.id,
      initialState: {
        colors: props.colors,
        settings: props.settings,
      },
    })
    graphApiRef.current = graphApi
    graphApi.start()
    setUpdater(() => graphApi.updater as UpdaterFn<TNode, TLink>)
    return () => {
      graphApi.unSubscribe()
      graphApiRef.current = null
    }
  }, [])

  React.useEffect(() => {
    updater?.('nodes', props.nodes)
  }, [updater, props.nodes])

  React.useEffect(() => {
    updater?.('links', props.links)
  }, [updater, props.links])

  React.useEffect(() => {
    updater?.('colors', props.colors ?? {})
  }, [updater, props.colors])

  React.useEffect(() => {
    updater?.('settings', props.settings ?? {})
  }, [updater, props.settings])

  /** SIZES */
  React.useEffect(() => {
    const parent = graphRef.current?.parentElement
    if (parent) {
      const resizeObserver = new ResizeObserver(() => {
        const { clientWidth: width, clientHeight: height } = parent
        setSizes((current) =>
          current.width === width && current.height === height
            ? current
            : { width, height },
        )
      })

      resizeObserver.observe(parent)

      return () => {
        resizeObserver.disconnect()
      }
    }
  }, [])

  React.useEffect(() => {
    updater?.('width', sizes.width)
    updater?.('height', sizes.height)
  }, [updater, sizes])

  /** FUNCTIONS */
  React.useEffect(() => {
    updater?.('handlers.onClick', props.onClick)
  }, [updater, props.onClick])

  React.useEffect(() => {
    updater?.('handlers.onSelectedNode', props.onSelectedNode)
  }, [updater, props.onSelectedNode])

  React.useEffect(() => {
    updater?.('handlers.drawNode', props.drawNode)
  }, [updater, props.drawNode])

  React.useEffect(() => {
    updater?.('handlers.nodeLabel', props.nodeLabel)
  }, [updater, props.nodeLabel])

  React.useEffect(() => {
    updater?.('handlers.nodeColor', props.nodeColor)
  }, [updater, props.nodeColor])

  React.useEffect(() => {
    updater?.('handlers.linkColor', props.linkColor)
  }, [updater, props.linkColor])

  React.useEffect(() => {
    updater?.('handlers.linkLabel', props.linkLabel)
  }, [updater, props.linkLabel])

  React.useEffect(() => {
    updater?.('handlers.linkWidth', props.linkWidth)
  }, [updater, props.linkWidth])

  React.useEffect(() => {
    updater?.('handlers.onVisibleCountsChange', props.onVisibleCountsChange)
  }, [updater, props.onVisibleCountsChange])

  // console.log('state updater', updater)
  return (
    <canvas
      id={props.id}
      ref={graphRef}
      // ref={register('canvas')}
      width={sizes.width}
      height={sizes.height}
    />
  )
}

export const Graph = React.forwardRef(GraphComponent) as <
  TNode extends {} = {},
  TLink extends {} = {},
>(
  props: GraphProps<TNode, TLink> & {
    ref?: React.ForwardedRef<GraphRef>
  },
) => ReturnType<typeof GraphComponent>
