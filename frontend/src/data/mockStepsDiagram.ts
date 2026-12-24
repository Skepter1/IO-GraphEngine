import type { GraphLayoutResponse } from "../types/diagram";

export const MOCK_STEPS_DIAGRAM: GraphLayoutResponse = {
  has_cycle: true,
  nodes: [
    {
      id: "start",
      label: "Start",
      shape: "circle",
      x: 160,
      y: 40,
      width: 120,
      height: 50,
      layer: 0,
    },
    {
      id: "check",
      label: "Warunek?",
      shape: "diamond",
      x: 160,
      y: 150,
      width: 120,
      height: 60,
      layer: 1,
    },
    {
      id: "done",
      label: "Koniec",
      shape: "rect",
      x: 160,
      y: 270,
      width: 120,
      height: 50,
      layer: 2,
    },
  ],
  edges: [
    {
      id: "start->check:dalej",
      source: "start",
      target: "check",
      label: "dalej",
      points: [
        { x: 220, y: 90 },
        { x: 220, y: 150 },
      ],
    },
    {
      id: "check->done:tak",
      source: "check",
      target: "done",
      label: "tak",
      points: [
        { x: 220, y: 210 },
        { x: 220, y: 270 },
      ],
    },
    {
      id: "check->start:ponów",
      source: "check",
      target: "start",
      label: "ponów",
      points: [
        { x: 160, y: 180 },
        { x: 90, y: 180 },
        { x: 90, y: 65 },
        { x: 160, y: 65 },
      ],
    },
  ],
  subgraphs: [
    {
      id: "core",
      label: "Główna pętla",
      node_ids: ["start", "check"],
    },
  ],
  warnings: [
    {
      code: "CYCLE",
      message: "Graf zawiera cykl.",
    },
  ],
  steps: [
    {
      step: 1,
      phase: "subgraph",
      title: "Grupa: Główna pętla",
      description: "Utworzono podgraf grupujący węzły start i check.",
      activeNodeIds: [],
      activeEdgeIds: [],
      activeSubgraphIds: ["core"],
    },
    {
      step: 2,
      phase: "layer",
      title: "Warstwa 0",
      description: "Umieszczono węzeł początkowy Start w warstwie 0.",
      activeNodeIds: ["start"],
      activeEdgeIds: [],
      activeSubgraphIds: [],
      layer: 0,
    },
    {
      step: 3,
      phase: "branch",
      title: "Warstwa 1 — rozgałęzienie",
      description:
        "Poprowadzono krawędź dalej do węzła decyzyjnego Warunek?.",
      activeNodeIds: ["check"],
      activeEdgeIds: ["start->check:dalej"],
      activeSubgraphIds: [],
      layer: 1,
    },
    {
      step: 4,
      phase: "edge",
      title: "Warstwa 2 — gałąź tak",
      description: "Poprowadzono ścieżkę tak do węzła Koniec.",
      activeNodeIds: ["done"],
      activeEdgeIds: ["check->done:tak"],
      activeSubgraphIds: [],
      layer: 2,
    },
    {
      step: 5,
      phase: "cycle",
      title: "Wykryto cykl",
      description:
        "Krawędź ponów wraca do węzła Start — wykryto cykl w grafie.",
      activeNodeIds: ["start"],
      activeEdgeIds: ["check->start:ponów"],
      activeSubgraphIds: [],
    },
    {
      step: 6,
      phase: "complete",
      title: "Układ gotowy",
      description:
        "Zakończono układanie 3 węzłów i 3 krawędzi w 3 warstwach.",
      activeNodeIds: [],
      activeEdgeIds: [],
      activeSubgraphIds: [],
    },
  ],
};