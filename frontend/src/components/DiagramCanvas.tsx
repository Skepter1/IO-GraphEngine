import type { DiagramNode, GraphLayoutResponse } from "../types/diagram";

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

export default function DiagramCanvas({ diagram }: DiagramCanvasProps) {
  if (!diagram || diagram.nodes.length === 0) {
    return <span>Wpisz opis diagramu i kliknij Generuj schemat</span>;
  }

  const hasLayoutCoords = diagram.nodes.some(
    (node) => node.x !== 0 || node.y !== 0
  );

  const positionedNodes = new Map<string, PositionedNode>();

  diagram.nodes.forEach((node, index) => {
    const x = hasLayoutCoords ? node.x : 120;
    const y = hasLayoutCoords ? node.y : 40 + index * 100;

    positionedNodes.set(node.id, {
      node,
      x,
      y,
      width: node.width,
      height: node.height,
      cx: x + node.width / 2,
      cy: y + node.height / 2,
    });
  });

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
    <svg width="100%" height="100%" viewBox="0 0 800 600">
      <defs>
        <marker
          id="arrowhead"
          markerWidth="10"
          markerHeight="7"
          refX="9"
          refY="3.5"
          orient="auto"
        >
          <polygon points="0 0, 10 3.5, 0 7" fill="#f3f4f6" />
        </marker>
      </defs>

      {diagram.edges.map((edge, index) => {
        const fromNode = positionedNodes.get(edge.source);
        const toNode = positionedNodes.get(edge.target);

        if (!fromNode || !toNode) return null;

        const hasPolyline = edge.points.length >= 2;
        const polylinePoints = edge.points
          .map((pt) => `${pt.x},${pt.y}`)
          .join(" ");

        const labelX = hasPolyline
          ? edge.points[Math.floor(edge.points.length / 2)].x
          : (fromNode.cx + toNode.cx) / 2;
        const labelY = hasPolyline
          ? edge.points[Math.floor(edge.points.length / 2)].y - 8
          : (fromNode.cy + toNode.cy) / 2 - 8;

        const isTargetBelow = toNode.cy >= fromNode.cy;
        const fallbackEndY = isTargetBelow ? toNode.y : toNode.y + toNode.height;

        return (
          <g key={`${edge.source}-${edge.target}-${index}`}>
            {hasPolyline ? (
              <polyline
                points={polylinePoints}
                fill="none"
                stroke="#f3f4f6"
                strokeWidth={2}
                markerEnd="url(#arrowhead)"
              />
            ) : (
              <line
                x1={fromNode.cx}
                y1={fromNode.cy}
                x2={toNode.cx}
                y2={fallbackEndY}
                stroke="#f3f4f6"
                strokeWidth={2}
                markerEnd="url(#arrowhead)"
              />
            )}

            {edge.label && (
              <text
                x={labelX}
                y={labelY}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#cbd5e1"
                fontSize={12}
                fontFamily="system-ui, sans-serif"
              >
                {edge.label}
              </text>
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
              fill="#f3f4f6"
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