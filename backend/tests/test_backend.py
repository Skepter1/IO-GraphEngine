import sys
from pathlib import Path
import pytest

# Dodanie katalogu backend do ścieżki importów
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from models import Graph, Node, Edge
from parser import parse_dsl, DSLSyntaxError
from app import app


# --- 1. Testy modelu grafu (models.py) ---
def test_graph_implicit_nodes_and_no_cycle():
    g = Graph()
    g.add_edge(Edge("A", "B"))
    g.add_edge(Edge("B", "C"))

    assert set(g.nodes.keys()) == {"A", "B", "C"}
    assert g.nodes["A"].shape == "rect"
    assert g.has_cycle() is False


def test_graph_cycle_detection_multinode():
    g = Graph()
    g.add_edge(Edge("A", "B"))
    g.add_edge(Edge("B", "C"))
    g.add_edge(Edge("C", "A"))

    assert g.has_cycle() is True


# --- 2. Testy parsera DSL (parser.py) ---
def test_parse_valid_dsl_with_comments_and_attributes():
    code = """
    # Komentarz testowy
    start [shape=circle, label="Start procesu"]
    dec   [shape=diamond, label="Czy OK?"]
    
    start -> dec [label="Dalej"]
    """
    g = parse_dsl(code)
    assert len(g.nodes) == 2
    assert g.nodes["start"].shape == "circle"
    assert g.nodes["start"].label == "Start procesu"
    assert g.nodes["dec"].shape == "diamond"
    assert len(g.edges) == 1
    assert g.edges[0].label == "Dalej"


@pytest.mark.parametrize("bad_code, expected_line", [
    ("a [shape=triangle]", 1),
    ("a -> b\nc [label=bez_cudzyslowu_i ze spacjami]", 2),
    ("a -> -> b", 1),
])
def test_parse_dsl_syntax_errors_line_numbers(bad_code, expected_line):
    with pytest.raises(DSLSyntaxError) as exc_info:
        parse_dsl(bad_code)
    assert exc_info.value.line_num == expected_line


# --- 3. Testy integracyjne REST API (app.py) ---
def test_api_render_success_and_error():
    client = app.test_client()

    res_ok = client.post("/api/render", json={"code": "x -> y"})
    assert res_ok.status_code == 200
    body_ok = res_ok.get_json()
    assert body_ok["has_cycle"] is False
    assert len(body_ok["nodes"]) == 2

    res_err = client.post("/api/render", json={"code": "x [shape=hexagon]"})
    assert res_err.status_code == 422
    assert res_err.get_json()["line"] == 1

    res_bad_req = client.post("/api/render", json={})
    assert res_bad_req.status_code == 400