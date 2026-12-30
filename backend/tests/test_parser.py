import sys
from pathlib import Path
import pytest

# Dodanie katalogu backend do ścieżki importów
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from parser import (
    DSLSyntaxError,
    DSLSyntaxErrors,
    _closest_matches,
    _levenshtein_distance,
    parse_dsl,
)

def test_parse_valid_dsl_with_comments_and_attributes():
    code = """
    # Komentarz testowy
    start [shape=circle, label="Start procesu"]
    dec   [shape=diamond, label="Czy OK?"]
    
    start -> dec [label="Dalej"]
    """
    g = parse_dsl(code)
    assert len(g.nodes) == 2
    assert g.nodes["start"].shape == "circle"
    assert g.nodes["start"].label == "Start procesu"
    assert g.nodes["dec"].shape == "diamond"
    assert len(g.edges) == 1
    assert g.edges[0].label == "Dalej"


def test_parse_inline_comment_on_edge():
    graph = parse_dsl("a -> b # komentarz")

    assert len(graph.edges) == 1
    assert graph.edges[0].source == "a"
    assert graph.edges[0].target == "b"


def test_parse_inline_comment_on_node():
    graph = parse_dsl("a [shape=circle] # komentarz")

    assert graph.nodes["a"].shape == "circle"


def test_parse_comment_after_edge_label():
    graph = parse_dsl('a -> b [label="Tak"] # komentarz')

    assert graph.edges[0].label == "Tak"


def test_parse_hash_inside_quoted_label_is_preserved():
    graph = parse_dsl('a [label="C#"]')

    assert graph.nodes["a"].label == "C#"


def test_parse_comment_after_quoted_label():
    graph = parse_dsl('a [label="Start #1"] # komentarz')

    assert graph.nodes["a"].label == "Start #1"


def test_parse_comment_only_source_returns_empty_graph():
    graph = parse_dsl("   # komentarz\n# drugi komentarz")

    assert graph.nodes == {}
    assert graph.edges == []


def test_parse_label_with_comma():
    graph = parse_dsl('a [label="Start, etap 1"]')

    assert graph.nodes["a"].label == "Start, etap 1"


def test_parse_multiple_attributes_with_comma_in_label():
    graph = parse_dsl('a [shape=diamond, label="Czy OK, czy nie?"]')

    assert graph.nodes["a"].shape == "diamond"
    assert graph.nodes["a"].label == "Czy OK, czy nie?"


def test_parse_edge_label_with_comma():
    graph = parse_dsl('a -> b [label="Tak, kontynuuj"]')

    assert graph.edges[0].label == "Tak, kontynuuj"


def test_parse_label_with_polish_characters_and_comma():
    graph = parse_dsl('a [label="żółć, gęś jabłko"]')

    assert graph.nodes["a"].label == "żółć, gęś jabłko"


def test_parse_label_with_leading_and_trailing_comma():
    graph = parse_dsl('a [label=",x,"]')

    assert graph.nodes["a"].label == ",x,"


def test_parse_attribute_after_quoted_comma():
    graph = parse_dsl('a [label="x, y", shape=circle]')

    assert graph.nodes["a"].label == "x, y"
    assert graph.nodes["a"].shape == "circle"


def test_parse_escaped_quotes_in_label():
    graph = parse_dsl('a [label="say \\"hi\\""]')

    assert graph.nodes["a"].label == 'say "hi"'


def test_parse_escaped_quotes_and_comma_in_label():
    graph = parse_dsl('a [label="say \\"hi, there\\""]')

    assert graph.nodes["a"].label == 'say "hi, there"'


def test_parse_escaped_quotes_in_edge_label():
    graph = parse_dsl('a -> b [label="say \\"go\\""]')

    assert graph.edges[0].label == 'say "go"'


def test_parse_escaped_backslash_in_label():
    graph = parse_dsl('a [label="C:\\\\temp"]')

    assert graph.nodes["a"].label == "C:\\temp"


def test_parse_escaped_quote_with_comment_after_label():
    graph = parse_dsl('a [label="say \\"hi\\" # inside"] # comment')

    assert graph.nodes["a"].label == 'say "hi" # inside'


def test_parse_polish_label_with_comma_and_escaped_quotes():
    graph = parse_dsl('a [label="Żółć, gęś \\"jaźń\\""]')

    assert graph.nodes["a"].label == 'Żółć, gęś "jaźń"'


def test_parse_multiple_attributes_with_polish_and_escaped_quotes():
    graph = parse_dsl(
        'a [shape=diamond, label="Czy \\"OK\\", czy nie?"] # komentarz'
    )

    assert graph.nodes["a"].shape == "diamond"
    assert graph.nodes["a"].label == 'Czy "OK", czy nie?'


