export type Shape = "rect" | "circle" | "diamond";

export interface Point {
  x: number;
  y: number;
}

export interface DiagramNode {
  id: string;
  label: string;
  shape: Shape;
  x: number;
  y: number;
  width: number;
  height: number;
  layer: number;
}

export interface DiagramEdge {
  source: string;
  target: string;
  label: string;
  points: Point[];
}

export interface DiagramExample {
    id: number,
    name: string,
    code: string
}

export interface RenderRequest {
  code: string;
}

export interface GraphLayoutResponse {
  has_cycle: boolean;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  warnings?: DiagramWarning[];
}

export interface DiagramWarning {
  code: string;
  message: string;
  line?: number;
  node_id?: string | null;
}

export interface ApiValidationErrorItem {
  code?: string;
  message: string;
  line?: number;
  column?: number;
  node_id?: string | null;
}

export interface ApiErrorResponse {
  error: string;
  line?: number;
  column?: number;
  code?: string;
  errors?: ApiValidationErrorItem[];
}