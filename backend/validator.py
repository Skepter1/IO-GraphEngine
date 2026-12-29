from dataclasses import dataclass, field

from models import Graph
from parser import _closest_matches


MAX_NODES = 500
MAX_LABEL_LENGTH = 200


@dataclass
class ValidationIssue:
    code: str
    message: str
    node_id: str | None = None


@dataclass
class ValidationResult:
    errors: list[ValidationIssue] = field(default_factory=list)
    warnings: list[ValidationIssue] = field(default_factory=list)

    @property
    def valid(self) -> bool:
        return not self.errors


def validate(graph: Graph) -> ValidationResult:
    """Sprawdza semantyczne reguły grafu."""
    result = ValidationResult()

    if not graph.nodes:
        result.warnings.append(
            ValidationIssue(
                code="EMPTY_GRAPH",
                message="Graf nie zawiera żadnych węzłów.",
            )
        )

    if len(graph.nodes) > MAX_NODES:
        result.errors.append(
            ValidationIssue(
                code="NODE_LIMIT",
                message=(
                    f"Graf zawiera {len(graph.nodes)} węzłów; "
                    f"limit wynosi {MAX_NODES}."
                ),
            )
        )

    self_loop_nodes = sorted(
        edge.source for edge in graph.edges if edge.source == edge.target
    )

    for node_id in self_loop_nodes:
        result.warnings.append(
            ValidationIssue(
                code="SELF_LOOP",
                message=f"Węzeł '{node_id}' wskazuje sam na siebie.",
                node_id=node_id,
            )
        )

    if graph.has_cycle() and not self_loop_nodes:
        result.warnings.append(
            ValidationIssue(
                code="CYCLE",
                message="Graf zawiera cykl.",
            )
        )

    for node_id, node in graph.nodes.items():
        if len(node.label) > MAX_LABEL_LENGTH:
            result.warnings.append(
                ValidationIssue(
                    code="LABEL_TOO_LONG",
                    message=(
                        f"Etykieta węzła '{node_id}' ma {len(node.label)} znaków; "
                        f"limit wynosi {MAX_LABEL_LENGTH}."
                    ),
                    node_id=node_id,
                )
            )

    for edge in graph.edges:
        if len(edge.label) > MAX_LABEL_LENGTH:
            result.warnings.append(
                ValidationIssue(
                    code="LABEL_TOO_LONG",
                    message=(
                        f"Etykieta krawędzi '{edge.source} -> {edge.target}' "
                        f"ma {len(edge.label)} znaków; "
                        f"limit wynosi {MAX_LABEL_LENGTH}."
                    ),
                )
            )

    node_to_subgraph: dict[str, str] = {}

    for subgraph_id, subgraph in graph.subgraphs.items():
        if not subgraph.node_ids:
            result.warnings.append(
                ValidationIssue(
                    code="SUBGRAPH_EMPTY",
                    message=f"Grupa '{subgraph_id}' nie zawiera żadnych węzłów.",
                )
            )
            continue

        for node_id in subgraph.node_ids:
            if node_id not in graph.nodes:
                message = (
                    f"Grupa '{subgraph_id}' wskazuje nieistniejący "
                    f"węzeł '{node_id}'."
                )
                matches = _closest_matches(node_id, graph.nodes.keys(), limit=1)
                if matches:
                    message += f" Czy chodziło o '{matches[0]}'?"
                result.errors.append(
                    ValidationIssue(
                        code="SUBGRAPH_UNKNOWN_NODE",
                        message=message,
                        node_id=node_id,
                    )
                )

            previous_subgraph = node_to_subgraph.get(node_id)
            if previous_subgraph is None:
                node_to_subgraph[node_id] = subgraph_id
            else:
                result.errors.append(
                    ValidationIssue(
                        code="SUBGRAPH_CONFLICT",
                        message=(
                            f"Węzeł '{node_id}' należy do grup "
                            f"'{previous_subgraph}' i '{subgraph_id}'."
                        ),
                        node_id=node_id,
                    )
                )

    return result
