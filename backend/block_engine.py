from collections import deque

from models import Graph

# --- Stałe układu (parametry do dostrojenia) ---
H_GAP = 80.0  # odstęp poziomy między blokami w warstwie
V_GAP = 70.0  # odstęp pionowy między warstwami
BASE_WIDTH = 120.0  # minimalna szerokość bloku
BASE_HEIGHT = 50.0  # wysokość bloku prostokąta/koła
DIAMOND_HEIGHT = 68.0
CHAR_WIDTH = 8.2  # szacowana szerokość jednego znaku etykiety
PADDING = 32.0  # zapas na etykietę


def estimate_width(label: str, shape: str) -> float:
    """Szacuje szerokość bloku; dłuższy tekst zwiększa szerokość."""
    text_width = len(label) * CHAR_WIDTH + PADDING
    if shape == "diamond":
        return max(BASE_WIDTH, text_width * 1.45)
    return max(BASE_WIDTH, text_width)


def estimate_height(shape: str) -> float:
    """Wysokość bloku zależna od kształtu."""
    return DIAMOND_HEIGHT if shape == "diamond" else BASE_HEIGHT


def analyze_connections(graph: Graph) -> dict[str, int]:
    """Liczy skierowane połączenia wychodzące i przychodzące dla każdego węzła."""
    scores: dict[str, int] = {node_id: 0 for node_id in graph.nodes}
    for edge in graph.edges:
        scores[edge.source] = scores.get(edge.source, 0) + 1
        scores[edge.target] = scores.get(edge.target, 0) + 1
    return scores


def assign_hierarchy(graph: Graph) -> None:
    """Przypisuje hierarchię warstw od węzłów bez wejść."""
    scores = analyze_connections(graph)
    outgoing: dict[str, list[str]] = {node_id: [] for node_id in graph.nodes}
    incoming: dict[str, list[str]] = {node_id: [] for node_id in graph.nodes}

    for edge in graph.edges:
        outgoing[edge.source].append(edge.target)
        incoming[edge.target].append(edge.source)

    def order_key(node_id: str) -> tuple[int, str]:
        return (-scores.get(node_id, 0), node_id)

    for node_id in outgoing:
        outgoing[node_id].sort(key=order_key)

    layers: dict[str, int] = {}
    queue: deque[str] = deque()

    roots = [node_id for node_id in graph.nodes if not incoming[node_id]]
    roots.sort(key=order_key)
    for root in roots:
        layers[root] = 0
        queue.append(root)

    while len(layers) < len(graph.nodes):
        if not queue:
            remaining = [node_id for node_id in graph.nodes if node_id not in layers]
            remaining.sort(key=order_key)
            start = remaining[0]
            layers[start] = 0
            queue.append(start)

        node_id = queue.popleft()
        for target in outgoing.get(node_id, []):
            if target in layers:
                continue
            layers[target] = layers[node_id] + 1
            queue.append(target)

    for node_id, layer in layers.items():
        graph.nodes[node_id].layer = layer


def place_nodes(graph: Graph) -> None:
    """Ustawia x/y oraz width/height; bloki w warstwie wyśrodkowane na osi X."""
    scores = analyze_connections(graph)
    by_layer: dict[int, list[str]] = {}
    for node_id, node in graph.nodes.items():
        by_layer.setdefault(node.layer, []).append(node_id)

    y_cursor = 0.0
    for layer in sorted(by_layer):
        nodes_in_row = [graph.nodes[nid] for nid in by_layer[layer]]
        nodes_in_row.sort(key=lambda node: (-scores.get(node.id, 0), node.id))

        for node in nodes_in_row:
            node.width = estimate_width(node.label or node.id, node.shape)
            node.height = estimate_height(node.shape)

        row_height = max(node.height for node in nodes_in_row)
        total_width = sum(node.width for node in nodes_in_row) + H_GAP * (len(nodes_in_row) - 1)
        x_cursor = -total_width / 2.0

        for node in nodes_in_row:
            node.x = x_cursor
            node.y = y_cursor
            x_cursor += node.width + H_GAP

        y_cursor += row_height + V_GAP


def compute(graph: Graph) -> Graph:
    """Generuje bloki hierarchicznie i zachowuje bezpośrednie połączenia."""
    if not graph.nodes:
        return graph

    assign_hierarchy(graph)
    place_nodes(graph)
    return graph
