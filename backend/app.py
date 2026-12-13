from flask import Flask, jsonify, request
from flask_cors import CORS
from parser import parse_dsl, DSLSyntaxError

app = Flask(__name__)
CORS(app)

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
        # TODO(integration): podpięcie potoku przetwarzania: layout_engine.compute(graph) -> edge_router.route(graph)
        return jsonify(graph.to_dict()), 200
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