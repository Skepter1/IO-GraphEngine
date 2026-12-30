import type {
  ApiErrorResponse,
  ApiValidationErrorItem,
  DiagramWarning,
  GraphLayoutResponse,
  GraphSubgraph,
  RenderRequest,
} from "../types/diagram";

export type LayoutErrorKind = "syntax" | "network" | "server" | "http";

export interface LayoutErrorOptions {
  column?: number;
  code?: string;
  errors?: ApiValidationErrorItem[];
}

export interface RenderDiagramOptions {
  signal?: AbortSignal;
}

const API_BASE_URL = "http://127.0.0.1:5000";

export class LayoutClientError extends Error {
  public readonly statusCode?: number;
  public readonly line?: number;
  public readonly column?: number;
  public readonly code?: string;
  public readonly errors: ApiValidationErrorItem[];
  public readonly details?: unknown;
  public readonly kind?: LayoutErrorKind;

  constructor(
    message: string,
    kind?: LayoutErrorKind,
    statusCode?: number,
    line?: number,
    details?: unknown,
    options?: LayoutErrorOptions
  ) {
    super(message);

    this.name = "LayoutClientError";
    this.kind = kind;
    this.statusCode = statusCode;
    this.line = line;
    this.column = options?.column;
    this.code = options?.code;
    this.errors = options?.errors ?? [];
    this.details = details;

    Object.setPrototypeOf(this, LayoutClientError.prototype);
  }

