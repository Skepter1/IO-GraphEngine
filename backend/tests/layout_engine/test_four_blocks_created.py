import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from block_engine import compute
from parser import parse_dsl


def test_compute_generates_four_blocks():
    graph = parse_dsl("a -> b\nb -> c\nc -> d")

    compute(graph)

    assert set(graph.nodes) == {"a", "b", "c", "d"}
    nodes = [graph.nodes[node_id] for node_id in ("a", "b", "c", "d")]

    assert [node.layer for node in nodes] == [0, 1, 2, 3]
    assert [node.x for node in nodes] == [-60.0] * 4
    assert [node.y for node in nodes] == [0.0, 120.0, 240.0, 360.0]
    assert all(node.width == 120.0 and node.height == 50.0 for node in nodes)


def test_compute_returns_a_value():
    graph = parse_dsl("a -> b")

    result = compute(graph)

    assert result is not None