def test_parse_edge_label_with_polish_comma_and_escaped_quotes():
    graph = parse_dsl('a -> b [label="Żółć, \\"gęś\\""] # komentarz')

    assert graph.edges[0].label == 'Żółć, "gęś"'


def test_parse_hash_inside_quoted_label_with_escaped_quotes():
    graph = parse_dsl('a [label="C# \\"sharp\\""] # comment')

    assert graph.nodes["a"].label == 'C# "sharp"'


def test_parse_escaped_backslash_with_comma_and_polish():
    graph = parse_dsl('a [label="C:\\\\temp, Żółć"]')

    assert graph.nodes["a"].label == "C:\\temp, Żółć"


@pytest.mark.parametrize("bad_code, expected_line", [
    ("a [shape=triangle]", 1),
    ("a -> b\nc [label=bez_cudzyslowu_i ze spacjami]", 2),
    ("a -> -> b", 1),
])
def test_parse_dsl_syntax_errors_line_numbers(bad_code, expected_line):
    with pytest.raises(DSLSyntaxError) as exc_info:
        parse_dsl(bad_code)
    assert exc_info.value.line_num == expected_line


@pytest.mark.parametrize(
    "bad_code, expected_code",
    [
        ("a -> -> b", "E001"),
        ("a b", "E002"),
        ("a [label=bez spacji]", "E003"),
        ("a [shape=triangle]", "E004"),
        ('a [label="X"]\na [label="Y"]', "E005"),
    ],
)
def test_parse_dsl_error_codes(bad_code, expected_code):
    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl(bad_code)

    assert exc_info.value.errors[0].code == expected_code


@pytest.mark.parametrize(
    "bad_code, expected_line, expected_column, expected_code",
    [
        ("a [shape=triangle]", 1, 4, "E004"),
        ("    a [shape=triangle]", 1, 8, "E004"),
        ("a -> -> b", 1, 1, "E001"),
        ("a b", 1, 1, "E002"),
        ("a [label=bez spacji]", 1, 4, "E003"),
        ("a -> b [label=bez spacji]", 1, 9, "E003"),
        ("a -> b\n  c [label=bez spacji]", 2, 6, "E003"),
        ('a [label="X"]\na [label="Y"]', 2, 1, "E005"),
    ],
)
def test_parse_dsl_error_positions(
    bad_code, expected_line, expected_column, expected_code
):
    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl(bad_code)

    error = exc_info.value.errors[0]
    assert error.line == expected_line
    assert error.column == expected_column
    assert error.code == expected_code


def test_parse_collects_multiple_errors():
    code = "a [shape=triangle]\nb [shape=hexagon]\nc [shape=square]"

    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl(code)

    errors = exc_info.value.errors
    assert [error.line for error in errors] == [1, 2, 3]
    assert [error.column for error in errors] == [4, 4, 4]
    assert all("Nieznany kształt" in error.message for error in errors)


def test_parse_multiple_errors_preserves_first_error_compatibility():
    code = "a [shape=triangle]\nb [shape=hexagon]"

    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl(code)

    assert isinstance(exc_info.value, DSLSyntaxError)
    assert exc_info.value.line_num == 1
    assert exc_info.value.column == 4
    assert "triangle" in exc_info.value.message


def test_parse_collects_errors_from_independent_lines():
    code = "a -> -> b\nc [shape=triangle]"

    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl(code)

    assert [error.line for error in exc_info.value.errors] == [1, 2]


def test_parse_dsl_rejects_duplicate_node():
    code = 'a [label="X"]\na [label="Y"]'

    with pytest.raises(DSLSyntaxError) as exc_info:
        parse_dsl(code)

    assert exc_info.value.line_num == 2
    assert "już zadeklarowany" in exc_info.value.message


def test_parse_dsl_allows_explicit_node_after_edge():
    graph = parse_dsl('a -> b\na [shape=circle, label="Start"]')

    assert graph.nodes["a"].shape == "circle"
    assert graph.nodes["a"].label == "Start"
    assert len(graph.edges) == 1


def test_parse_dsl_deduplicates_duplicate_edges():
    graph = parse_dsl("a -> b\na -> b")

    assert len(graph.edges) == 1
    assert graph.adjacency_list["a"] == ["b"]


def test_parse_dsl_keeps_edges_with_different_labels():
    graph = parse_dsl('a -> b [label="Tak"]\na -> b [label="Nie"]')

    assert len(graph.edges) == 2


