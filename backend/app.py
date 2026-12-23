from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from models import ModelValidationError
from parser import parse_dsl, DSLSyntaxError
from validator import validate

MAX_CODE_LENGTH = 100_000
MAX_CODE_LINES = 2_000

app = Flask(__name__)
CORS(app)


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


@app.route("/api/render", methods=["POST"])
def render_graph():
    if not request.is_json:
        return _json_error(
            "Content-Type musi być application/json.",
            "INVALID_CONTENT_TYPE",
            400,
        )

    data = request.get_json(silent=True)
    if data is None:
        return _json_error(
            "Body musi być poprawnym JSON-em.",
            "INVALID_JSON",
            400,
        )
    if not isinstance(data, dict):
        return _json_error(
            "Body musi być obiektem JSON.",
            "INVALID_REQUEST_BODY",
            400,
        )
    if "code" not in data:
        return _json_error(
            "Brak wymaganego pola 'code' w żądaniu JSON.",
            "MISSING_CODE",
            400,
        )

    source_code = data["code"]
    if not isinstance(source_code, str):
        return _json_error(
            "Pole 'code' musi być ciągiem znaków (string).",
            "INVALID_CODE_TYPE",
            400,
        )

    if len(source_code) > MAX_CODE_LENGTH:
        return _json_error(
            f"Pole 'code' przekracza limit {MAX_CODE_LENGTH} znaków.",
            "CODE_TOO_LONG",
            413,
        )

    if len(source_code.splitlines()) > MAX_CODE_LINES:
        return _json_error(
            f"Kod przekracza limit {MAX_CODE_LINES} linii.",
            "TOO_MANY_LINES",
            413,
        )

    try:
        graph = parse_dsl(source_code)
        validation = validate(graph)

        if validation.errors:
            error_items = [
                {
                    "line": None,
                    "column": None,
                    "code": issue.code,
                    "message": issue.message,
                }
                for issue in validation.errors
            ]
            first_error = error_items[0]

            return jsonify({
                "error": first_error["message"],
                "line": first_error["line"],
                "column": first_error["column"],
                "code": first_error["code"],
                "errors": error_items,
            }), 422

        result = graph.to_dict()
        result["warnings"] = list(graph.warnings) + [
            {
                "line": None,
                "column": None,
                "code": issue.code,
                "message": issue.message,
                "node_id": issue.node_id,
            }
            for issue in validation.warnings
        ]

        # TODO(integration): podpięcie potoku przetwarzania: layout_engine.compute(graph) -> edge_router.route(graph)
        return jsonify(result), 200
    except DSLSyntaxError as exc:
        errors = getattr(exc, "errors", None)
        if errors:
            error_items = [error.to_dict() for error in errors]
        else:
            error_items = [{
                "line": exc.line_num,
                "column": exc.column,
                "code": exc.code,
                "message": exc.message,
            }]

        return jsonify({
            "error": exc.message,
            "line": exc.line_num,
            "column": exc.column,
            "code": exc.code,
            "errors": error_items,
        }), 422


if __name__ == "__main__":
    app.run(debug=True, port=5000)