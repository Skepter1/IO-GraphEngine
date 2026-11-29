import { useState } from "react";
import "./App.css";

export default function App() {
  const [source, setSource] = useState("");
  const [status, setStatus] = useState("Gotowe");

  async function handleGenerate() {
    setStatus("Wysyłanie do Flaska...");
    //fetch("http://127.0.0.1:8000/api/layout", ...) później
    setStatus(`Znaków w opisie: ${source.length}`);
  }

  function handleClear() {
    setSource("");
    setStatus("Wyczyszczono");
  }

  return (
    <div className="mainContainer">
      <nav className="editorNav" aria-label="Nawigacja edytora">
        <div className="editorNavLeft">
          <span className="editorTitle">Edytor schematu</span>
          <span className="editorStatus">{status}</span>
        </div>

        <div className="editorNavActions">
          <button
            type="button"
            className="secondaryBtn"
            onClick={() => setSource("[Start] -> [Proces] -> [Koniec]")}
          >
            Przykład
          </button>
          <button
            type="button"
            className="secondaryBtn"
            onClick={handleClear}
          >
            Wyczyść
          </button>
          <button
            type="button"
            className="primaryBtn"
            onClick={handleGenerate}
          >
            Generuj schemat
          </button>
        </div>
      </nav>

      <div className="panelsRow">
        <div className="textContainer">
          <textarea
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Wpisz opis diagramu..."
          />
        </div>
        <div className="svgContainer" />
      </div>
    </div>
  );
}