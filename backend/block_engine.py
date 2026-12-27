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
    """Szacuje szerokość bloku na podstawie długości etykiety."""
    text_width = len(label) * CHAR_WIDTH + PADDING
    if shape == "diamond":
        return max(BASE_WIDTH, text_width * 1.45)
    return max(BASE_WIDTH, text_width)


def estimate_height(shape: str) -> float:
    """Wysokość bloku zależna od kształtu."""
    return DIAMOND_HEIGHT if shape == "diamond" else BASE_HEIGHT


def assign_layers(graph: Graph) -> None:
    """Przypisuje warstwy (layer): węzły bez wejść = 0, dalej max(poprz.)+1."""
    layers: dict[str, int] = {node_id: 0 for node_id in graph.nodes}

    incoming: dict[str, list[str]] = {node_id: [] for node_id in graph.nodes}
    for edge in graph.edges:
        incoming.setdefault(edge.target, []).append(edge.source)

    for _ in range(len(graph.nodes)):
        changed = False
        for node_id in graph.nodes:
            for source in incoming.get(node_id, []):
                candidate = layers[source] + 1
                if candidate > layers[node_id]:
                    layers[node_id] = candidate
                    changed = True
        if not changed:
            break

    for node_id, layer in layers.items():
        graph.nodes[node_id].layer = layer


def place_nodes(graph: Graph) -> None:
    """Ustawia x/y oraz width/height; bloki w warstwie wyśrodkowane na osi X."""
    by_layer: dict[int, list[str]] = {}
    for node_id, node in graph.nodes.items():
        by_layer.setdefault(node.layer, []).append(node_id)

    y_cursor = 0.0
    for layer in sorted(by_layer):
        nodes_in_row = [graph.nodes[nid] for nid in sorted(by_layer[layer])]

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


def compute(graph: Graph) -> None:
    """Główna funkcja layoutu — wypełnia geometrię węzłów (x, y, width, height, layer)."""
    if not graph.nodes:
        return
    assign_layers(graph)
    place_nodes(graph)
