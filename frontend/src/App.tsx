import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import type { GraphLayoutResponse } from "./types/diagram";
import {
  checkApiHealth,
  LayoutClientError,
  renderDiagram,
} from "./api/layoutClient";
import { DIAGRAM_EXAMPLES } from "./data/examples";
import Navbar, {
  type ApiStatus,
  type AppView,
  type Theme,
} from "./components/Navbar";
import DiagramCanvas from "./components/DiagramCanvas";
import ExamplesGrid from "./components/ExamplesGrid";
import SyntaxCheatsheet from "./components/SyntaxCheatsheet";
import SyntaxErrorBanner from "./components/SyntaxErrorBanner";
import WarningsBanner from "./components/WarningsBanner";
import CodeEditor from "./components/CodeEditor";

const EDITOR_LINE_HEIGHT_PX = 22;
const REQUEST_TIMEOUT_MS = 10_000;
const HEALTH_TIMEOUT_MS = 4_000;
const HEALTH_POLL_INTERVAL_MS = 30_000;
const TIMEOUT_ABORT_REASON = "timeout";

function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

const THEME_STORAGE_KEY = "io-graphengine-theme";

function getInitialTheme(): Theme {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
  } catch {
    // Brak dostępu do localStorage (np. restrykcyjny tryb prywatny)
  }

  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: light)").matches
  ) {
    return "light";
  }

  return "dark";
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>("workspace");
  const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");

  const [source, setSource] = useState("");
  const [status, setStatus] = useState("Gotowe");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [error, setError] = useState<LayoutClientError | null>(null);
  const [diagram, setDiagram] = useState<GraphLayoutResponse | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const healthAbortRef = useRef<AbortController | null>(null);

const checkHealth = useCallback(async () => {
    healthAbortRef.current?.abort();
    const controller = new AbortController();
    healthAbortRef.current = controller;

    const timeoutId = window.setTimeout(() => {
      controller.abort(TIMEOUT_ABORT_REASON);
    }, HEALTH_TIMEOUT_MS);

    try {
      const isHealthy = await checkApiHealth({ signal: controller.signal });
      if (healthAbortRef.current !== controller) {
        return;
      }
      setApiStatus(isHealthy ? "online" : "offline");
    } catch {
      if (controller.signal.aborted) {
        if (
          healthAbortRef.current === controller &&
          controller.signal.reason === TIMEOUT_ABORT_REASON
        ) {
          setApiStatus("offline");
        }
        return;
      }
      if (healthAbortRef.current === controller) {
        setApiStatus("offline");
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (healthAbortRef.current === controller) {
        healthAbortRef.current = null;
      }
    }
  }, []);

  function handleManualHealthCheck() {
    setApiStatus("checking");
    void checkHealth();
  }

  useEffect(() => {
    const initialTimeoutId = window.setTimeout(() => {
      void checkHealth();
    }, 0);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkHealth();
      }
    }, HEALTH_POLL_INTERVAL_MS);

    return () => {
      window.clearTimeout(initialTimeoutId);
      window.clearInterval(intervalId);
      healthAbortRef.current?.abort();
      abortControllerRef.current?.abort();
    };
  }, [checkHealth]);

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

      setApiStatus("online");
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
          setApiStatus("offline");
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
        if (err.kind === "network") {
          setApiStatus("offline");
        }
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
    setActiveView("workspace");
    setSource(normalized);
    void handleGenerate(normalized);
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

  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignoruj błąd zapisu, motyw i tak działa w bieżącej sesji
    }
  }, [theme]);

  function handleToggleTheme() {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }

  return (
    <div className="mainContainer">
      <Navbar
        activeView={activeView}
        onChangeView={setActiveView}
        apiStatus={apiStatus}
        onCheckApiHealth={handleManualHealthCheck}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        examplesCount={DIAGRAM_EXAMPLES.length}
      />

      {activeView === "workspace" && (
        <main className="viewSection">
          <div className="editorNav" aria-label="Akcje edytora">
            <div className="editorNavLeft">
              <span className="editorTitle">Edytor schematu</span>
              <span className="editorStatus">{status}</span>
            </div>

            <div className="editorNavActions">
              <button
                type="button"
                className="secondaryBtn"
                onClick={handleClear}
              >
                Wyczyść
              </button>
              <button
                type="button"
                className="primaryBtn"
                disabled={isLoading}
                onClick={() => void handleGenerate()}
              >
                {isLoading ? "Generowanie..." : "Generuj schemat"}
              </button>
            </div>
          </div>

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
        </main>
      )}

      {activeView === "examples" && (
        <main className="viewSection">
          <ExamplesGrid onSelectExample={handleSelectExample} />
        </main>
      )}

      {activeView === "cheatsheet" && (
        <main className="viewSection">
          <SyntaxCheatsheet />
        </main>
      )}
    </div>
  );
}