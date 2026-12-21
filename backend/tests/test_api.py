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
