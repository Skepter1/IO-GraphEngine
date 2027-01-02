import type {
  DiagramNode,
  GraphLayoutResponse,
  Point,
} from "../types/diagram";

interface DiagramCanvasProps {
  diagram: GraphLayoutResponse | null;
}

interface PositionedNode {
  node: DiagramNode;
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

interface RoutedEdge {
  key: string;
  label: string;
  points: Point[];
  labelX: number;
  labelY: number;
}

const VIEWBOX_PADDING = 48;
const MIN_VIEWBOX_WIDTH = 420;
const MIN_VIEWBOX_HEIGHT = 280;

function computeLabelPillWidth(label: string): number {
  return Math.max(28, label.length * 7.2 + 12);
}

function computePolylineMidpoint(points: Point[]): Point {
  let totalLength = 0;
  const segments: { from: Point; to: Point; len: number }[] = [];

  for (let i = 0; i < points.length - 1; i++) {
    const from = points[i];
    const to = points[i + 1];
    const len = Math.hypot(to.x - from.x, to.y - from.y);
    segments.push({ from, to, len });
    totalLength += len;
  }

  if (totalLength === 0) return points[0];

  const half = totalLength / 2;
  let walked = 0;

  for (const seg of segments) {
    if (walked + seg.len >= half && seg.len > 0) {
      const t = (half - walked) / seg.len;
      return {
        x: seg.from.x + (seg.to.x - seg.from.x) * t,
        y: seg.from.y + (seg.to.y - seg.from.y) * t,
      };
    }
    walked += seg.len;
  }

  return points[points.length - 1];
}

function computeViewBox(
  positionedNodes: Map<string, PositionedNode>,
  edges: RoutedEdge[]
): string {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const pos of positionedNodes.values()) {
    minX = Math.min(minX, pos.x);
    minY = Math.min(minY, pos.y);
    maxX = Math.max(maxX, pos.x + pos.width);
    maxY = Math.max(maxY, pos.y + pos.height);
  }

  for (const edge of edges) {
    for (const pt of edge.points) {
      minX = Math.min(minX, pt.x);
      minY = Math.min(minY, pt.y);
      maxX = Math.max(maxX, pt.x);
      maxY = Math.max(maxY, pt.y);
    }

    if (edge.label) {
      const halfPill = computeLabelPillWidth(edge.label) / 2;
      minX = Math.min(minX, edge.labelX - halfPill);
      maxX = Math.max(maxX, edge.labelX + halfPill);
      minY = Math.min(minY, edge.labelY - 10);
      maxY = Math.max(maxY, edge.labelY + 10);
    }
  }

  const width = Math.max(maxX - minX + VIEWBOX_PADDING * 2, MIN_VIEWBOX_WIDTH);
  const height = Math.max(
    maxY - minY + VIEWBOX_PADDING * 2,
    MIN_VIEWBOX_HEIGHT
  );

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return `${centerX - width / 2} ${centerY - height / 2} ${width} ${height}`;
}

export default function DiagramCanvas({ diagram }: DiagramCanvasProps) {
  if (!diagram || diagram.nodes.length === 0) {
    return (
      <span className="canvasPlaceholder">
        Wpisz opis diagramu i kliknij Generuj schemat
      </span>
    );
  }

  const hasLayoutCoords = diagram.nodes.some(
    (node) => node.x !== 0 || node.y !== 0
  );

  if (!hasLayoutCoords) {
    const subgraphCount = diagram.subgraphs?.length ?? 0;

    return (
      <div className="canvasPlaceholder">
        <p className="canvasPlaceholderTitle">
          Brak współrzędnych układu z backendu
        </p>
        <p className="canvasPlaceholderMeta">
          Sparsowano: {diagram.nodes.length} węzłów, {diagram.edges.length}{" "}
          krawędzi, {subgraphCount} grup
          {diagram.has_cycle ? " · wykryto cykl" : ""}
        </p>
      </div>
    );
  }

  const positionedNodes = new Map<string, PositionedNode>();

  for (const node of diagram.nodes) {
    positionedNodes.set(node.id, {
      node,
      x: node.x,
      y: node.y,
      width: node.width,
      height: node.height,
      cx: node.x + node.width / 2,
      cy: node.y + node.height / 2,
    });
  }

  const routedEdges: RoutedEdge[] = [];

  diagram.edges.forEach((edge, index) => {
    if (edge.points.length < 2) return;
    if (!positionedNodes.has(edge.source) || !positionedNodes.has(edge.target)) {
      return;
    }

    const mid = computePolylineMidpoint(edge.points);
    routedEdges.push({
      key: edge.id ?? `${edge.source}-${edge.target}-${index}`,
      label: edge.label,
      points: edge.points,
      labelX: mid.x,
      labelY: mid.y,
    });
  });

  const viewBox = computeViewBox(positionedNodes, routedEdges);

  function renderNodeShape(pos: PositionedNode) {
    switch (pos.node.shape) {
      case "circle":
        return (
          <ellipse
            cx={pos.cx}
            cy={pos.cy}
            rx={pos.width / 2}
            ry={pos.height / 2}
            fill="var(--svg-node-fill)"
            stroke="var(--svg-node-stroke)"
            strokeWidth={2}
          />
        );
      case "diamond":
        return (
          <polygon
            points={`${pos.cx},${pos.y} ${pos.x + pos.width},${pos.cy} ${pos.cx},${pos.y + pos.height} ${pos.x},${pos.cy}`}
            fill="var(--svg-node-fill)"
            stroke="var(--svg-node-stroke)"
            strokeWidth={2}
          />
        );
      case "rect":
      default:
        return (
          <rect
            x={pos.x}
            y={pos.y}
            width={pos.width}
            height={pos.height}
            rx={6}
            fill="var(--svg-node-fill)"
            stroke="var(--svg-node-stroke)"
            strokeWidth={2}
          />
        );
    }
  }

  return (
    <svg
      width="100%"
      height="100%"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <marker
          id="arrowhead"
          markerWidth="10"
          markerHeight="7"
          refX="9"
          refY="3.5"
          orient="auto"
        >
          <polygon points="0 0, 10 3.5, 0 7" fill="var(--svg-edge-stroke)" />
        </marker>
      </defs>

      {routedEdges.map((edge) => {
        const polylinePoints = edge.points
          .map((pt) => `${pt.x},${pt.y}`)
          .join(" ");
        const pillWidth = edge.label ? computeLabelPillWidth(edge.label) : 0;

        return (
          <g key={edge.key}>
            <polyline
              points={polylinePoints}
              fill="none"
              stroke="var(--svg-edge-stroke)"
              strokeWidth={2}
              strokeLinejoin="round"
              markerEnd="url(#arrowhead)"
            />

            {edge.label && (
              <g>
                <rect
                  x={edge.labelX - pillWidth / 2}
                  y={edge.labelY - 9}
                  width={pillWidth}
                  height={18}
                  rx={4}
                  fill="var(--svg-edge-label-bg)"
                />
                <text
                  x={edge.labelX}
                  y={edge.labelY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="var(--svg-edge-label-text)"
                  fontSize={12}
                  fontFamily="system-ui, sans-serif"
                >
                  {edge.label}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {diagram.nodes.map((node) => {
        const pos = positionedNodes.get(node.id);
        if (!pos) return null;

        return (
          <g key={node.id}>
            {renderNodeShape(pos)}

            <text
              x={pos.cx}
              y={pos.cy}
              textAnchor="middle"
              dominantBaseline="central"
              fill="var(--svg-node-text)"
              fontSize={14}
              fontFamily="system-ui, sans-serif"
            >
              {node.label || node.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}