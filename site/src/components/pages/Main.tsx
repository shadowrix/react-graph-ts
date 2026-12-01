import React from 'react'
import { toast } from 'sonner'

import { Graph } from 'react-graph-ts'
import type {
  ClickArea,
  ClickedButton,
  GraphRef,
  LinkType,
  NodeType,
} from 'react-graph-ts'

import { Label } from '../ui/label'
import { Field } from '../custom-ui/Field'
import { Checkbox } from '../ui/checkbox'
import { Separator } from '../ui/separator'
import { Block } from '../custom-ui/Block'
import { Select } from '../custom-ui/Select'

function createRandomGraph(
  nodeCount: number,
  desiredLinks: number = 6000,
  maxLinksPerPair: number = 5,
) {
  const nodes: NodeType[] = []
  const links: LinkType<{ count: number }>[] = []

  // --- create nodes ---
  for (let i = 0; i < nodeCount; i++) {
    nodes.push({ id: `N${i}` })
  }

  let linkIndex = 1

  const maxNodesLinks = maxLinksPerPair * nodeCount

  const maxLinksCount =
    maxNodesLinks < desiredLinks ? maxNodesLinks : desiredLinks

  // --- generate links until we reach the target count ---
  while (links.length < maxLinksCount) {
    const i = Math.floor(Math.random() * nodeCount)
    const j = Math.floor(Math.random() * nodeCount)

    const source = nodes[i].id
    const target = nodes[j].id

    // number of parallel links between this pair
    const count = Math.ceil(Math.random() * maxLinksPerPair)

    for (let k = 0; k < count && links.length < desiredLinks; k++) {
      links.push({
        id: `${linkIndex++}`,
        source,
        target,
        count,
      })
    }
  }

  return { nodes, links }
}

