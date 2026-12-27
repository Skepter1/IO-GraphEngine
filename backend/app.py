from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from flask_swagger_ui import get_swaggerui_blueprint
from werkzeug.exceptions import HTTPException

from models import ModelValidationError
from parser import parse_dsl, DSLSyntaxError
from validator import validate

MAX_CODE_LENGTH = 100_000
MAX_CODE_LINES = 2_000

DOCS_DIR = Path(__file__).resolve().parent.parent / "docs"
SWAGGER_URL = "/api/docs"
OPENAPI_URL = "/api/openapi.yaml"

app = Flask(__name__)
CORS(app)

app.register_blueprint(
    get_swaggerui_blueprint(
        SWAGGER_URL,
        OPENAPI_URL,
        config={"app_name": "IO GraphEngine API"},
    ),
    url_prefix=SWAGGER_URL,
)


def _json_error(message: str, code: str, status: int):
    return jsonify({
        "error": message,
        "line": None,
        "column": None,
        "code": code,
        "errors": [{
            "line": None,
            "column": None,
            "code": code,
            "message": message,
        }],
    }), status


def _read_code_from_request():
    if not request.is_json:
        return None, _json_error(
            "Content-Type musi być application/json.",
            "INVALID_CONTENT_TYPE",
            400,
        )

    data = request.get_json(silent=True)
    if data is None:
        return None, _json_error(
            "Body musi być poprawnym JSON-em.",
            "INVALID_JSON",
            400,
        )
    if not isinstance(data, dict):
        return None, _json_error(
            "Body musi być obiektem JSON.",
            "INVALID_REQUEST_BODY",
            400,
        )
    if "code" not in data:
        return None, _json_error(
            "Brak wymaganego pola 'code' w żądaniu JSON.",
            "MISSING_CODE",
            400,
        )

    source_code = data["code"]
    if not isinstance(source_code, str):
        return None, _json_error(
            "Pole 'code' musi być ciągiem znaków (string).",
            "INVALID_CODE_TYPE",
            400,
        )

    if len(source_code) > MAX_CODE_LENGTH:
        return None, _json_error(
            f"Pole 'code' przekracza limit {MAX_CODE_LENGTH} znaków.",
            "CODE_TOO_LONG",
            413,
        )

    if len(source_code.splitlines()) > MAX_CODE_LINES:
        return None, _json_error(
            f"Kod przekracza limit {MAX_CODE_LINES} linii.",
            "TOO_MANY_LINES",
            413,
        )

    return source_code, None


def _parser_error_items(exc: DSLSyntaxError) -> list[dict]:
    errors = getattr(exc, "errors", None)
    if errors:
        return [error.to_dict() for error in errors]

    return [{
        "line": exc.line_num,
        "column": exc.column,
        "code": exc.code,
        "message": exc.message,
    }]


def _validation_error_items(validation) -> list[dict]:
    return [
        {
            "line": None,
            "column": None,
            "code": issue.code,
            "message": issue.message,
        }
        for issue in validation.errors
    ]


def _combined_warnings(graph, validation) -> list[dict]:
    return list(graph.warnings) + [
        {
            "line": None,
            "column": None,
            "code": issue.code,
            "message": issue.message,
            "node_id": issue.node_id,
        }
        for issue in validation.warnings
    ]


@app.errorhandler(ModelValidationError)
def handle_model_validation_error(error):
    return _json_error(
        str(error),
        "MODEL_VALIDATION_ERROR",
        422,
    )


@app.errorhandler(Exception)
def handle_unexpected_error(error):
    if isinstance(error, HTTPException):
        return error

    app.logger.exception("Nieobsłużony wyjątek w API")
    return _json_error(
        "Wewnętrzny błąd serwera.",
        "INTERNAL_ERROR",
        500,
    )


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"}), 200


@app.route("/api/openapi.yaml", methods=["GET"])
def openapi_spec():
    return send_from_directory(str(DOCS_DIR), "openapi.yaml", mimetype="application/yaml")


@app.route("/api/render", methods=["POST"])
def render_graph():
    source_code, error_response = _read_code_from_request()
    if error_response is not None:
        return error_response

    try:
        graph = parse_dsl(source_code)
    except DSLSyntaxError as exc:
        error_items = _parser_error_items(exc)
        first_error = error_items[0]

        return jsonify({
            "error": first_error["message"],
            "line": first_error["line"],
            "column": first_error["column"],
            "code": first_error["code"],
            "errors": error_items,
        }), 422

    validation = validate(graph)

    if validation.errors:
        error_items = _validation_error_items(validation)
        first_error = error_items[0]

        return jsonify({
            "error": first_error["message"],
            "line": first_error["line"],
            "column": first_error["column"],
            "code": first_error["code"],
            "errors": error_items,
        }), 422

    result = graph.to_dict()
    result["warnings"] = _combined_warnings(graph, validation)

    # TODO(integration): podpięcie potoku przetwarzania: layout_engine.compute(graph) -> edge_router.route(graph)
    return jsonify(result), 200


@app.route("/api/validate", methods=["POST"])
def validate_graph():
    source_code, error_response = _read_code_from_request()
    if error_response is not None:
        return error_response

    try:
        graph = parse_dsl(source_code)
    except DSLSyntaxError as exc:
        return jsonify({
            "valid": False,
            "errors": _parser_error_items(exc),
            "warnings": [],
        }), 200

    validation = validate(graph)
    errors = _validation_error_items(validation)
    warnings = _combined_warnings(graph, validation)

    return jsonify({
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
    }), 200


if __name__ == "__main__":
    app.run(debug=True, port=5000)
