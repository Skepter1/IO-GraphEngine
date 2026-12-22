from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from models import ModelValidationError
from parser import parse_dsl, DSLSyntaxError
from validator import validate

app = Flask(__name__)
CORS(app)


@app.errorhandler(ModelValidationError)
def handle_model_validation_error(error):
    message = str(error)
    return jsonify({
        "error": message,
        "line": None,
        "column": None,
        "code": "MODEL_VALIDATION_ERROR",
        "errors": [{
            "line": None,
            "column": None,
            "code": "MODEL_VALIDATION_ERROR",
            "message": message,
        }],
    }), 422


@app.errorhandler(Exception)
def handle_unexpected_error(error):
    if isinstance(error, HTTPException):
        return error

    app.logger.exception("Nieobsłużony wyjątek w API")
    return jsonify({"error": "Wewnętrzny błąd serwera."}), 500


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"}), 200


@app.route("/api/render", methods=["POST"])
def render_graph():
    data = request.get_json(silent=True)
    if not data or "code" not in data:
        return jsonify({"error": "Brak wymaganego pola 'code' w żądaniu JSON."}), 400

    source_code = data["code"]
    if not isinstance(source_code, str):
        return jsonify({"error": "Pole 'code' musi być ciągiem znaków (string)."}), 400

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