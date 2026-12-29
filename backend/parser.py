import re
from dataclasses import dataclass
from typing import Dict
from models import (
    ALLOWED_SHAPES,
    Edge,
    Graph,
    ModelValidationError,
    Node,
    Subgraph,
)


class DSLSyntaxError(Exception):
    def __init__(
        self,
        line_num: int,
        message: str,
        code: str = "E000",
        column: int = 1,
    ):
        self.line_num = line_num
        self.message = message
        self.code = code
        self.column = column
        super().__init__(f"Błąd składni w linii {line_num}: {message}")


@dataclass
class ParseError:
    line: int
    column: int
    code: str
    message: str

    def to_dict(self) -> dict:
        return {
            "line": self.line,
            "column": self.column,
            "code": self.code,
            "message": self.message,
        }


class DSLSyntaxErrors(DSLSyntaxError):
    def __init__(self, errors: list[ParseError]):
        self.errors = errors
        first = errors[0]
        super().__init__(first.line, first.message, first.code, first.column)


NODE_PATTERN = re.compile(r"^([a-zA-Z0-9_]+)\s*(?:\[(.*)\])?$")
EDGE_PATTERN = re.compile(r"^([a-zA-Z0-9_]+)\s*->\s*([a-zA-Z0-9_]+)\s*(?:\[(.*)\])?$")
ATTR_PATTERN = re.compile(r'([a-zA-Z_]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([a-zA-Z0-9_]+))')
GROUP_START_PATTERN = re.compile(r"^group\s+([a-zA-Z0-9_]+)\s*(?:\[(.*)\])?\s*\{$")
NODE_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_]+$")

NODE_ALLOWED_ATTRIBUTES = {"shape", "label"}
EDGE_ALLOWED_ATTRIBUTES = {"label"}
GROUP_ALLOWED_ATTRIBUTES = {"label"}


def _collect_unknown_attributes(
    attrs: Dict[str, str],
    allowed: set[str],
    line_num: int,
    target: str,
    graph: Graph,
    columns: Dict[str, int] | None = None,
) -> None:
    for key in attrs:
        if key not in allowed:
            message = f"Nieznany atrybut '{key}' w {target}."
            matches = _closest_matches(key, allowed, limit=1)
            if matches:
                message += f" Czy chodziło o '{matches[0]}'?"
            graph.warnings.append({
                "line": line_num,
                "column": columns.get(key) if columns else None,
                "code": "W001",
                "message": message,
                "node_id": None,
            })

def _strip_inline_comment(line: str) -> str:
    """Usuwa komentarz # tylko poza cudzysłowami."""
    in_quotes = False
    escaped = False

    for index, char in enumerate(line):
        if escaped:
            escaped = False
            continue

        if char == "\\" and in_quotes:
            escaped = True
            continue

        if char == '"':
            in_quotes = not in_quotes
            continue

        if char == "#" and not in_quotes:
            return line[:index].rstrip()

    return line

def _has_arrow_outside_quotes(line: str) -> bool:
    in_quotes = False
    escaped = False
    index = 0

    while index < len(line) - 1:
        char = line[index]

        if escaped:
            escaped = False
            index += 1
            continue

        if char == "\\" and in_quotes:
            escaped = True
            index += 1
            continue

        if char == '"':
            in_quotes = not in_quotes
            index += 1
            continue

        if not in_quotes and line[index:index + 2] == "->":
            return True

        index += 1

    return False


def _split_attributes(raw_attrs: str) -> list[str]:
    """Dzieli atrybuty po przecinkach tylko poza cudzysłowami."""
    parts: list[str] = []
    current: list[str] = []
    in_quotes = False
    escaped = False

    for char in raw_attrs:
        if escaped:
            current.append(char)
            escaped = False
            continue

        if char == "\\" and in_quotes:
            current.append(char)
            escaped = True
            continue

        if char == '"':
            in_quotes = not in_quotes
            current.append(char)
            continue

        if char == "," and not in_quotes:
            part = "".join(current).strip()
            if part:
                parts.append(part)
            current = []
            continue

        current.append(char)

    part = "".join(current).strip()
    if part:
        parts.append(part)

    return parts