  get isSyntaxError(): boolean {
    return this.kind === "syntax";
  }
}

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  return (
    Boolean(signal?.aborted) ||
    (err instanceof DOMException && err.name === "AbortError")
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readFiniteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function normalizeErrorItem(raw: unknown): ApiValidationErrorItem | null {
  if (!isRecord(raw)) return null;

  const message = readNonEmptyString(raw.message);
  if (!message) return null;

  const line = readFiniteNumber(raw.line);
  const column = readFiniteNumber(raw.column);
  const code = readNonEmptyString(raw.code);
  const nodeId =
    typeof raw.node_id === "string"
      ? raw.node_id
      : raw.node_id === null
        ? null
        : undefined;

  return {
    message,
    ...(line !== undefined ? { line } : {}),
    ...(column !== undefined ? { column } : {}),
    ...(code !== undefined ? { code } : {}),
    ...(nodeId !== undefined ? { node_id: nodeId } : {}),
  };
}

function extractValidationErrors(
  errorBody: Partial<ApiErrorResponse> | null
): ApiValidationErrorItem[] {
  if (!errorBody) return [];

  if (Array.isArray(errorBody.errors)) {
    const parsedItems = errorBody.errors
      .map(normalizeErrorItem)
      .filter((item): item is ApiValidationErrorItem => item !== null);

    if (parsedItems.length > 0) {
      return parsedItems;
    }
  }

  const fallbackMessage = readNonEmptyString(errorBody.error);
  if (!fallbackMessage) return [];

  const line = readFiniteNumber(errorBody.line);
  const column = readFiniteNumber(errorBody.column);
  const code = readNonEmptyString(errorBody.code);

  return [
    {
      message: fallbackMessage,
      ...(line !== undefined ? { line } : {}),
      ...(column !== undefined ? { column } : {}),
      ...(code !== undefined ? { code } : {}),
    },
  ];
}

function extractWarnings(rawWarnings: unknown): DiagramWarning[] {
  if (!Array.isArray(rawWarnings)) return [];

  const result: DiagramWarning[] = [];
  for (const raw of rawWarnings) {
    if (!isRecord(raw)) continue;

    const code = readNonEmptyString(raw.code);
    const message = readNonEmptyString(raw.message);
    if (!code || !message) continue;

    const line = readFiniteNumber(raw.line);
    const nodeId =
      typeof raw.node_id === "string"
        ? raw.node_id
        : raw.node_id === null
          ? null
          : undefined;

    result.push({
      code,
      message,
      ...(line !== undefined ? { line } : {}),
      ...(nodeId !== undefined ? { node_id: nodeId } : {}),
    });
  }

  return result;
}

function extractSubgraphs(rawSubgraphs: unknown): GraphSubgraph[] {
  if (!Array.isArray(rawSubgraphs)) return [];

  const result: GraphSubgraph[] = [];
  for (const raw of rawSubgraphs) {
    if (!isRecord(raw)) continue;

    const id = readNonEmptyString(raw.id);
    if (!id) continue;

    // Subgraph.label dopuszcza pusty ciąg znaków w models.py
    const label = typeof raw.label === "string" ? raw.label : "";
    const nodeIds = Array.isArray(raw.node_ids)
      ? raw.node_ids.filter((item): item is string => typeof item === "string")
      : [];

    result.push({
      id,
      label,
      node_ids: nodeIds,
    });
  }

  return result;
}

function isValidGraphLayout(value: unknown): value is GraphLayoutResponse {
  if (!isRecord(value)) return false;
  return Array.isArray(value.nodes) && Array.isArray(value.edges);
}

export async function renderDiagram(
  code: string,
  options?: RenderDiagramOptions
): Promise<GraphLayoutResponse> {
  if (code.trim().length === 0) {
    throw new LayoutClientError(
      "Kod diagramu jest pusty.",
      "syntax",
      undefined,
      undefined,
      undefined,
      {
        code: "EMPTY_INPUT",
        errors: [
          {
            message: "Kod diagramu jest pusty.",
            code: "EMPTY_INPUT",
          },
        ],
      }
    );
  }

  let response: Response;

  try {
    const payload: RenderRequest = { code };
    response = await fetch(`${API_BASE_URL}/api/render`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: options?.signal,
    });
  } catch (err) {
    if (isAbortError(err, options?.signal)) {
      throw err;
    }

    throw new LayoutClientError(
      "Nie udało się połączyć z serwerem backendu.",
      "network"
    );
  }

  if (!response.ok) {
    let rawJson: unknown = null;
    try {
      rawJson = await response.json();
    } catch (err) {
      if (isAbortError(err, options?.signal)) {
        throw err;
      }
    }

    const errorBody = isRecord(rawJson)
      ? (rawJson as Partial<ApiErrorResponse>)
      : null;

    const rawError = readNonEmptyString(errorBody?.error);
    const topLine = readFiniteNumber(errorBody?.line);
    const topColumn = readFiniteNumber(errorBody?.column);
    const topCode = readNonEmptyString(errorBody?.code);

    if (response.status === 422) {
      const errorItems = extractValidationErrors(errorBody);
      const firstError = errorItems[0];

      const message =
        firstError?.message ??
        rawError ??
        "Błąd składni lub walidacji diagramu.";
      const line = firstError?.line ?? topLine;
      const column = firstError?.column ?? topColumn;
      const code = firstError?.code ?? topCode;

      throw new LayoutClientError(
        message,
        "syntax",
        response.status,
        line,
        errorBody,
        {
          column,
          code,
          errors: errorItems,
        }
      );
    }

    if (response.status >= 500) {
      const message = rawError
        ? `Błąd serwera: ${rawError}`
        : `Błąd serwera (HTTP ${response.status}).`;

      throw new LayoutClientError(
        message,
        "server",
        response.status,
        topLine,
        errorBody,
        { column: topColumn, code: topCode }
      );
    }

    const message = rawError
      ? `Błąd żądania: ${rawError}`
      : `Błąd HTTP ${response.status}.`;

    throw new LayoutClientError(
      message,
      "http",
      response.status,
      topLine,
      errorBody,
      { column: topColumn, code: topCode }
    );
  }

  let graph: unknown;
  try {
    graph = await response.json();
  } catch (err) {
    if (isAbortError(err, options?.signal)) {
      throw err;
    }

    throw new LayoutClientError(
      "Serwer zwrócił niepoprawną odpowiedź JSON.",
      "server",
      response.status
    );
  }

  if (!isValidGraphLayout(graph)) {
    throw new LayoutClientError(
      "Serwer zwrócił niepełną strukturę diagramu (brak list nodes lub edges).",
      "server",
      response.status,
      undefined,
      graph
    );
  }

  return {
    ...graph,
    has_cycle: typeof graph.has_cycle === "boolean" ? graph.has_cycle : false,
    subgraphs: extractSubgraphs(graph.subgraphs),
    warnings: extractWarnings(graph.warnings),
  };
}

export async function checkApiHealth(
  options?: RenderDiagramOptions
): Promise<boolean> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/api/health`, {
      method: "GET",
      signal: options?.signal,
    });
  } catch (err) {
    if (isAbortError(err, options?.signal)) {
      throw err;
    }
    return false;
  }

  if (!response.ok) {
    return false;
  }

  try {
    const data: unknown = await response.json();
    return isRecord(data) && data.status === "ok";
  } catch (err) {
    if (isAbortError(err, options?.signal)) {
      throw err;
    }
    return false;
  }
}