import { useState } from "react";

interface CodeEditorProps {
  value: string;
  onChange: (nextValue: string) => void;
  errorLine?: number;
  disabled?: boolean;
  placeholder?: string;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
}

// Stałe muszą zgadzać się z wartościami line-height i padding-top w CSS
const LINE_HEIGHT_PX = 22;
const PADDING_TOP_PX = 12;

export default function CodeEditor({
  value,
  onChange,
  errorLine,
  disabled = false,
  placeholder = "Wpisz opis diagramu, np. A -> B",
  textareaRef,
}: CodeEditorProps) {
  const [scrollTop, setScrollTop] = useState(0);

  const lineCount = Math.max(1, value.split("\n").length);
  const lineNumbers = Array.from({ length: lineCount }, (_, idx) => idx + 1);

  const hasValidErrorLine =
    errorLine !== undefined && errorLine >= 1 && errorLine <= lineCount;

  const highlightTop = hasValidErrorLine
    ? (errorLine - 1) * LINE_HEIGHT_PX + PADDING_TOP_PX - scrollTop
    : 0;

  return (
    <div className="codeEditor">
      <div className="codeEditorGutter" aria-hidden="true">
        <div
          className="codeEditorGutterInner"
          style={{ transform: `translateY(-${scrollTop}px)` }}
        >
          {lineNumbers.map((lineNum) => {
            const isError = hasValidErrorLine && lineNum === errorLine;
            return (
              <div
                key={lineNum}
                className={
                  isError
                    ? "codeEditorLineNum codeEditorLineNum--error"
                    : "codeEditorLineNum"
                }
              >
                {lineNum}
              </div>
            );
          })}
        </div>
      </div>

      <div className="codeEditorBody">
        {hasValidErrorLine && (
          <div
            className="codeEditorErrorHighlight"
            style={{
              top: `${highlightTop}px`,
              height: `${LINE_HEIGHT_PX}px`,
            }}
          />
        )}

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