def _unescape_quoted_value(value: str) -> str:
    """Zamienia \\" na " i \\\\ na \\"""
    result: list[str] = []
    escaped = False

    for char in value:
        if escaped:
            if char in ('"', "\\"):
                result.append(char)
            else:
                result.append("\\")
                result.append(char)
            escaped = False
            continue

        if char == "\\":
            escaped = True
            continue

        result.append(char)

    if escaped:
        result.append("\\")

    return "".join(result)


def _levenshtein_distance(left: str, right: str) -> int:
    """Odległość edycyjna Levenshteina między dwoma tekstami."""
    if len(left) < len(right):
        left, right = right, left

    previous = list(range(len(right) + 1))

    for i, left_char in enumerate(left, start=1):
        current = [i]
        for j, right_char in enumerate(right, start=1):
            insert_cost = current[j - 1] + 1
            delete_cost = previous[j] + 1
            replace_cost = previous[j - 1] + (left_char != right_char)
            current.append(min(insert_cost, delete_cost, replace_cost))
        previous = current

    return previous[-1]


def _closest_matches(
    value: str,
    candidates: set[str] | list[str],
    limit: int = 3,
    max_distance: int = 2,
) -> list[str]:
    scored = []
    for candidate in sorted(candidates):
        distance = _levenshtein_distance(value, candidate)
        if distance <= max_distance:
            scored.append((distance, candidate))

    scored.sort()
    return [candidate for _, candidate in scored[:limit]]


def _parse_attributes(
    raw_attrs: str,
    line_num: int,
    base_column: int,
    allowed_attributes: set[str] | None = None,
) -> tuple[Dict[str, str], Dict[str, int]]:
    attrs: Dict[str, str] = {}
    columns: Dict[str, int] = {}
    if not raw_attrs or not raw_attrs.strip():
        return attrs, columns

    parts = _split_attributes(raw_attrs)
    search_offset = 0
    for part in parts:
        part_index = raw_attrs.find(part, search_offset)
        if part_index == -1:
            part_index = search_offset
        search_offset = part_index + len(part)

        match = ATTR_PATTERN.fullmatch(part)
        if not match:
            message = f"Niepoprawny atrybut: '{part}'"
            if allowed_attributes:
                key_match = re.match(r"^([a-zA-Z_]+)", part)
                if key_match and key_match.group(1) not in allowed_attributes:
                    matches = _closest_matches(
                        key_match.group(1), allowed_attributes, limit=1
                    )
                    if matches:
                        message += f". Czy chodziło o '{matches[0]}'?"
            raise DSLSyntaxError(
                line_num,
                message,
                code="E003",
                column=base_column + part_index,
            )
        key = match.group(1)
        if match.group(2) is not None:
            val = _unescape_quoted_value(match.group(2))
        else:
            val = match.group(3)
        attrs[key] = val
        columns[key] = base_column + part_index

    return attrs, columns


