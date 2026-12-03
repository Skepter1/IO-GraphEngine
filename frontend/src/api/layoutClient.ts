import type {
  ApiErrorResponse,
  GraphLayoutResponse,
  RenderRequest,
} from "../types/diagram";

const API_BASE_URL = "http://127.0.0.1:5000";

export class LayoutClientError extends Error {
  public readonly statusCode?: number;
  public readonly line?: number;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode?: number,
    line?: number,
    details?: unknown
  ) {
    super(message);

    this.name = "LayoutClientError";
    this.statusCode = statusCode;
    this.line = line;
    this.details = details;

    Object.setPrototypeOf(this, LayoutClientError.prototype);
  }
}

export async function renderDiagram(code: string): Promise<GraphLayoutResponse> {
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
      "Nie udało się połączyć z serwerem backendu. Sprawdź, czy Flask działa."
    );
  }

  if (!response.ok) {
    const errorBody = (await response
      .json()
      .catch(() => null)) as ApiErrorResponse | null;

    const message =
      errorBody?.error ?? `Błąd serwera (HTTP ${response.status}).`;

    throw new LayoutClientError(
      message,
      response.status,
      errorBody?.line,
      errorBody
    );
  }

  const graph: GraphLayoutResponse = await response.json();
  return graph;
}