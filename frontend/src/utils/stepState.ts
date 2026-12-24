import type {
  DiagramStep,
  DiagramEdge,
  StepElementStatus,
} from "../types/diagram";

export interface StepPlaybackSnapshot {
  stepIndex: number;
  totalSteps: number;
  currentStep: DiagramStep | null;
  activeNodeIds: Set<string>;
  visitedNodeIds: Set<string>;
  activeEdgeIds: Set<string>;
  visitedEdgeIds: Set<string>;
  activeSubgraphIds: Set<string>;
  visitedSubgraphIds: Set<string>;
}

export function getEdgeId(edge: DiagramEdge): string {
  if (edge.id && edge.id.length > 0) {
    return edge.id;
  }
  return `${edge.source}->${edge.target}:${edge.label}`;
}

export function resolveStepElementStatus(
  id: string,
  activeIds: ReadonlySet<string>,
  visitedIds: ReadonlySet<string>
): StepElementStatus {
  if (activeIds.has(id)) {
    return "active";
  }
  if (visitedIds.has(id)) {
    return "visited";
  }
  return "upcoming";
}

function emptySnapshot(totalSteps = 0): StepPlaybackSnapshot {
  return {
    stepIndex: -1,
    totalSteps,
    currentStep: null,
    activeNodeIds: new Set(),
    visitedNodeIds: new Set(),
    activeEdgeIds: new Set(),
    visitedEdgeIds: new Set(),
    activeSubgraphIds: new Set(),
    visitedSubgraphIds: new Set(),
  };
}

export function computeStepSnapshot(
  steps: readonly DiagramStep[],
  requestedIndex: number
): StepPlaybackSnapshot {
  if (steps.length === 0) {
    return emptySnapshot(0);
  }

  const stepIndex = Math.max(0, Math.min(requestedIndex, steps.length - 1));
  const currentStep = steps[stepIndex];

  const activeNodeIds = new Set(currentStep.activeNodeIds);
  const activeEdgeIds = new Set(currentStep.activeEdgeIds);
  const activeSubgraphIds = new Set(currentStep.activeSubgraphIds);

  const visitedNodeIds = new Set<string>();
  const visitedEdgeIds = new Set<string>();
  const visitedSubgraphIds = new Set<string>();

  for (let i = 0; i < stepIndex; i++) {
    const prev = steps[i];

    for (const id of prev.activeNodeIds) {
      if (!activeNodeIds.has(id)) visitedNodeIds.add(id);
    }
    for (const id of prev.activeEdgeIds) {
      if (!activeEdgeIds.has(id)) visitedEdgeIds.add(id);
    }
    for (const id of prev.activeSubgraphIds) {
      if (!activeSubgraphIds.has(id)) visitedSubgraphIds.add(id);
    }
  }

  return {
    stepIndex,
    totalSteps: steps.length,
    currentStep,
    activeNodeIds,
    visitedNodeIds,
    activeEdgeIds,
    visitedEdgeIds,
    activeSubgraphIds,
    visitedSubgraphIds,
  };
}