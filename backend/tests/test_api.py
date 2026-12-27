import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import MAX_CODE_LENGTH, MAX_CODE_LINES, app
from models import ModelValidationError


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


@pytest.mark.parametrize(
    "kwargs",
    [
        {"data": '{"code": "a -> b"}'},
        {"data": '{"code": "a -> b"}', "content_type": "text/plain"},
    ],
)
def test_api_render_rejects_non_json_content_type(kwargs):
    client = app.test_client()

    response = client.post("/api/render", **kwargs)

    assert response.status_code == 400
    body = response.get_json()
    assert body["code"] == "INVALID_CONTENT_TYPE"
    assert body["line"] is None
    assert body["column"] is None
    assert [error["code"] for error in body["errors"]] == [
        "INVALID_CONTENT_TYPE"
    ]


def test_api_render_rejects_invalid_json():
    client = app.test_client()

    response = client.post(
        "/api/render",
        data="{",
        content_type="application/json",
    )

    assert response.status_code == 400
    body = response.get_json()
    assert body["code"] == "INVALID_JSON"
    assert body["error"] == "Body musi być poprawnym JSON-em."
    assert [error["code"] for error in body["errors"]] == ["INVALID_JSON"]


@pytest.mark.parametrize("payload", [["code"], 123, "code", True])
def test_api_render_rejects_non_object_json(payload):
    client = app.test_client()

    response = client.post("/api/render", json=payload)

    assert response.status_code == 400
    body = response.get_json()
    assert body["code"] == "INVALID_REQUEST_BODY"
    assert [error["code"] for error in body["errors"]] == [
        "INVALID_REQUEST_BODY"
    ]


def test_api_render_missing_code_returns_json_error():
    client = app.test_client()

    response = client.post("/api/render", json={})

    assert response.status_code == 400
    body = response.get_json()
    assert body["code"] == "MISSING_CODE"
    assert body["line"] is None
    assert body["column"] is None
    assert len(body["errors"]) == 1


def test_api_render_invalid_code_type_returns_json_error():
    client = app.test_client()

    response = client.post("/api/render", json={"code": 123})

    assert response.status_code == 400
    body = response.get_json()
    assert body["code"] == "INVALID_CODE_TYPE"
    assert [error["code"] for error in body["errors"]] == [
        "INVALID_CODE_TYPE"
    ]


def test_api_render_code_too_long_returns_413():
    client = app.test_client()

    response = client.post(
        "/api/render",
        json={"code": "a" * (MAX_CODE_LENGTH + 1)},
    )

    assert response.status_code == 413
    body = response.get_json()
    assert body["code"] == "CODE_TOO_LONG"
    assert str(MAX_CODE_LENGTH) in body["error"]
    assert [error["code"] for error in body["errors"]] == ["CODE_TOO_LONG"]


def test_api_render_too_many_lines_returns_413():
    client = app.test_client()

    response = client.post(
        "/api/render",
        json={"code": "a\n" * (MAX_CODE_LINES + 1)},
    )

    assert response.status_code == 413
    body = response.get_json()
    assert body["code"] == "TOO_MANY_LINES"
    assert str(MAX_CODE_LINES) in body["error"]
    assert [error["code"] for error in body["errors"]] == ["TOO_MANY_LINES"]


def test_api_render_line_limit_is_inclusive():
    client = app.test_client()

    response = client.post(
        "/api/render",
        json={"code": "#\n" * MAX_CODE_LINES},
    )

    assert response.status_code == 200


def test_api_render_model_validation_error_returns_422(monkeypatch):
    def fail(_code):
        raise ModelValidationError("Zły model.")

    monkeypatch.setattr("app.parse_dsl", fail)
    client = app.test_client()

    response = client.post("/api/render", json={"code": "a -> b"})

    assert response.status_code == 422
    body = response.get_json()
    assert body["code"] == "MODEL_VALIDATION_ERROR"
    assert body["error"] == "Zły model."
    assert body["line"] is None
    assert body["column"] is None
    assert [error["code"] for error in body["errors"]] == [
        "MODEL_VALIDATION_ERROR"
    ]


