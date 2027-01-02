export type AppView = "workspace" | "examples" | "cheatsheet";
export type ApiStatus = "checking" | "online" | "offline";
export type Theme = "dark" | "light";

interface NavbarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  apiStatus: ApiStatus;
  onCheckApiHealth: () => void;
  theme: Theme;
  onToggleTheme: () => void;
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

function SunIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export default function Navbar({
  activeView,
  onChangeView,
  apiStatus,
  onCheckApiHealth,
  theme,
  onToggleTheme,
  examplesCount,
}: NavbarProps) {
  const statusMeta = API_STATUS_META[apiStatus];
  const isDark = theme === "dark";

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

      <div className="navbarActions">
        <button
          type="button"
          className="themeToggleBtn"
          onClick={onToggleTheme}
          aria-pressed={!isDark}
          aria-label={
            isDark ? "Przełącz na motyw jasny" : "Przełącz na motyw ciemny"
          }
          title={
            isDark ? "Przełącz na motyw jasny" : "Przełącz na motyw ciemny"
          }
        >
          {isDark ? <SunIcon /> : <MoonIcon />}
          <span>{isDark ? "Jasny" : "Ciemny"}</span>
        </button>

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
      </div>
    </header>
  );
}