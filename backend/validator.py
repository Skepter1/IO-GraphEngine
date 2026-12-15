from dataclasses import dataclass, field

from models import Graph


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

    return result
