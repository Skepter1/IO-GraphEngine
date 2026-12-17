import { useState, type RefObject } from "react";

interface CodeEditorProps {
  value: string;
  onChange: (nextValue: string) => void;
  errorLines?: number[];
  warningLines?: number[];
  disabled?: boolean;
  placeholder?: string;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
}

const LINE_HEIGHT_PX = 22;
const PADDING_TOP_PX = 12;

function normalizeLineNumbers(
  lines: number[] | undefined,
  lineCount: number,
  excluded?: Set<number>
): number[] {
  if (!lines || lines.length === 0) return [];

  const unique = new Set<number>();
  for (const line of lines) {
    if (
      Number.isInteger(line) &&
      line >= 1 &&
      line <= lineCount &&
      !excluded?.has(line)
    ) {
      unique.add(line);
    }
  }

  return Array.from(unique);
}

export default function CodeEditor({
  value,
  onChange,
  errorLines,
  warningLines,
  disabled = false,
  placeholder = "Wpisz opis diagramu, np. A -> B",
  textareaRef,
}: CodeEditorProps) {
  const [scrollTop, setScrollTop] = useState(0);

  const lineCount = Math.max(1, value.split("\n").length);
  const lineNumbers = Array.from({ length: lineCount }, (_, idx) => idx + 1);

  const validErrorLines = normalizeLineNumbers(errorLines, lineCount);
  const errorLineSet = new Set(validErrorLines);

  const validWarningLines = normalizeLineNumbers(
    warningLines,
    lineCount,
    errorLineSet
  );
  const warningLineSet = new Set(validWarningLines);

  return (
    <div className="codeEditor">
      <div className="codeEditorGutter" aria-hidden="true">
        <div
          className="codeEditorGutterInner"
          style={{ transform: `translateY(-${scrollTop}px)` }}
        >
          {lineNumbers.map((lineNum) => {
            const isError = errorLineSet.has(lineNum);
            const isWarning = warningLineSet.has(lineNum);

            const className = isError
              ? "codeEditorLineNum codeEditorLineNum--error"
              : isWarning
                ? "codeEditorLineNum codeEditorLineNum--warning"
                : "codeEditorLineNum";

            return (
              <div key={lineNum} className={className}>
                {lineNum}
              </div>
            );
          })}
        </div>
      </div>

      <div className="codeEditorBody">
        {validErrorLines.map((line) => (
          <div
            key={`err-${line}`}
            className="codeEditorLineHighlight codeEditorLineHighlight--error"
            style={{
              top: `${(line - 1) * LINE_HEIGHT_PX + PADDING_TOP_PX - scrollTop}px`,
              height: `${LINE_HEIGHT_PX}px`,
            }}
          />
        ))}

        {validWarningLines.map((line) => (
          <div
            key={`warn-${line}`}
            className="codeEditorLineHighlight codeEditorLineHighlight--warning"
            style={{
              top: `${(line - 1) * LINE_HEIGHT_PX + PADDING_TOP_PX - scrollTop}px`,
              height: `${LINE_HEIGHT_PX}px`,
            }}
          />
        ))}

        <textarea
          ref={textareaRef}
          className="codeEditorTextarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          placeholder={placeholder}
          disabled={disabled}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
        />
      </div>
    </div>
  );
}