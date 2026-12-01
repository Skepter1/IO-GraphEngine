from dataclasses import dataclass, field
from typing import Dict, List, Tuple


@dataclass
class Node:
    id: str
    label: str
    shape: str = "rect" # dozwolone: rect, circle, diamond

    # Współrzędne i wymiary wyliczane przez moduł layoutu (Layout Engine)
    x: float = 0.0
    y: float = 0.0
    width: float = 120.0
    height: float = 50.0
    layer: int = 0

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

    def to_dict(self) -> dict:
        return {
            "source": self.source,
            "target": self.target,
            "label": self.label,
            "points": [{"x": px, "y": py} for px, py in self.points],
        }


@dataclass
class Graph:
    nodes: Dict[str, Node] = field(default_factory=dict)
    edges: List[Edge] = field(default_factory=list)
    adjacency_list: Dict[str, List[str]] = field(default_factory=dict)

    def add_node(self, node: Node) -> None:
        self.nodes[node.id] = node
        if node.id not in self.adjacency_list:
            self.adjacency_list[node.id] = []

    def add_edge(self, edge: Edge) -> None:
        if edge.source not in self.nodes:
            self.add_node(Node(id=edge.source, label=edge.source))
        if edge.target not in self.nodes:
            self.add_node(Node(id=edge.target, label=edge.target))

        self.edges.append(edge)
        self.adjacency_list[edge.source].append(edge.target)

    def has_cycle(self) -> bool:
        """Wykrywanie cykli w grafie skierowanym (DFS z kolorowaniem wierzchołków)."""
        WHITE, GRAY, BLACK = 0, 1, 2
        color = {node_id: WHITE for node_id in self.nodes}

        def dfs(u: str) -> bool:
            color[u] = GRAY
            for v in self.adjacency_list.get(u, []):
                if color[v] == GRAY:
                    return True
                if color[v] == WHITE and dfs(v):
                    return True
            color[u] = BLACK
            return False

        return any(dfs(n) for n in self.nodes if color[n] == WHITE)

    def to_dict(self) -> dict:
        return {
            "has_cycle": self.has_cycle(),
            "nodes": [node.to_dict() for node in self.nodes.values()],
            "edges": [edge.to_dict() for edge in self.edges],
        }