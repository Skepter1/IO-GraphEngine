import { useState } from "react";
import "./App.css";
import type { GraphLayoutResponse } from "./types/diagram";
import { LayoutClientError, renderDiagram } from "./api/layoutClient";
import DiagramCanvas from "./components/DiagramCanvas";
import ExamplesGrid from "./components/ExamplesGrid";

export default function App() {
  const [source, setSource] = useState("");
  const [status, setStatus] = useState("Gotowe");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<LayoutClientError | null>(null);
  const [diagram, setDiagram] = useState<GraphLayoutResponse | null>(null);

  async function handleGenerate(codeOverride?: string) {
    const codeToRender = codeOverride ?? source;

    setError(null);
    setIsLoading(true);
    setStatus("Generowanie...");

    try {
      const result = await renderDiagram(codeToRender);
      setDiagram(result);
      setStatus(
        `Wygenerowano: ${result.nodes.length} węzłów, ${result.edges.length} krawędzi`
      );
    } catch (err) {
      setDiagram(null);
      setStatus("Błąd");

      if (err instanceof LayoutClientError) {
        setError(err);
      } else {
        setError(
          new LayoutClientError(
            "Wystąpił nieoczekiwany błąd podczas generowania.",
            "http"
          )
        );
      }
    } finally {
      setIsLoading(false);
    }
  }

  function handleSourceChange(nextCode: string) {
    setSource(nextCode);
    if (error) {
      setError(null);
    }
  }

  function handleClear() {
    setSource("");
    setError(null);
    setDiagram(null);
    setStatus("Wyczyszczono");
  }

  function handleSelectExample(code: string) {
    setSource(code);
    handleGenerate(code);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="mainContainer">
      <nav className="editorNav" aria-label="Nawigacja edytora">
        <div className="editorNavLeft">
          <span className="editorTitle">Edytor schematu</span>
          <span className="editorStatus">{status}</span>
        </div>

        <div className="editorNavActions">
          <button
            type="button"
            className="secondaryBtn"
            disabled={isLoading}
            onClick={() => handleClear()}
          >
            Wyczyść
          </button>
          <button
            type="button"
            className="primaryBtn"
            disabled={isLoading}
            onClick={() => handleGenerate()}
          >
            {isLoading ? "Generowanie..." : "Generuj schemat"}
          </button>
        </div>
      </nav>

      {error && (
        <div className="errorBanner" role="alert">
          {error.line !== undefined
            ? `Linia ${error.line}: ${error.message}`
            : error.message}
        </div>
      )}

      <div className="panelsRow">
        <div className="textContainer">
          <textarea
            value={source}
            onChange={(e) => handleSourceChange(e.target.value)}
            placeholder="Wpisz opis diagramu, np. A -> B"
            disabled={isLoading}
          />
        </div>
        <div className="svgContainer">
          <DiagramCanvas diagram={diagram} />
        </div>
      </div>

      <ExamplesGrid onSelectExample={handleSelectExample} />
    </div>
  );
}