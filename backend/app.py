from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)


@app.route("/members")
def members():
    return {"members": ["Member1", "Member2", "Member3"]}


@app.route("/api/diagram", methods=["POST"])
def build_diagram():
    data = request.get_json(silent=True) or {}
    nodes = data.get("nodes", [])
    edges = data.get("edges", [])

    positioned_nodes = []
    for index, node in enumerate(nodes):
        positioned_nodes.append({
            "id": str(node.get("id", f"n{index}")),
            "label": str(node.get("label", "Bez nazwy")),
            "x": 60 + index * 160,
            "y": 100,
        })

    normalized_edges = []
    for edge in edges:
        if "from" in edge and "to" in edge:
            normalized_edges.append({
                "from": str(edge["from"]),
                "to": str(edge["to"]),
            })

    return jsonify({
        "summary": {
            "nodesCount": len(positioned_nodes),
            "edgesCount": len(normalized_edges),
        },
        "nodes": positioned_nodes,
        "edges": normalized_edges,
    })


if __name__ == "__main__":
    app.run(debug=True, port=5000)