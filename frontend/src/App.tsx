import { useState } from "react";

interface InputNode {
  id: string;
  label: string;
}

interface InputEdge {
  from: string;
  to: string;
}

interface DiagramPayload {
  nodes: InputNode[];
  edges: InputEdge[];
}

interface PositionedNode extends InputNode {
  x: number;
  y: number;
}

interface DiagramResponse {
  summary: {
    nodesCount: number;
    edgesCount: number;
  };
  nodes: PositionedNode[];
  edges: InputEdge[];
}

const initialPayload: DiagramPayload = {
  nodes: [
    { id: "a", label: "Start" },
    { id: "b", label: "Przetwarzanie" },
    { id: "c", label: "Koniec" },
  ],
  edges: [
    { from: "a", to: "b" },
    { from: "b", to: "c" },
  ],
};

const NODE_WIDTH = 120;
const NODE_HEIGHT = 50;

export default function App() {
  const [rawJson, setRawJson] = useState<string>(
    JSON.stringify(initialPayload, null, 2)
  );
  const [result, setResult] = useState<DiagramResponse | null>(null);
  const [error, setError] = useState<string>("");

  async function handleSend() {
    setError("");
    try {
      const parsed: DiagramPayload = JSON.parse(rawJson);

      const response = await fetch("http://127.0.0.1:5000/api/diagram", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(parsed),
      });

      if (!response.ok) {
        throw new Error(`Błąd serwera: ${response.status}`);
      }

      const data: DiagramResponse = await response.json();
      setResult(data);
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Nie udało się wysłać danych");
      }
    }
  }

  return (
    <div style={{ padding: 24, fontFamily: "sans-serif", maxWidth: 800 }}>
      <h2>Szablon startowy: React (TS) + Flask + SVG</h2>

      <textarea
        rows={12}
        style={{ width: "100%", fontFamily: "monospace" }}
        value={rawJson}
        onChange={(e) => setRawJson(e.target.value)}
      />

      <button onClick={handleSend} style={{ marginTop: 12, padding: "8px 16px" }}>
        Wyślij i wygeneruj diagram
      </button>

      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {result && (
        <div style={{ marginTop: 20 }}>
          <p>
            Węzły: <strong>{result.summary.nodesCount}</strong> | Połączenia:{" "}
            <strong>{result.summary.edgesCount}</strong>
          </p>

          <svg
            width="100%"
            height="250"
            style={{
              border: "1px solid #ccc",
              background: "#fafafa",
              borderRadius: 6,
            }}
          >
            {result.edges.map((edge, idx) => {
              const sourceNode = result.nodes.find((n) => n.id === edge.from);
              const targetNode = result.nodes.find((n) => n.id === edge.to);

              if (!sourceNode || !targetNode) return null;

              return (
                <line
                  key={idx}
                  x1={sourceNode.x + NODE_WIDTH / 2}
                  y1={sourceNode.y + NODE_HEIGHT / 2}
                  x2={targetNode.x + NODE_WIDTH / 2}
                  y2={targetNode.y + NODE_HEIGHT / 2}
                  stroke="#555"
                  strokeWidth="2"
                />
              );
            })}

            {result.nodes.map((node) => (
              <g key={node.id}>
                <rect
                  x={node.x}
                  y={node.y}
                  width={NODE_WIDTH}
                  height={NODE_HEIGHT}
                  rx={8}
                  fill="#ffffff"
                  stroke="#2563eb"
                  strokeWidth="2"
                />
                <text
                  x={node.x + NODE_WIDTH / 2}
                  y={node.y + NODE_HEIGHT / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="14"
                  fill="#1e293b"
                >
                  {node.label}
                </text>
              </g>
            ))}
          </svg>

          <details style={{ marginTop: 16 }}>
            <summary style={{ cursor: "pointer" }}>
              Pokaż surowy JSON z Pythona
            </summary>
            <pre style={{ background: "#f4f4f4", padding: 12 }}>
              {JSON.stringify(result, null, 2)}
            </pre>
          </details>
        </div>
      )}
    </div>
  );
}