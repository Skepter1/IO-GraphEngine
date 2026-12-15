import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from models import Edge, Graph, Node
from validator import MAX_LABEL_LENGTH, MAX_NODES, validate


def _graph_with_nodes(count: int) -> Graph:
    graph = Graph()
    for index in range(count):
        graph.add_node(Node(id=f"N{index}", label="x"))
    return graph


def test_empty_graph_warns():
    result = validate(Graph())

    assert result.valid is True
    assert result.errors == []
    assert [warning.code for warning in result.warnings] == ["EMPTY_GRAPH"]


def test_acyclic_graph_has_no_warnings():
    graph = Graph()
    graph.add_edge(Edge("A", "B"))

    result = validate(graph)

    assert result.valid is True
    assert result.errors == []
    assert result.warnings == []


def test_self_loop_warns():
    graph = Graph()
    graph.add_edge(Edge("A", "A"))

    result = validate(graph)

    assert result.valid is True
    assert [warning.code for warning in result.warnings] == ["SELF_LOOP"]
    assert result.warnings[0].node_id == "A"
    assert "A" in result.warnings[0].message


def test_cycle_warns():
    graph = Graph()
    graph.add_edge(Edge("A", "B"))
    graph.add_edge(Edge("B", "A"))

    result = validate(graph)

    assert result.valid is True
    assert [warning.code for warning in result.warnings] == ["CYCLE"]
    assert result.warnings[0].node_id is None


def test_node_count_at_limit_has_no_error():
    result = validate(_graph_with_nodes(MAX_NODES))

    assert result.valid is True
    assert result.errors == []


def test_node_count_over_limit_returns_error():
    result = validate(_graph_with_nodes(MAX_NODES + 1))

    assert result.valid is False
    assert [error.code for error in result.errors] == ["NODE_LIMIT"]
    assert str(MAX_NODES) in result.errors[0].message


def test_long_node_label_warns():
    graph = Graph()
    graph.add_node(Node(id="A", label="x" * (MAX_LABEL_LENGTH + 1)))

    result = validate(graph)

    assert result.valid is True
    assert [warning.code for warning in result.warnings] == ["LABEL_TOO_LONG"]
    assert result.warnings[0].node_id == "A"


def test_long_edge_label_warns():
    graph = Graph()
    graph.add_edge(Edge("A", "B", label="y" * (MAX_LABEL_LENGTH + 1)))

    result = validate(graph)

    assert result.valid is True
    assert [warning.code for warning in result.warnings] == ["LABEL_TOO_LONG"]
    assert result.warnings[0].node_id is None
    assert "krawędzi" in result.warnings[0].message


def test_multiple_self_loops_are_reported_in_order():
    graph = Graph()
    graph.add_edge(Edge("B", "B"))
    graph.add_edge(Edge("A", "A"))

    result = validate(graph)

    assert [warning.code for warning in result.warnings] == [
        "SELF_LOOP",
        "SELF_LOOP",
    ]
    assert [warning.node_id for warning in result.warnings] == ["A", "B"]


def test_node_label_at_limit_has_no_warning():
    graph = Graph()
    graph.add_node(Node(id="A", label="x" * MAX_LABEL_LENGTH))

    result = validate(graph)

    assert result.valid is True
    assert result.warnings == []


def test_edge_label_at_limit_has_no_warning():
    graph = Graph()
    graph.add_edge(Edge("A", "B", label="y" * MAX_LABEL_LENGTH))

    result = validate(graph)

    assert result.valid is True
    assert result.warnings == []


def test_node_limit_error_does_not_hide_warnings():
    graph = _graph_with_nodes(MAX_NODES + 1)
    graph.nodes["N0"].label = "x" * (MAX_LABEL_LENGTH + 1)

    result = validate(graph)

    assert result.valid is False
    assert [error.code for error in result.errors] == ["NODE_LIMIT"]
    assert [warning.code for warning in result.warnings] == ["LABEL_TOO_LONG"]



