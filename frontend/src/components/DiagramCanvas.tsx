import type { GraphLayoutResponse } from "../types/diagram";

interface DiagramCanvasProps {
  diagram: GraphLayoutResponse | null;
}

export default function DiagramCanvas({ diagram }: DiagramCanvasProps) {
  if (!diagram || diagram.nodes.length === 0) {
    return <span>Wpisz opis diagramu i kliknij Generuj schemat</span>;
  }

  const hasLayoutCoords = diagram.nodes.some(
    (node) => node.x !== 0 || node.y !== 0
  );

  return (
    <svg width="100%" height="100%" viewBox="0 0 800 600">
      {diagram.nodes.map((node, index) => {
        const x = hasLayoutCoords ? node.x : 120;
        const y = hasLayoutCoords ? node.y : 40 + index * 100;

        return (
          <g key={node.id}>
            <rect
              x={x}
              y={y}
              width={node.width}
              height={node.height}
              rx={6}
              fill="#1b2b44"
              stroke="#60a5fa"
              strokeWidth={2}
            />
            <text
              x={x + node.width / 2}
              y={y + node.height / 2}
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