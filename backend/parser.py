import re
from dataclasses import dataclass
from typing import Dict
from models import ALLOWED_SHAPES, Edge, Graph, Node


class DSLSyntaxError(Exception):
    def __init__(self, line_num: int, message: str, code: str = "E000"):
        self.line_num = line_num
        self.message = message
        self.code = code
        super().__init__(f"Błąd składni w linii {line_num}: {message}")


@dataclass
class ParseError:
    line: int
    code: str
    message: str

    def to_dict(self) -> dict:
        return {"line": self.line, "code": self.code, "message": self.message}


class DSLSyntaxErrors(DSLSyntaxError):
    def __init__(self, errors: list[ParseError]):
        self.errors = errors
        first = errors[0]
        super().__init__(first.line, first.message, first.code)


NODE_PATTERN = re.compile(r"^([a-zA-Z0-9_]+)\s*(?:\[(.*)\])?$")
EDGE_PATTERN = re.compile(r"^([a-zA-Z0-9_]+)\s*->\s*([a-zA-Z0-9_]+)\s*(?:\[(.*)\])?$")
ATTR_PATTERN = re.compile(r'([a-zA-Z_]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([a-zA-Z0-9_]+))')

NODE_ALLOWED_ATTRIBUTES = {"shape", "label"}
EDGE_ALLOWED_ATTRIBUTES = {"label"}


def _collect_unknown_attributes(
    attrs: Dict[str, str],
    allowed: set[str],
    line_num: int,
    target: str,
    graph: Graph,
) -> None:
    for key in attrs:
        if key not in allowed:
            graph.warnings.append({
                "line": line_num,
                "code": "W001",
                "message": f"Nieznany atrybut '{key}' w {target}.",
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


def _parse_attributes(raw_attrs: str, line_num: int) -> Dict[str, str]:
    attrs: Dict[str, str] = {}
    if not raw_attrs or not raw_attrs.strip():
        return attrs

    parts = _split_attributes(raw_attrs)
    for part in parts:
        match = ATTR_PATTERN.fullmatch(part)
        if not match:
            raise DSLSyntaxError(
                line_num, f"Niepoprawny atrybut: '{part}'", code="E003"
            )
        key = match.group(1)
        if match.group(2) is not None:
            val = _unescape_quoted_value(match.group(2))
        else:
            val = match.group(3)
        attrs[key] = val
    return attrs


def parse_dsl(source_code: str) -> Graph:
    graph = Graph()
    declared_node_ids: set[str] = set()
    errors: list[ParseError] = []

    for line_num, raw_line in enumerate(source_code.splitlines(), start=1):
        try:
            line = _strip_inline_comment(raw_line).strip()
            if not line:
                continue

            if "->" in line:
                edge_match = EDGE_PATTERN.fullmatch(line)
                if not edge_match:
                    raise DSLSyntaxError(
                        line_num,
                        f"Niepoprawna składnia połączenia: '{line}'",
                        code="E001",
                    )

                src, dst, raw_attrs = edge_match.groups()
                attrs = _parse_attributes(raw_attrs, line_num)
                _collect_unknown_attributes(
                    attrs,
                    EDGE_ALLOWED_ATTRIBUTES,
                    line_num,
                    f"krawędzi '{src} -> {dst}'",
                    graph,
                )
                edge = Edge(source=src, target=dst, label=attrs.get("label", ""))
                graph.add_edge(edge)
                continue

            node_match = NODE_PATTERN.fullmatch(line)
            if not node_match:
                raise DSLSyntaxError(
                    line_num, f"Nierozpoznana instrukcja: '{line}'", code="E002"
                )

            node_id, raw_attrs = node_match.groups()
            attrs = _parse_attributes(raw_attrs, line_num)
            _collect_unknown_attributes(
                attrs,
                NODE_ALLOWED_ATTRIBUTES,
                line_num,
                f"węźle '{node_id}'",
                graph,
            )

            shape = attrs.get("shape", "rect")
            if shape not in ALLOWED_SHAPES:
                raise DSLSyntaxError(
                    line_num,
                    f"Nieznany kształt '{shape}'. Dozwolone: {', '.join(sorted(ALLOWED_SHAPES))}",
                    code="E004",
                )

            label = attrs.get("label", node_id)
            if node_id in declared_node_ids:
                raise DSLSyntaxError(
                    line_num,
                    f"Węzeł '{node_id}' został już zadeklarowany.",
                    code="E005",
                )

            declared_node_ids.add(node_id)
            graph.add_node(Node(id=node_id, label=label, shape=shape))
        except DSLSyntaxError as exc:
            errors.append(ParseError(exc.line_num, exc.code, exc.message))

    if errors:
        raise DSLSyntaxErrors(errors)

    return graph