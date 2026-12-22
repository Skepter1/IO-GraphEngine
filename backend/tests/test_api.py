import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import app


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


def test_api_render_returns_all_parse_errors():
    client = app.test_client()

    response = client.post(
        "/api/render",
        json={"code": "a [shape=triangle]\nb [shape=hexagon]"},
    )

    assert response.status_code == 422
    body = response.get_json()
    assert body["line"] == 1
    assert "triangle" in body["error"]
    assert [error["line"] for error in body["errors"]] == [1, 2]
    assert all("message" in error for error in body["errors"])


def test_api_render_single_error_includes_errors_list():
    client = app.test_client()

    response = client.post("/api/render", json={"code": "x [shape=hexagon]"})

    assert response.status_code == 422
    body = response.get_json()
    assert len(body["errors"]) == 1
    assert body["errors"][0]["line"] == 1


def test_api_render_returns_error_codes():
    client = app.test_client()

    response = client.post(
        "/api/render",
        json={"code": "a [shape=triangle]\nb [shape=hexagon]"},
    )

    assert response.status_code == 422
    body = response.get_json()
    assert body["code"] == "E004"
    assert [error["code"] for error in body["errors"]] == ["E004", "E004"]


def test_api_render_returns_warnings():
    client = app.test_client()

    response = client.post("/api/render", json={"code": "a [color=red]"})

    assert response.status_code == 200
    body = response.get_json()
    assert body["warnings"] == [
        {
            "line": 1,
            "column": 4,
            "code": "W001",
            "message": "Nieznany atrybut 'color' w węźle 'a'.",
            "node_id": None,
        }
    ]


def test_api_render_returns_error_positions():
    client = app.test_client()

    response = client.post(
        "/api/render",
        json={"code": "a [shape=triangle]\nb [shape=hexagon]"},
    )

    assert response.status_code == 422
    body = response.get_json()
    assert body["column"] == 4
    assert [
        (error["line"], error["column"], error["code"])
        for error in body["errors"]
    ] == [
        (1, 4, "E004"),
        (2, 4, "E004"),
    ]


def test_api_render_returns_subgraphs():
    client = app.test_client()

    response = client.post(
        "/api/render",
        json={
            "code": 'api\nparser\ngroup backend [label="Backend"] {\napi\nparser\n}'
        },
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["subgraphs"] == [
        {
            "id": "backend",
            "label": "Backend",
            "node_ids": ["api", "parser"],
        }
    ]


def test_api_render_returns_self_loop_warning():
    client = app.test_client()

    response = client.post("/api/render", json={"code": "a -> a"})

    assert response.status_code == 200
    body = response.get_json()
    assert body["has_cycle"] is True
    assert body["warnings"] == [
        {
            "line": None,
            "column": None,
            "code": "SELF_LOOP",
            "message": "Węzeł 'a' wskazuje sam na siebie.",
            "node_id": "a",
        }
    ]


def test_api_render_returns_cycle_warning():
    client = app.test_client()

    response = client.post(
        "/api/render",
        json={"code": "a -> b\nb -> a"},
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["has_cycle"] is True
    assert body["warnings"] == [
        {
            "line": None,
            "column": None,
            "code": "CYCLE",
            "message": "Graf zawiera cykl.",
            "node_id": None,
        }
    ]


def test_api_render_returns_empty_graph_warning():
    client = app.test_client()

    response = client.post("/api/render", json={"code": ""})

    assert response.status_code == 200
    body = response.get_json()
    assert body["nodes"] == []
    assert body["warnings"] == [
        {
            "line": None,
            "column": None,
            "code": "EMPTY_GRAPH",
            "message": "Graf nie zawiera żadnych węzłów.",
            "node_id": None,
        }
    ]


def test_api_render_combines_parser_and_validator_warnings():
    client = app.test_client()

    response = client.post(
        "/api/render",
        json={"code": "a [color=red]\na -> a"},
    )

    assert response.status_code == 200
    body = response.get_json()
    assert [warning["code"] for warning in body["warnings"]] == [
        "W001",
        "SELF_LOOP",
    ]
    assert body["warnings"][0]["column"] == 4
    assert body["warnings"][1]["node_id"] == "a"


def test_api_render_returns_no_warnings_for_valid_graph():
    client = app.test_client()

    response = client.post("/api/render", json={"code": "a -> b"})

    assert response.status_code == 200
    assert response.get_json()["warnings"] == []


def test_api_render_validator_error_returns_422():
    client = app.test_client()
    code = "\n".join(f"N{index}" for index in range(501))

    response = client.post("/api/render", json={"code": code})

    assert response.status_code == 422
    body = response.get_json()
    assert body["code"] == "NODE_LIMIT"
    assert body["line"] is None
    assert body["column"] is None
    assert "501" in body["error"]
    assert [error["code"] for error in body["errors"]] == ["NODE_LIMIT"]
    assert body["errors"][0]["line"] is None
    assert body["errors"][0]["column"] is None


def test_api_render_subgraph_error_returns_422():
    client = app.test_client()

    response = client.post(
        "/api/render",
        json={"code": "group g {\nmissing\n}"},
    )

    assert response.status_code == 422
    body = response.get_json()
    assert body["code"] == "SUBGRAPH_UNKNOWN_NODE"
    assert "missing" in body["error"]
    assert [error["code"] for error in body["errors"]] == [
        "SUBGRAPH_UNKNOWN_NODE"
    ]
