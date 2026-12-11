import type {
  ApiErrorResponse,
  GraphLayoutResponse,
  RenderRequest,
} from "../types/diagram";

export type LayoutErrorKind = "syntax" | "network" | "server" | "http";

const API_BASE_URL = "http://127.0.0.1:5000";

export class LayoutClientError extends Error {
  public readonly statusCode?: number;
  public readonly line?: number;
  public readonly details?: unknown;
  public readonly kind?: LayoutErrorKind;

  constructor(
    message: string,
    kind?: LayoutErrorKind,
    statusCode?: number,
    line?: number,
    details?: unknown
  ) {
    super(message);

    this.name = "LayoutClientError";
    this.kind = kind;
    this.statusCode = statusCode;
    this.line = line;
    this.details = details;

    Object.setPrototypeOf(this, LayoutClientError.prototype);
  }

  get isSyntaxError(): boolean {
    return this.kind === "syntax";
  }
}

export async function renderDiagram(code: string): Promise<GraphLayoutResponse> {
  if (code.trim().length === 0) {
    throw new LayoutClientError("Kod diagramu jest pusty.", "syntax");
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
    });
  } catch {
    throw new LayoutClientError(
      "Nie udało się połączyć z serwerem backendu.",
      "network"
    );
  }

  if (!response.ok) {
    const errorBody = (await response
      .json()
      .catch(() => null)) as Partial<ApiErrorResponse> | null;

    const rawError =
      typeof errorBody?.error === "string" ? errorBody.error.trim() : "";
    const line =
      typeof errorBody?.line === "number" ? errorBody.line : undefined;

    if (response.status === 422) {
      const message =
        rawError.length > 0
          ? `Błąd składni: ${rawError}`
          : "Błąd składni w kodzie diagramu.";
      throw new LayoutClientError(
        message,
        "syntax",
        response.status,
        line,
        errorBody
      );
    }

    if (response.status >= 500) {
      const message =
        rawError.length > 0
          ? `Błąd serwera: ${rawError}`
          : `Błąd serwera (HTTP ${response.status}).`;
      throw new LayoutClientError(
        message,
        "server",
        response.status,
        line,
        errorBody
      );
    }

    const message =
      rawError.length > 0
        ? `Błąd żądania: ${rawError}`
        : `Błąd HTTP ${response.status}.`;
    throw new LayoutClientError(
      message,
      "http",
      response.status,
      line,
      errorBody
    );
  }

  const graph: GraphLayoutResponse = await response.json();
  return graph;
}