def test_parse_dsl_self_loop_sets_has_cycle():
    graph = parse_dsl("a -> a")

    assert graph.adjacency_list["a"] == ["a"]
    assert graph.has_cycle() is True


def test_parse_dsl_empty_input_returns_empty_graph():
    graph = parse_dsl("")

    assert graph.nodes == {}
    assert graph.edges == []
    assert graph.has_cycle() is False


def test_parse_dsl_allows_empty_label():
    graph = parse_dsl('a [label=""]')

    assert graph.nodes["a"].label == ""


def test_parse_dsl_rejects_duplicate_node_after_implicit_declaration():
    code = 'a -> b\na [label="X"]\na [label="Y"]'

    with pytest.raises(DSLSyntaxError) as exc_info:
        parse_dsl(code)

    assert exc_info.value.line_num == 3


def test_parse_warns_about_unknown_node_attribute():
    graph = parse_dsl("a [color=red]")

    assert graph.nodes["a"].label == "a"
    assert graph.warnings == [
        {
            "line": 1,
            "column": 4,
            "code": "W001",
            "message": "Nieznany atrybut 'color' w węźle 'a'.",
            "node_id": None,
        }
    ]


def test_parse_warns_about_unknown_edge_attribute():
    graph = parse_dsl("a -> b [color=red]")

    assert len(graph.edges) == 1
    assert graph.warnings[0]["code"] == "W001"
    assert graph.warnings[0]["line"] == 1
    assert "color" in graph.warnings[0]["message"]


def test_parse_warns_for_each_unknown_attribute():
    graph = parse_dsl("a [color=red, style=bold]")

    assert len(graph.warnings) == 2
    assert [warning["code"] for warning in graph.warnings] == ["W001", "W001"]


def test_parse_known_attributes_do_not_warn():
    graph = parse_dsl(
        'a [shape=circle, label="Start"]\na -> b [label="Dalej"]'
    )

    assert graph.warnings == []


def test_parse_arrow_inside_label_is_node():
    graph = parse_dsl('a [label="x->y"]')

    assert graph.nodes["a"].label == "x->y"
    assert graph.edges == []


def test_parse_arrow_inside_edge_label():
    graph = parse_dsl('a -> b [label="x->y"]')

    assert graph.edges[0].label == "x->y"


def test_parse_arrow_inside_label_with_comment():
    graph = parse_dsl('a [label="x->y"] # komentarz')

    assert graph.nodes["a"].label == "x->y"


def test_parse_invalid_edge_still_returns_e001():
    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl("a -> -> b")

    assert exc_info.value.errors[0].code == "E001"


def test_parse_group_with_members():
    code = """group backend [label="Backend"] {
        api
        parser
    }"""

    graph = parse_dsl(code)

    assert list(graph.subgraphs) == ["backend"]
    subgraph = graph.subgraphs["backend"]
    assert subgraph.label == "Backend"
    assert subgraph.node_ids == ["api", "parser"]
    assert graph.to_dict()["subgraphs"] == [
        {
            "id": "backend",
            "label": "Backend",
            "node_ids": ["api", "parser"],
        }
    ]


def test_parse_group_default_label_is_id():
    graph = parse_dsl("group backend {\napi\n}")

    assert graph.subgraphs["backend"].label == "backend"


def test_parse_group_before_node_declarations():
    code = """group backend {
        api
    }
    api [shape=circle, label="API"]"""

    graph = parse_dsl(code)

    assert graph.subgraphs["backend"].node_ids == ["api"]
    assert graph.nodes["api"].shape == "circle"
    assert graph.nodes["api"].label == "API"


def test_parse_group_with_empty_members():
    graph = parse_dsl("group backend {\n}")

    assert graph.subgraphs["backend"].node_ids == []


def test_parse_multiple_groups():
    code = """group backend {
        api
    }
    group frontend {
        editor
    }"""

    graph = parse_dsl(code)

    assert list(graph.subgraphs) == ["backend", "frontend"]
    assert graph.subgraphs["backend"].node_ids == ["api"]
    assert graph.subgraphs["frontend"].node_ids == ["editor"]


def test_parse_group_warns_about_unknown_attribute():
    code = """group backend [color=red] {
        api
    }"""

    graph = parse_dsl(code)

    assert graph.warnings == [
        {
            "line": 1,
            "column": 16,
            "code": "W001",
            "message": "Nieznany atrybut 'color' w grupie 'backend'.",
            "node_id": None,
        }
    ]


def test_parse_group_rejects_duplicate_group_id():
    code = """group backend {
        api
    }
    group backend {
        parser
    }"""

    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl(code)

    error = exc_info.value.errors[0]
    assert error.code == "E007"
    assert error.line == 4


