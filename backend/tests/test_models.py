import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from models import ALLOWED_SHAPES, Edge, Graph, ModelValidationError, Node, Subgraph


def test_node_defaults():
    node = Node(id="A", label="Start")

    assert node.shape == "rect"
    assert node.width > 0
    assert node.height > 0


def test_node_accepts_allowed_shapes():
    for shape in ALLOWED_SHAPES:
        assert Node(id="A", label="A", shape=shape).shape == shape


@pytest.mark.parametrize("node_id", ["", "   ", "\t"])
def test_node_rejects_empty_id(node_id):
    with pytest.raises(ModelValidationError, match="Node.id"):
        Node(id=node_id, label="A")


def test_node_rejects_non_string_id():
    with pytest.raises(ModelValidationError, match="Node.id"):
        Node(id=123, label="A")


def test_node_rejects_id_with_whitespace():
    with pytest.raises(ModelValidationError, match="białych znaków"):
        Node(id="A B", label="A")


def test_node_allows_empty_label():
    assert Node(id="A", label="").label == ""


def test_node_rejects_non_string_label():
    with pytest.raises(ModelValidationError, match="Node.label"):
        Node(id="A", label=None)


def test_node_rejects_unknown_shape():
    with pytest.raises(ModelValidationError, match="Nieznany kształt"):
        Node(id="A", label="A", shape="triangle")


def test_edge_valid():
    edge = Edge(source="A", target="B")

    assert edge.label == ""
    assert edge.points == []


@pytest.mark.parametrize(
    "source, target, field_name",
    [
        ("", "B", "Edge.source"),
        ("   ", "B", "Edge.source"),
        ("A", "", "Edge.target"),
        ("A", "   ", "Edge.target"),
    ],
)
def test_edge_rejects_empty_endpoints(source, target, field_name):
    with pytest.raises(ModelValidationError, match=field_name):
        Edge(source=source, target=target)


def test_edge_rejects_endpoint_with_whitespace():
    with pytest.raises(ModelValidationError, match="białych znaków"):
        Edge(source="A B", target="C")


def test_edge_rejects_non_string_label():
    with pytest.raises(ModelValidationError, match="Edge.label"):
        Edge(source="A", target="B", label=123)


def test_graph_add_edge_creates_nodes_and_adjacency():
    graph = Graph()
    graph.add_edge(Edge("A", "B"))

    assert set(graph.nodes.keys()) == {"A", "B"}
    assert graph.nodes["A"].shape == "rect"
    assert graph.adjacency_list["A"] == ["B"]
    assert graph.adjacency_list["B"] == []
    assert graph.has_cycle() is False


def test_graph_cycle_detection_multinode():
    graph = Graph()
    graph.add_edge(Edge("A", "B"))
    graph.add_edge(Edge("B", "C"))
    graph.add_edge(Edge("C", "A"))

    assert graph.has_cycle() is True


def test_graph_rejects_non_node():
    graph = Graph()

    with pytest.raises(ModelValidationError, match="obiekt Node"):
        graph.add_node("A")


def test_graph_rejects_non_edge():
    graph = Graph()

    with pytest.raises(ModelValidationError, match="obiekt Edge"):
        graph.add_edge("A -> B")


def test_has_cycle_handles_large_acyclic_graph():
    graph = Graph()

    for index in range(10_000):
        graph.add_edge(Edge(f"N{index}", f"N{index + 1}"))

    assert len(graph.nodes) == 10_001
    assert graph.has_cycle() is False


def test_graph_add_edge_deduplicates_exact_edge():
    graph = Graph()

    assert graph.add_edge(Edge("A", "B")) is True
    assert graph.add_edge(Edge("A", "B")) is False

    assert len(graph.edges) == 1
    assert graph.adjacency_list["A"] == ["B"]


def test_graph_add_edge_allows_same_nodes_with_different_labels():
    graph = Graph()

    assert graph.add_edge(Edge("A", "B", label="Tak")) is True
    assert graph.add_edge(Edge("A", "B", label="Nie")) is True

    assert len(graph.edges) == 2
    assert graph.adjacency_list["A"] == ["B", "B"]


def test_graph_add_edge_allows_reverse_edge():
    graph = Graph()

    assert graph.add_edge(Edge("A", "B")) is True
    assert graph.add_edge(Edge("B", "A")) is True

    assert len(graph.edges) == 2


def test_empty_graph_has_no_cycle():
    assert Graph().has_cycle() is False


def test_graph_detects_self_loop():
    graph = Graph()
    graph.add_edge(Edge("A", "A"))

    assert graph.adjacency_list["A"] == ["A"]
    assert graph.has_cycle() is True


def test_graph_detects_cycle_in_one_component():
    graph = Graph()

    # Pierwsza część grafu jest acykliczna.
    graph.add_edge(Edge("A", "B"))
    graph.add_edge(Edge("B", "C"))

    # Druga część grafu zawiera cykl.
    graph.add_edge(Edge("D", "E"))
    graph.add_edge(Edge("E", "D"))

    assert graph.has_cycle() is True


def test_subgraph_valid_and_to_dict():
    subgraph = Subgraph(
        id="backend",
        label="Backend",
        node_ids=["api", "parser"],
    )

    assert subgraph.to_dict() == {
        "id": "backend",
        "label": "Backend",
        "node_ids": ["api", "parser"],
    }


def test_subgraph_allows_empty_label():
    subgraph = Subgraph(id="backend", node_ids=["api"])

    assert subgraph.label == ""


@pytest.mark.parametrize("subgraph_id", ["", "   ", "back end"])
def test_subgraph_rejects_invalid_id(subgraph_id):
    with pytest.raises(ModelValidationError, match="Subgraph.id"):
        Subgraph(id=subgraph_id)


def test_subgraph_rejects_non_string_label():
    with pytest.raises(ModelValidationError, match="Subgraph.label"):
        Subgraph(id="backend", label=123)


def test_subgraph_rejects_non_list_node_ids():
    with pytest.raises(ModelValidationError, match="musi być listą"):
        Subgraph(id="backend", node_ids=("api", "parser"))


def test_subgraph_rejects_invalid_node_id():
    with pytest.raises(ModelValidationError, match="Subgraph.node_ids"):
        Subgraph(id="backend", node_ids=["api", ""])


def test_subgraph_rejects_duplicate_node_ids():
    with pytest.raises(ModelValidationError, match="duplikat"):
        Subgraph(id="backend", node_ids=["api", "api"])


def test_graph_add_subgraph_and_serialize():
    graph = Graph()
    graph.add_subgraph(Subgraph(id="backend", label="Backend", node_ids=["api"]))

    assert graph.subgraphs["backend"].node_ids == ["api"]
    assert graph.to_dict()["subgraphs"] == [
        {"id": "backend", "label": "Backend", "node_ids": ["api"]}
    ]


def test_graph_rejects_non_subgraph():
    graph = Graph()

    with pytest.raises(ModelValidationError, match="obiekt Subgraph"):
        graph.add_subgraph("backend")