export function Main() {
  const graphRef = React.useRef<GraphRef>(null)
  const [visibleCounts, setVisibleCounts] = React.useState({
    nodes: 0,
    links: 0,
  })
  const [nodeCount, setNodeCount] = React.useState(1000)
  const [currentNode, setCurrentNode] = React.useState<string>()
  const [linkCount, setLinkCount] = React.useState(3000)
  const [isFixed, setIsFixed] = React.useState(false)
  const [widthByCount, setWidthByCount] = React.useState(false)

  const [colors, setColors] = React.useState({
    background: '#2d313a',
    // background: '#bbbfca',

    node: '#4b5bbe',
    nodeHover: '#ec69b3',
    nodeActive: '#DDB67D',

    link: '#5F74C2',
    linkHover: '#ec69b3',
    linkActive: '#DDB67D',

    nodeLabel: '#D9DBE0',

    particles: '#ff1974',
  })

  const [settings, setSettings] = React.useState({
    linkDistance: 100,
    linkStrength: 0.7,
    linkWidth: 1,

    nodeRadius: 8,
    nodeGap: 8,
    hoveredBorder: 4,

    minZoom: 0.03,
    maxZoom: 8,
    constrainPan: false,

    alphaDecay: 0.05,

    isFixed: false,
    isFixedNodeAfterDrag: true,

    //Particles of link
    particlesSpeed: 0.015,
    particlesSize: 3,
    withParticles: true,

    isDashed: false,
    withNodeLabels: false,
    withLinksArrows: false,
  })

  const { nodes, links } = React.useMemo(() => {
    if (!nodeCount) return { nodes: [], links: [] }
    const { nodes, links } = createRandomGraph(nodeCount, linkCount)
    return { nodes, links }
  }, [nodeCount, linkCount])

  React.useEffect(() => {
    if (!currentNode) return
    const node = nodes.find((node) => node.id === String(currentNode))
    if (node?.x === undefined || node.y === undefined) return
    graphRef.current?.centerAt(node.x, node.y, 4, 800)
  }, [currentNode])

  function handleClick(
    target: NodeType | LinkType | null,
    clickArea: ClickArea,
    clickedButton: ClickedButton,
  ) {
    toast(
      <div className="flex flex-col gap-2 text-[#bbbfca]">
        {target && (
          <span className="text-sm">
            {clickArea === 'link' ? 'Link' : 'Node'} id: {target?.id}
          </span>
        )}
        <span className="text-lg">
          Click area on {clickArea} and button: {clickedButton}
        </span>
      </div>,
      {
        position: 'top-right',
        style: { background: '#000' },
      },
    )
  }

  return (
    <div className="w-full h-full flex gap-4 bg-black">
      <Block className="w-62.5 h-full overflow-auto" label="Graph Controls">
        <div className="flex flex-col gap-1">
          <Field label="Nodes">
            <input
              type="number"
              className="w-full p-2 rounded-md border mb-3 text-white"
              value={nodeCount}
              min={1}
              max={2000}
              onChange={(e) => setNodeCount(Number(e.target.value))}
            />
          </Field>
          <Field label="Links">
            <input
              type="number"
              className="w-full p-2 rounded-md border mb-3 text-white"
              value={linkCount}
              min={0}
              max={5000}
              onChange={(e) => setLinkCount(Number(e.target.value))}
            />
          </Field>
          <Field label={`Node Size (${settings.nodeRadius})`}>
            <input
              type="range"
              min={2}
              max={40}
              value={settings.nodeRadius}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  nodeRadius: Number(e.target.value),
                })
              }
              className="w-full mb-3"
            />
          </Field>
          <Field label={`Link width (${settings.linkWidth})`}>
            <input
              type="range"
              min={1}
              max={10}
              disabled={widthByCount}
              value={settings.linkWidth}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  linkWidth: Number(e.target.value),
                })
              }
              className="w-full mb-3"
            />
          </Field>
          <div className="flex gap-2">
            <Checkbox
              id="widthByCount"
              checked={widthByCount}
              onCheckedChange={(value) => setWidthByCount(value === true)}
            />
            <Label htmlFor="widthByCount">Link width by count</Label>
          </div>
          <div className="flex flex-col gap-3 mt-3">
            <div className="flex flex-col gap-1">
              <div className="text-xl font-bold text-[#bbbfca]">Ref</div>
              <Separator orientation="horizontal" />
            </div>
            <div className="flex gap-2">
              <Field label="Min zoom">
                <input
                  aria-label="Min zoom"
                  type="number"
                  step="0.01"
                  min={0.01}
                  max={settings.maxZoom}
                  value={settings.minZoom}
                  className="w-full rounded-md border p-1 text-white"
                  onChange={(e) => {
                    const minZoom = e.target.valueAsNumber
                    if (minZoom > 0 && minZoom <= settings.maxZoom)
                      setSettings({ ...settings, minZoom })
                  }}
                />
              </Field>
              <Field label="Max zoom">
                <input
                  aria-label="Max zoom"
                  type="number"
                  step="0.01"
                  min={settings.minZoom}
                  value={settings.maxZoom}
                  className="w-full rounded-md border p-1 text-white"
                  onChange={(e) => {
                    const maxZoom = e.target.valueAsNumber
                    if (Number.isFinite(maxZoom) && maxZoom >= settings.minZoom)
                      setSettings({ ...settings, maxZoom })
                  }}
                />
              </Field>
            </div>
            <button
              type="button"
              disabled={!nodes.length}
              className="rounded-md border p-2 text-white disabled:opacity-50"
              onClick={() => graphRef.current?.centerGraph()}
            >
              To the center
            </button>
            <Field label="Zoom to">
              <Select
                value={currentNode}
                items={
                  nodes
                    .slice(nodes.length / 2, nodes.length / 2 + 20)
                    .map((node) => ({ label: node.id, value: node.id })) ?? []
                }
                onChange={(value) => setCurrentNode(value)}
              />
            </Field>
          </div>
          <div className="flex flex-col gap-3 mt-3">
            <div className="flex flex-col gap-1">
              <div className="text-xl font-bold text-[#bbbfca]">Colors</div>
              <Separator orientation="horizontal" />
            </div>
            <div className="flex gap-3">
              <Field label="Node">
                <input
                  type="color"
                  value={colors.node}
                  onChange={(e) =>
                    setColors({ ...colors, node: e.target.value })
                  }
                />
              </Field>
              <Field label="Link">
                <input
                  type="color"
                  value={colors.link}
                  onChange={(e) =>
                    setColors({ ...colors, link: e.target.value })
                  }
                />
              </Field>
            </div>
          </div>
          <div className="flex flex-col gap-5 mt-3">
            <div className="flex flex-col gap-1">
              <div className="text-xl font-bold text-[#bbbfca]">Settings</div>
              <Separator orientation="horizontal" />
            </div>
            <div className="flex flex-col gap-3">
              <Field label={`Minimum node distance (${settings.nodeGap})`}>
                <input
                  aria-label="Minimum node distance"
                  type="range"
                  min={0}
                  max={40}
                  value={settings.nodeGap}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      nodeGap: e.target.valueAsNumber,
                    })
                  }
                  className="w-full mb-3"
                />
              </Field>
              <div className="flex gap-2">
                <Checkbox
                  id="constrainPan"
                  checked={settings.constrainPan}
                  onCheckedChange={(value) =>
                    setSettings({ ...settings, constrainPan: value === true })
                  }
                />
                <Label htmlFor="constrainPan">Constrain camera by nodes</Label>
              </div>
              <div className="flex gap-2">
                <Checkbox
                  id="withNodeLabels"
                  checked={settings.withNodeLabels}
                  onClick={() =>
                    setSettings({
                      ...settings,
                      withNodeLabels: !settings.withNodeLabels,
                    })
                  }
                />
                <Label htmlFor="withNodeLabels">Show Labels</Label>
              </div>
              <div className="flex gap-2">
                <Checkbox
                  id="isFixed"
                  checked={isFixed}
                  onClick={() => setIsFixed((prev) => !prev)}
                />
                <Label htmlFor="isFixed">Fix Nodes</Label>
              </div>
              <div className="flex gap-2">
                <Checkbox
                  id="isFixedNodeAfterDrag"
                  checked={settings.isFixedNodeAfterDrag}
                  onClick={() =>
                    setSettings({
                      ...settings,
                      isFixedNodeAfterDrag: !settings.isFixedNodeAfterDrag,
                    })
                  }
                />
                <Label htmlFor="isFixedNodeAfterDrag">
                  Fix node after drag
                </Label>
              </div>
              <div className="flex gap-2">
                <Checkbox
                  id="withLinksArrows"
                  checked={settings.withLinksArrows}
                  onClick={() =>
                    setSettings({
                      ...settings,
                      withLinksArrows: !settings.withLinksArrows,
                    })
                  }
                />
                <Label htmlFor="withLinksArrows">With arrows</Label>
              </div>
            </div>
          </div>
        </div>
      </Block>

      {/* --- GRAPH PANEL --- */}
      <Block>
        <div className="min-h-0 w-full flex-1 rounded-lg overflow-hidden">
          <Graph
            id="test-graph"
            ref={graphRef}
            nodes={nodes}
            links={links}
            linkWidth={widthByCount ? (link) => link.count : undefined}
            // isFixed={isFixed}
            colors={colors}
            onClick={handleClick}
            onVisibleCountsChange={setVisibleCounts}
            settings={settings}
            // onSelectedNode={handleSelectedNode}
          />
        </div>
        <div
          role="status"
          className="shrink-0 pt-2 text-xs text-white tabular-nums"
        >
          Visible nodes {visibleCounts.nodes.toLocaleString()} · Visible links{' '}
          {visibleCounts.links.toLocaleString()}
        </div>
      </Block>
    </div>
  )
}