def test_api_render_unexpected_error_returns_json_500(monkeypatch):
    def fail(_code):
        raise RuntimeError("boom")

    monkeypatch.setattr("app.parse_dsl", fail)
    client = app.test_client()

    response = client.post("/api/render", json={"code": "a -> b"})

    assert response.status_code == 500
    body = response.get_json()
    assert body["code"] == "INTERNAL_ERROR"
    assert body["error"] == "Wewnętrzny błąd serwera."
    assert body["line"] is None
    assert body["column"] is None
    assert [error["code"] for error in body["errors"]] == ["INTERNAL_ERROR"]


def test_api_unknown_route_still_returns_404():
    client = app.test_client()

    response = client.get("/api/nie-ma-takiego-endpointu")

    assert response.status_code == 404


def test_api_docs_serves_swagger_ui():
    client = app.test_client()

    response = client.get("/api/docs/")

    assert response.status_code == 200
    assert "text/html" in response.content_type
    assert b"swagger-ui" in response.data.lower()


def test_api_openapi_spec_is_served():
    client = app.test_client()

    response = client.get("/api/openapi.yaml")

    assert response.status_code == 200
    assert "yaml" in response.content_type
    assert b"openapi: 3.0.3" in response.data


def test_api_validate_accepts_valid_graph():
    client = app.test_client()

    response = client.post("/api/validate", json={"code": "a -> b"})

    assert response.status_code == 200
    body = response.get_json()
    assert body == {"valid": True, "errors": [], "warnings": []}


def test_api_validate_returns_parser_errors():
    client = app.test_client()

    response = client.post(
        "/api/validate",
        json={"code": "a [shape=triangle]\nb [shape=hexagon]"},
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["valid"] is False
    assert body["warnings"] == []
    assert [
        (error["line"], error["column"], error["code"])
        for error in body["errors"]
    ] == [
        (1, 4, "E004"),
        (2, 4, "E004"),
    ]


def test_api_validate_returns_parser_warnings():
    client = app.test_client()

    response = client.post(
        "/api/validate",
        json={"code": "a [color=red]\na -> b"},
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["valid"] is True
    assert body["errors"] == []
    assert [warning["code"] for warning in body["warnings"]] == ["W001"]
    assert body["warnings"][0]["column"] == 4


def test_api_validate_returns_validator_warnings():
    client = app.test_client()

    response = client.post("/api/validate", json={"code": "a -> a"})

    assert response.status_code == 200
    body = response.get_json()
    assert body["valid"] is True
    assert body["errors"] == []
    assert [warning["code"] for warning in body["warnings"]] == ["SELF_LOOP"]
    assert body["warnings"][0]["node_id"] == "a"


def test_api_validate_returns_validator_errors():
    client = app.test_client()
    code = "\n".join(f"N{index}" for index in range(501))

    response = client.post("/api/validate", json={"code": code})

    assert response.status_code == 200
    body = response.get_json()
    assert body["valid"] is False
    assert [error["code"] for error in body["errors"]] == ["NODE_LIMIT"]
    assert body["errors"][0]["line"] is None
    assert body["errors"][0]["column"] is None
    assert body["warnings"] == []


def test_api_validate_returns_subgraph_errors_and_warnings():
    client = app.test_client()

    response = client.post(
        "/api/validate",
        json={"code": "group g {\nmissing\n}"},
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["valid"] is False
    assert [error["code"] for error in body["errors"]] == [
        "SUBGRAPH_UNKNOWN_NODE"
    ]
    assert [warning["code"] for warning in body["warnings"]] == [
        "EMPTY_GRAPH"
    ]


def test_api_validate_does_not_return_graph():
    client = app.test_client()

    response = client.post("/api/validate", json={"code": "a -> b"})

    assert response.status_code == 200
    assert set(response.get_json().keys()) == {"valid", "errors", "warnings"}


def test_api_validate_uses_same_request_validation():
    client = app.test_client()

    response = client.post("/api/validate", json={})
    assert response.status_code == 400
    assert response.get_json()["code"] == "MISSING_CODE"

    response = client.post("/api/validate", json={"code": 123})
    assert response.status_code == 400
    assert response.get_json()["code"] == "INVALID_CODE_TYPE"

    response = client.post(
        "/api/validate",
        json={"code": "a" * (MAX_CODE_LENGTH + 1)},
    )
    assert response.status_code == 413
    assert response.get_json()["code"] == "CODE_TOO_LONG"