def test_parse_group_rejects_unclosed_group():
    code = """group backend {
        api"""

    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl(code)

    error = exc_info.value.errors[0]
    assert error.code == "E006"
    assert error.line == 1
    assert "nie została zamknięta" in error.message


def test_parse_group_rejects_stray_closing_brace():
    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl("}")

    assert exc_info.value.errors[0].code == "E006"


def test_parse_group_rejects_nested_group():
    code = """group outer {
        group inner {
            api
        }
    }"""

    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl(code)

    error = exc_info.value.errors[0]
    assert error.code == "E006"
    assert error.line == 2


def test_parse_group_rejects_duplicate_member():
    code = """group backend {
        api
        api
    }"""

    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl(code)

    error = exc_info.value.errors[0]
    assert error.code == "E006"
    assert error.line == 3


def test_parse_group_rejects_non_member_line():
    code = """group backend {
        api -> parser
    }"""

    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl(code)

    error = exc_info.value.errors[0]
    assert error.code == "E006"
    assert error.line == 2


def test_parse_node_named_group_still_works():
    graph = parse_dsl("group [shape=circle]")

    assert graph.nodes["group"].shape == "circle"


@pytest.mark.parametrize(
    "left, right, expected",
    [
        ("", "", 0),
        ("cat", "cut", 1),
        ("dimond", "diamond", 1),
        ("kitten", "sitting", 3),
        ("", "abc", 3),
    ],
)
def test_levenshtein_distance(left, right, expected):
    assert _levenshtein_distance(left, right) == expected


def test_closest_matches_returns_nearest_candidates():
    matches = _closest_matches(
        "dimond", {"rect", "circle", "diamond"}, limit=2
    )

    assert matches == ["diamond"]


def test_closest_matches_respects_limit_and_max_distance():
    assert _closest_matches("bar", {"baz", "car", "foo"}, limit=2) == [
        "baz",
        "car",
    ]
    assert _closest_matches("triangle", {"rect", "circle", "diamond"}) == []


@pytest.mark.parametrize(
    "shape, expected",
    [
        ("circel", "circle"),
        ("dimond", "diamond"),
        ("Rect", "rect"),
    ],
)
def test_parse_unknown_shape_suggests_closest_shape(shape, expected):
    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl(f"a [shape={shape}]")

    error = exc_info.value.errors[0]
    assert error.code == "E004"
    assert f"Czy chodziło o '{expected}'?" in error.message


def test_parse_unknown_shape_without_close_match_has_no_suggestion():
    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl("a [shape=triangle]")

    assert "Czy chodziło o" not in exc_info.value.errors[0].message


@pytest.mark.parametrize(
    "code, expected_message",
    [
        (
            'a [labl="Start"]',
            "Nieznany atrybut 'labl' w węźle 'a'. Czy chodziło o 'label'?",
        ),
        (
            'a -> b [labl="Tak"]',
            "Nieznany atrybut 'labl' w krawędzi 'a -> b'. Czy chodziło o 'label'?",
        ),
        (
            'group backend [labl="Backend"] {\na\n}',
            "Nieznany atrybut 'labl' w grupie 'backend'. Czy chodziło o 'label'?",
        ),
    ],
)
def test_parse_unknown_attribute_suggests_closest_attribute(
    code, expected_message
):
    graph = parse_dsl(code)

    assert len(graph.warnings) == 1
    assert graph.warnings[0]["code"] == "W001"
    assert graph.warnings[0]["message"] == expected_message


def test_parse_unknown_shape_attribute_suggests_shape():
    graph = parse_dsl("a [shap=circle]")

    assert graph.warnings[0]["message"] == (
        "Nieznany atrybut 'shap' w węźle 'a'. Czy chodziło o 'shape'?"
    )


def test_parse_malformed_attribute_suggests_closest_attribute():
    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl('a [labl "Start"]')

    error = exc_info.value.errors[0]
    assert error.code == "E003"
    assert "Czy chodziło o 'label'?" in error.message


def test_parse_malformed_known_attribute_has_no_suggestion():
    with pytest.raises(DSLSyntaxErrors) as exc_info:
        parse_dsl("a [label=bez spacji]")

    assert "Czy chodziło o" not in exc_info.value.errors[0].message


def test_parse_similar_valid_node_ids_do_not_warn():
    graph = parse_dsl("n1 [shape=circle]\nn2 [shape=circle]\nn1 -> n2")

    assert graph.warnings == []
    assert list(graph.nodes) == ["n1", "n2"]
