export type Shape = "rect" | "circle" | "diamond";

export type ExampleTagTone = "default" | "warning";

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
  id?: string;
  source: string;
  target: string;
  label: string;
  points: Point[];
}

export interface GraphSubgraph {
  id: string;
  label: string;
  node_ids: string[];
}


export interface DiagramExample {
  id: number;
  name: string;
  code: string;
  tag?: string;
  tone?: ExampleTagTone;
}

export interface RenderRequest {
  code: string;
}

export interface GraphLayoutResponse {
  has_cycle: boolean;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  subgraphs?: GraphSubgraph[];
  warnings?: DiagramWarning[];
  steps?: DiagramStep[];
}

export interface DiagramWarning {
  code: string;
  message: string;
  line?: number;
  node_id?: string | null;
}

export type DiagramStepPhase =
  | "subgraph"
  | "node"
  | "layer"
  | "edge"
  | "branch"
  | "cycle"
  | "self_loop"
  | "complete";

export interface DiagramStep {
  step: number;
  phase: DiagramStepPhase;
  title: string;
  description: string;
  activeNodeIds: string[];
  activeEdgeIds: string[];
  activeSubgraphIds: string[];
  layer?: number;
}

export type StepElementStatus = "upcoming" | "active" | "visited";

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