def parse_dsl(source_code: str) -> Graph:
    graph = Graph()
    declared_node_ids: set[str] = set()
    errors: list[ParseError] = []

    current_group: Subgraph | None = None
    group_start_line = 0
    group_start_column = 1

    for line_num, raw_line in enumerate(source_code.splitlines(), start=1):
        try:
            line = _strip_inline_comment(raw_line).strip()
            if not line:
                continue

            indent = len(raw_line) - len(raw_line.lstrip())
            line_column = indent + 1

            if current_group is not None:
                if line == "}":
                    group = current_group
                    current_group = None

                    if group.id in graph.subgraphs:
                        raise DSLSyntaxError(
                            group_start_line,
                            f"Grupa '{group.id}' została już zadeklarowana.",
                            code="E007",
                            column=group_start_column,
                        )

                    try:
                        graph.add_subgraph(group)
                    except ModelValidationError as exc:
                        raise DSLSyntaxError(
                            group_start_line,
                            str(exc),
                            code="E006",
                            column=group_start_column,
                        )
                    continue

                if not NODE_ID_PATTERN.fullmatch(line):
                    raise DSLSyntaxError(
                        line_num,
                        f"Niepoprawny element grupy '{current_group.id}': '{line}'",
                        code="E006",
                        column=line_column,
                    )

                if line in current_group.node_ids:
                    raise DSLSyntaxError(
                        line_num,
                        f"Węzeł '{line}' został już dodany do grupy '{current_group.id}'.",
                        code="E006",
                        column=line_column,
                    )

                current_group.node_ids.append(line)
                continue

            if line == "}":
                raise DSLSyntaxError(
                    line_num,
                    "Zamknięcie grupy bez rozpoczętego bloku 'group'.",
                    code="E006",
                    column=line_column,
                )

            group_match = GROUP_START_PATTERN.fullmatch(line)
            if group_match:
                group_id, raw_attrs = group_match.groups()
                attrs_start = group_match.start(2)
                attrs_base_column = (
                    indent + attrs_start + 1 if attrs_start >= 0 else line_column
                )
                attrs, attr_columns = _parse_attributes(
                    raw_attrs,
                    line_num,
                    attrs_base_column,
                    GROUP_ALLOWED_ATTRIBUTES,
                )
                _collect_unknown_attributes(
                    attrs,
                    GROUP_ALLOWED_ATTRIBUTES,
                    line_num,
                    f"grupie '{group_id}'",
                    graph,
                    columns=attr_columns,
                )

                current_group = Subgraph(
                    id=group_id,
                    label=attrs.get("label", group_id),
                )
                group_start_line = line_num
                group_start_column = indent + group_match.start(1) + 1
                continue

            edge_match = EDGE_PATTERN.fullmatch(line)
            if edge_match:
                src, dst, raw_attrs = edge_match.groups()
                attrs_start = edge_match.start(3)
                attrs_base_column = (
                    indent + attrs_start + 1 if attrs_start >= 0 else line_column
                )
                attrs, attr_columns = _parse_attributes(
                    raw_attrs,
                    line_num,
                    attrs_base_column,
                    EDGE_ALLOWED_ATTRIBUTES,
                )
                _collect_unknown_attributes(
                    attrs,
                    EDGE_ALLOWED_ATTRIBUTES,
                    line_num,
                    f"krawędzi '{src} -> {dst}'",
                    graph,
                    columns=attr_columns,
                )
                edge = Edge(source=src, target=dst, label=attrs.get("label", ""))
                graph.add_edge(edge)
                continue

            node_match = NODE_PATTERN.fullmatch(line)
            if node_match:
                node_id, raw_attrs = node_match.groups()
                attrs_start = node_match.start(2)
                attrs_base_column = (
                    indent + attrs_start + 1 if attrs_start >= 0 else line_column
                )
                attrs, attr_columns = _parse_attributes(
                    raw_attrs,
                    line_num,
                    attrs_base_column,
                    NODE_ALLOWED_ATTRIBUTES,
                )
                _collect_unknown_attributes(
                    attrs,
                    NODE_ALLOWED_ATTRIBUTES,
                    line_num,
                    f"węźle '{node_id}'",
                    graph,
                    columns=attr_columns,
                )

                shape = attrs.get("shape", "rect")
                if shape not in ALLOWED_SHAPES:
                    allowed = ", ".join(sorted(ALLOWED_SHAPES))
                    message = f"Nieznany kształt '{shape}'. Dozwolone: {allowed}."
                    matches = _closest_matches(shape, ALLOWED_SHAPES, limit=1)
                    if matches:
                        message += f" Czy chodziło o '{matches[0]}'?"
                    raise DSLSyntaxError(
                        line_num,
                        message,
                        code="E004",
                        column=attr_columns.get("shape", line_column),
                    )

                label = attrs.get("label", node_id)
                if node_id in declared_node_ids:
                    raise DSLSyntaxError(
                        line_num,
                        f"Węzeł '{node_id}' został już zadeklarowany.",
                        code="E005",
                        column=indent + node_match.start(1) + 1,
                    )

                declared_node_ids.add(node_id)
                graph.add_node(Node(id=node_id, label=label, shape=shape))
                continue

            if _has_arrow_outside_quotes(line):
                raise DSLSyntaxError(
                    line_num,
                    f"Niepoprawna składnia połączenia: '{line}'",
                    code="E001",
                    column=line_column,
                )

            raise DSLSyntaxError(
                line_num,
                f"Nierozpoznana instrukcja: '{line}'",
                code="E002",
                column=line_column,
            )
        except DSLSyntaxError as exc:
            errors.append(
                ParseError(exc.line_num, exc.column, exc.code, exc.message)
            )

    if current_group is not None:
        errors.append(
            ParseError(
                group_start_line,
                group_start_column,
                "E006",
                f"Grupa '{current_group.id}' nie została zamknięta.",
            )
        )

    if errors:
        raise DSLSyntaxErrors(errors)

    return graph