export type AppView = "workspace" | "examples" | "cheatsheet";
export type ApiStatus = "checking" | "online" | "offline";

interface NavbarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  apiStatus: ApiStatus;
  onCheckApiHealth: () => void;
  examplesCount?: number;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: "workspace", label: "Obszar roboczy" },
  { id: "examples", label: "Galeria przykładów" },
  { id: "cheatsheet", label: "Ściągawka składni" },
];

const API_STATUS_META: Record<
  ApiStatus,
  { label: string; modifier: string; title: string }
> = {
  checking: {
    label: "Sprawdzanie API...",
    modifier: "apiStatusBtn--checking",
    title: "Trwa sprawdzanie połączenia z backendem",
  },
  online: {
    label: "API połączone",
    modifier: "apiStatusBtn--online",
    title: "Backend odpowiada poprawnie — kliknij, aby sprawdzić ponownie",
  },
  offline: {
    label: "API offline",
    modifier: "apiStatusBtn--offline",
    title: "Brak połączenia z backendem — kliknij, aby ponowić próbę",
  },
};

export default function Navbar({
  activeView,
  onChangeView,
  apiStatus,
  onCheckApiHealth,
  examplesCount,
}: NavbarProps) {
  const statusMeta = API_STATUS_META[apiStatus];

  return (
    <header className="appNavbar">
      <div className="navbarBrand">
        <span className="navbarBrandMark" aria-hidden="true">
          ◈
        </span>
        <span className="navbarBrandText">IO GraphEngine</span>
      </div>

      <nav className="navbarTabs" aria-label="Główna nawigacja">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;

          return (
            <button
              key={item.id}
              type="button"
              className={
                isActive ? "navbarTab navbarTab--active" : "navbarTab"
              }
              aria-current={isActive ? "page" : undefined}
              onClick={() => onChangeView(item.id)}
            >
              <span>{item.label}</span>
              {item.id === "examples" && examplesCount !== undefined && (
                <span className="navbarTabCount">{examplesCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        className={`apiStatusBtn ${statusMeta.modifier}`}
        onClick={onCheckApiHealth}
        disabled={apiStatus === "checking"}
        title={statusMeta.title}
        aria-live="polite"
      >
        <span className="apiStatusDot" aria-hidden="true" />
        <span>{statusMeta.label}</span>
      </button>
    </header>
  );
}