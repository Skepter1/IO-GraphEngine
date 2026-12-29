import type {
  DiagramEdge,
  DiagramNode,
  Point,
  GraphLayoutResponse,
} from "../types/diagram";

interface DiagramCanvasProps {
  diagram: GraphLayoutResponse | null;
}

interface PositionedNode {
  node: DiagramNode;
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
  displayLabel: string;
}

interface ComputedEdge {
  key: string;
  label: string;
  points: Point[];
  labelX: number;
  labelY: number;
}

const VIEWBOX_PADDING = 48;
const MIN_VIEWBOX_WIDTH = 420;
const MIN_VIEWBOX_HEIGHT = 280;
const FALLBACK_VERTICAL_GAP = 64;
const MAX_FALLBACK_LABEL_LEN = 34;

function truncateLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 3)}...`;
}

function computeLabelPillWidth(label: string): number {
  return Math.max(28, label.length * 7.2 + 12);
}

function computePolylineMidpoint(points: Point[]): Point {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return points[0];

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

function buildPositionedNodes(
  nodes: DiagramNode[],
  hasLayoutCoords: boolean
): Map<string, PositionedNode> {
  const positioned = new Map<string, PositionedNode>();
  let currentY = 0;

  nodes.forEach((node, index) => {
    const rawLabel = node.label || node.id;

    if (hasLayoutCoords) {
      positioned.set(node.id, {
        node,
        index,
        x: node.x,
        y: node.y,
        width: node.width,
        height: node.height,
        cx: node.x + node.width / 2,
        cy: node.y + node.height / 2,
        displayLabel: rawLabel,
      });
      return;
    }

    const displayLabel = truncateLabel(rawLabel, MAX_FALLBACK_LABEL_LEN);
    const approxTextWidth = displayLabel.length * 8.2;
    const width =
      node.shape === "diamond"
        ? Math.max(node.width, (approxTextWidth + 32) * 1.45)
        : Math.max(node.width, approxTextWidth + 32);
    const height =
      node.shape === "diamond"
        ? Math.max(node.height, 68)
        : Math.max(node.height, 50);

    const x = -width / 2;
    const y = currentY;
    currentY += height + FALLBACK_VERTICAL_GAP;

    positioned.set(node.id, {
      node,
      index,
      x,
      y,
      width,
      height,
      cx: 0,
      cy: y + height / 2,
      displayLabel,
    });
  });

  return positioned;
}

function buildEdges(
  edges: DiagramEdge[],
  positionedNodes: Map<string, PositionedNode>
): ComputedEdge[] {
  let minX = Infinity;
  let maxX = -Infinity;
  for (const pos of positionedNodes.values()) {
    minX = Math.min(minX, pos.x);
    maxX = Math.max(maxX, pos.x + pos.width);
  }

  let rightLane = 0;
  let leftLane = 0;
  let selfLane = 0;

  const result: ComputedEdge[] = [];

  const segmentIntersectsNode = (
    from: Point,
    to: Point,
    pos: PositionedNode
  ): boolean => {
    const segmentMinX = Math.min(from.x, to.x);
    const segmentMaxX = Math.max(from.x, to.x);
    const segmentMinY = Math.min(from.y, to.y);
    const segmentMaxY = Math.max(from.y, to.y);

    return (
      segmentMaxX >= pos.x &&
      segmentMinX <= pos.x + pos.width &&
      segmentMaxY >= pos.y &&
      segmentMinY <= pos.y + pos.height
    );
  };

  edges.forEach((edge, index) => {
    const fromNode = positionedNodes.get(edge.source);
    const toNode = positionedNodes.get(edge.target);
    if (!fromNode || !toNode) return;

    const key = edge.id ?? `${edge.source}-${edge.target}-${index}`;

    const pushEdge = (points: Point[]) => {
      const mid = computePolylineMidpoint(points);
      result.push({
        key,
        label: edge.label,
        points,
        labelX: mid.x,
        labelY: mid.y,
      });
    };

    const pathCollides = (points: Point[]): boolean => {
      for (let pointIndex = 0; pointIndex < points.length - 1; pointIndex += 1) {
        for (const pos of positionedNodes.values()) {
          if (pos.node.id === fromNode.node.id || pos.node.id === toNode.node.id) {
            continue;
          }
          if (
            segmentIntersectsNode(points[pointIndex], points[pointIndex + 1], pos)
          ) {
            return true;
          }
        }
      }
      return false;
    };

    if (edge.points.length >= 2) {
      pushEdge(edge.points);
      return;
    }

    if (fromNode.node.id === toNode.node.id) {
      const railX = maxX + 48 + selfLane * 36;
      selfLane += 1;
      pushEdge([
        { x: fromNode.x + fromNode.width, y: fromNode.cy - 10 },
        { x: railX, y: fromNode.cy - 24 },
        { x: railX, y: fromNode.cy + 24 },
        { x: fromNode.x + fromNode.width, y: fromNode.cy + 10 },
      ]);
      return;
    }

    const layerDelta = toNode.node.layer - fromNode.node.layer;
    if (Math.abs(layerDelta) === 1) {
      const startY = layerDelta > 0 ? fromNode.y + fromNode.height : fromNode.y;
      const endY = layerDelta > 0 ? toNode.y : toNode.y + toNode.height;
      const points: Point[] = [
        { x: fromNode.cx, y: startY },
        { x: toNode.cx, y: endY },
      ];

      if (!pathCollides(points)) {
        pushEdge(points);
        return;
      }
    }

    const buildOuterPoints = (goRight: boolean, lane: number): Point[] => {
      const railX = goRight
        ? maxX + 48 + lane * 36
        : minX - 48 - lane * 36;
      const startX = goRight ? fromNode.x + fromNode.width : fromNode.x;
      const endX = goRight ? toNode.x + toNode.width : toNode.x;

      return [
        { x: startX, y: fromNode.cy },
        { x: railX, y: fromNode.cy },
        { x: railX, y: toNode.cy },
        { x: endX, y: toNode.cy },
      ];
    };

    const preferredGoRight = toNode.index > fromNode.index;
    const preferredLane = preferredGoRight ? rightLane++ : leftLane++;
    const preferredPoints = buildOuterPoints(preferredGoRight, preferredLane);

    if (!pathCollides(preferredPoints)) {
      pushEdge(preferredPoints);
      return;
    }

    const alternateGoRight = !preferredGoRight;
    const alternateLane = alternateGoRight ? rightLane++ : leftLane++;
    pushEdge(buildOuterPoints(alternateGoRight, alternateLane));
  });

  return result;
}

function computeViewBox(
  positionedNodes: Map<string, PositionedNode>,
  edges: ComputedEdge[]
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

  const rawWidth = maxX - minX + VIEWBOX_PADDING * 2;
  const rawHeight = maxY - minY + VIEWBOX_PADDING * 2;

  const width = Math.max(rawWidth, MIN_VIEWBOX_WIDTH);
  const height = Math.max(rawHeight, MIN_VIEWBOX_HEIGHT);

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

  const positionedNodes = buildPositionedNodes(diagram.nodes, hasLayoutCoords);
  const computedEdges = buildEdges(diagram.edges, positionedNodes);
  const viewBox = computeViewBox(positionedNodes, computedEdges);

  function renderNodeShape(pos: PositionedNode) {
    switch (pos.node.shape) {
      case "circle":
        return (
          <ellipse
            cx={pos.cx}
            cy={pos.cy}
            rx={pos.width / 2}
            ry={pos.height / 2}
            fill="#1b2b44"
            stroke="#60a5fa"
            strokeWidth={2}
          />
        );
      case "diamond":
        return (
          <polygon
            points={`${pos.cx},${pos.y} ${pos.x + pos.width},${pos.cy} ${pos.cx},${pos.y + pos.height} ${pos.x},${pos.cy}`}
            fill="#1b2b44"
            stroke="#60a5fa"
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
            fill="#1b2b44"
            stroke="#60a5fa"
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
          <polygon points="0 0, 10 3.5, 0 7" fill="#cbd5e1" />
        </marker>
      </defs>

      {computedEdges.map((edge) => {
        const polylinePoints = edge.points
          .map((pt) => `${pt.x},${pt.y}`)
          .join(" ");
        const pillWidth = edge.label ? computeLabelPillWidth(edge.label) : 0;

        return (
          <g key={edge.key}>
            <polyline
              points={polylinePoints}
              fill="none"
              stroke="#cbd5e1"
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
                  fill="#0f172a"
                />
                <text
                  x={edge.labelX}
                  y={edge.labelY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#e2e8f0"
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
        const fullLabel = node.label || node.id;

        return (
          <g key={node.id}>
            {pos.displayLabel !== fullLabel && <title>{fullLabel}</title>}
            {renderNodeShape(pos)}

            <text
              x={pos.cx}
              y={pos.cy}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#f3f4f6"
              fontSize={14}
              fontFamily="system-ui, sans-serif"
            >
              {pos.displayLabel}
            </text>
          </g>
        );
      })}
    </svg>
  );
}