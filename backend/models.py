from dataclasses import dataclass, field
from typing import Dict, List, Set, Tuple


ALLOWED_SHAPES = {"rect", "circle", "diamond"}


class ModelValidationError(ValueError):
    """Błąd poprawności danych w modelu grafu."""


def _validate_text(value: str, field_name: str, allow_empty: bool = False) -> None:
    if not isinstance(value, str):
        raise ModelValidationError(f"{field_name} musi być tekstem.")
    if not allow_empty and not value.strip():
        raise ModelValidationError(f"{field_name} nie może być pusty.")


def _validate_id(value: str, field_name: str) -> None:
    _validate_text(value, field_name)
    if any(char.isspace() for char in value):
        raise ModelValidationError(f"{field_name} nie może zawierać białych znaków.")


@dataclass
class Node:
    id: str
    label: str
    shape: str = "rect"  # dozwolone: rect, circle, diamond

    # Współrzędne i wymiary wyliczane przez moduł layoutu (Layout Engine)
    x: float = 0.0
    y: float = 0.0
    width: float = 120.0
    height: float = 50.0
    layer: int = 0

    def __post_init__(self) -> None:
        _validate_id(self.id, "Node.id")
        _validate_text(self.label, "Node.label", allow_empty=True)
        if not isinstance(self.shape, str) or self.shape not in ALLOWED_SHAPES:
            allowed = ", ".join(sorted(ALLOWED_SHAPES))
            raise ModelValidationError(
                f"Nieznany kształt '{self.shape}'. Dozwolone: {allowed}."
            )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "label": self.label,
            "shape": self.shape,
            "x": self.x,
            "y": self.y,
            "width": self.width,
            "height": self.height,
            "layer": self.layer,
        }


@dataclass
class Edge:
    source: str
    target: str
    label: str = ""

    # Lista punktów załamania (x, y) wyznaczana przez moduł trasowania (Edge Router)
    points: List[Tuple[float, float]] = field(default_factory=list)

    @property
    def id(self) -> str:
        return f"{self.source}->{self.target}:{self.label}"

    def __post_init__(self) -> None:
        _validate_id(self.source, "Edge.source")
        _validate_id(self.target, "Edge.target")
        _validate_text(self.label, "Edge.label", allow_empty=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "source": self.source,
            "target": self.target,
            "label": self.label,
            "points": [{"x": px, "y": py} for px, py in self.points],
        }


@dataclass
class Subgraph:
    id: str
    label: str = ""
    node_ids: List[str] = field(default_factory=list)

    def __post_init__(self) -> None:
        _validate_id(self.id, "Subgraph.id")
        _validate_text(self.label, "Subgraph.label", allow_empty=True)

        if not isinstance(self.node_ids, list):
            raise ModelValidationError("Subgraph.node_ids musi być listą.")

        unique_node_ids: set[str] = set()
        for node_id in self.node_ids:
            _validate_id(node_id, "Subgraph.node_ids")
            if node_id in unique_node_ids:
                raise ModelValidationError(
                    f"Subgraph.node_ids zawiera duplikat '{node_id}'."
                )
            unique_node_ids.add(node_id)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "label": self.label,
            "node_ids": list(self.node_ids),
        }


@dataclass
class Graph:
    nodes: Dict[str, Node] = field(default_factory=dict)
    edges: List[Edge] = field(default_factory=list)
    adjacency_list: Dict[str, List[str]] = field(default_factory=dict)
    warnings: List[dict] = field(default_factory=list, repr=False, compare=False)
    subgraphs: Dict[str, Subgraph] = field(default_factory=dict)
    _edge_keys: Set[Tuple[str, str, str]] = field(
        default_factory=set, init=False, repr=False, compare=False
    )

    def __post_init__(self) -> None:
        self._edge_keys = {
            (edge.source, edge.target, edge.label) for edge in self.edges
        }

    def add_node(self, node: Node) -> None:
        if not isinstance(node, Node):
            raise ModelValidationError("Do grafu można dodać tylko obiekt Node.")
        self.nodes[node.id] = node
        if node.id not in self.adjacency_list:
            self.adjacency_list[node.id] = []

    def add_edge(self, edge: Edge) -> bool:
        """Dodaje krawędź, jeśli nie istnieje identyczna source-target-label."""
        if not isinstance(edge, Edge):
            raise ModelValidationError("Do grafu można dodać tylko obiekt Edge.")

        edge_key = (edge.source, edge.target, edge.label)
        if edge_key in self._edge_keys:
            return False

        if edge.source not in self.nodes:
            self.add_node(Node(id=edge.source, label=edge.source))
        if edge.target not in self.nodes:
            self.add_node(Node(id=edge.target, label=edge.target))

        self.edges.append(edge)
        self._edge_keys.add(edge_key)
        self.adjacency_list[edge.source].append(edge.target)
        return True

    def add_subgraph(self, subgraph: Subgraph) -> None:
        if not isinstance(subgraph, Subgraph):
            raise ModelValidationError(
                "Do grafu można dodać tylko obiekt Subgraph."
            )
        self.subgraphs[subgraph.id] = subgraph

    def has_cycle(self) -> bool:
        """Wykrywanie cykli w grafie skierowanym (iteracyjny DFS)."""
        WHITE, GRAY, BLACK = 0, 1, 2
        color = {node_id: WHITE for node_id in self.nodes}

        for start in self.nodes:
            if color[start] != WHITE:
                continue

            color[start] = GRAY
            stack = [(start, 0)]

            while stack:
                node, neighbor_index = stack[-1]
                neighbors = self.adjacency_list.get(node, [])

                if neighbor_index < len(neighbors):
                    neighbor = neighbors[neighbor_index]
                    stack[-1] = (node, neighbor_index + 1)

                    if color[neighbor] == GRAY:
                        return True
                    if color[neighbor] == WHITE:
                        color[neighbor] = GRAY
                        stack.append((neighbor, 0))
                else:
                    color[node] = BLACK
                    stack.pop()

        return False

    def to_dict(self) -> dict:
        return {
            "has_cycle": self.has_cycle(),
            "nodes": [node.to_dict() for node in self.nodes.values()],
            "edges": [edge.to_dict() for edge in self.edges],
            "subgraphs": [subgraph.to_dict() for subgraph in self.subgraphs.values()],
            "warnings": self.warnings,
        }
