import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from block_engine import compute
from parser import parse_dsl


def test_compute_generates_four_blocks():
    graph = parse_dsl("a -> b\nb -> c\nc -> d")

    compute(graph)

    assert set(graph.nodes) == {"a", "b", "c", "d"}
    assert len(graph.nodes) == 4

    for node in graph.nodes.values():
        assert node.width > 0
        assert node.height > 0
        assert node.layer >= 0
