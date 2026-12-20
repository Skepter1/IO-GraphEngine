import { useEffect, useRef, useState } from "react";
import "./App.css";
import type { GraphLayoutResponse } from "./types/diagram";
import { LayoutClientError, renderDiagram } from "./api/layoutClient";
import DiagramCanvas from "./components/DiagramCanvas";
import ExamplesGrid from "./components/ExamplesGrid";
import SyntaxErrorBanner from "./components/SyntaxErrorBanner";
import WarningsBanner from "./components/WarningsBanner";
import CodeEditor from "./components/CodeEditor";

const EDITOR_LINE_HEIGHT_PX = 22;
const REQUEST_TIMEOUT_MS = 10_000;
const TIMEOUT_ABORT_REASON = "timeout";

function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

export default function App() {
  const [source, setSource] = useState("");
  const [status, setStatus] = useState("Gotowe");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [error, setError] = useState<LayoutClientError | null>(null);
  const [diagram, setDiagram] = useState<GraphLayoutResponse | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  async function handleGenerate(codeOverride?: string) {
    const codeToRender = normalizeLineEndings(codeOverride ?? source);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const timeoutId = window.setTimeout(() => {
      controller.abort(TIMEOUT_ABORT_REASON);
    }, REQUEST_TIMEOUT_MS);

    setError(null);
    setIsDirty(false);
    setIsLoading(true);
    setStatus("Generowanie...");

    try {
      const result = await renderDiagram(codeToRender, {
        signal: controller.signal,
      });

      if (abortControllerRef.current !== controller) {
        return;
      }

      setDiagram(result);
      setStatus(
        `Wygenerowano: ${result.nodes.length} węzłów, ${result.edges.length} krawędzi`
      );
    } catch (err) {
      if (controller.signal.aborted) {
        if (
          abortControllerRef.current === controller &&
          controller.signal.reason === TIMEOUT_ABORT_REASON
        ) {
          setDiagram(null);
          setIsDirty(false);
          setStatus("Przekroczono czas");
          setError(
            new LayoutClientError(
              `Przekroczono czas oczekiwania na odpowiedź serwera (${REQUEST_TIMEOUT_MS / 1000} s).`,
              "network"
            )
          );
        }
        return;
      }

      if (abortControllerRef.current !== controller) {
        return;
      }

      setDiagram(null);
      setIsDirty(false);

      if (err instanceof LayoutClientError) {
        setError(err);
        setStatus(err.code === "EMPTY_INPUT" ? "Brak kodu" : "Błąd");
      } else {
        setError(
          new LayoutClientError(
            "Wystąpił nieoczekiwany błąd podczas generowania.",
            "http"
          )
        );
        setStatus("Błąd");
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsLoading(false);
      }
    }
  }

  function handleSourceChange(nextCode: string) {
    const normalized = normalizeLineEndings(nextCode);
    setSource(normalized);
    setIsDirty(true);

    if (error) {
      setError(null);
    }

    if (!isLoading) {
      setStatus(
        normalized.trim().length === 0 && !diagram
          ? "Gotowe"
          : "Niezapisane zmiany"
      );
    }
  }

  function handleClear() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;

    setSource("");
    setError(null);
    setDiagram(null);
    setIsDirty(false);
    setIsLoading(false);
    setStatus("Wyczyszczono");
  }

  function handleSelectExample(code: string) {
    const normalized = normalizeLineEndings(code);
    setSource(normalized);
    handleGenerate(normalized);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleJumpToLine(line: number, column?: number) {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const lines = normalizeLineEndings(source).split("\n");
    const targetIndex = Math.max(0, Math.min(line - 1, lines.length - 1));
    const targetLineText = lines[targetIndex];

    let startOffset = 0;
    for (let i = 0; i < targetIndex; i++) {
      startOffset += lines[i].length + 1;
    }

    textarea.focus();

    if (column !== undefined && Number.isFinite(column) && column >= 1) {
      const colOffset = Math.min(
        Math.floor(column) - 1,
        targetLineText.length
      );
      const cursorPos = startOffset + colOffset;
      textarea.setSelectionRange(cursorPos, cursorPos);
    } else {
      const endOffset = startOffset + targetLineText.length;
      textarea.setSelectionRange(startOffset, endOffset);
    }

    const targetScrollTop = Math.max(
      0,
      targetIndex * EDITOR_LINE_HEIGHT_PX -
        textarea.clientHeight / 2 +
        EDITOR_LINE_HEIGHT_PX
    );
    textarea.scrollTop = targetScrollTop;
  }

  const errorLines: number[] = error
    ? error.errors.length > 0
      ? error.errors
          .map((item) => item.line)
          .filter((line): line is number => line !== undefined)
      : error.line !== undefined
        ? [error.line]
        : []
    : [];

  const warnings = diagram?.warnings ?? [];
  const warningLines: number[] = isDirty
    ? []
    : warnings
        .map((warning) => warning.line)
        .filter((line): line is number => line !== undefined);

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
            onClick={handleClear}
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

      <SyntaxErrorBanner error={error} onJumpToLine={handleJumpToLine} />
      <WarningsBanner
        warnings={warnings}
        onJumpToLine={isDirty ? undefined : handleJumpToLine}
        isStale={isDirty}
      />

      <div className="panelsRow">
        <div className="textContainer">
          <CodeEditor
            value={source}
            onChange={handleSourceChange}
            errorLines={errorLines}
            warningLines={warningLines}
            disabled={isLoading}
            textareaRef={textareaRef}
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