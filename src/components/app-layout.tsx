import { MaterialToneContext } from "@/lib/use-material-light";
import { UTILITY_AREAS } from "@/lib/utility-areas";
import { SelectionGroup } from "@/components/selection-plate";
import { MobileMoreMenu } from "@/components/mobile-more-menu";
import { CORE_SURFACES } from "@/lib/feature-flags";
import { createLatestRequestGate } from "@/lib/latest-request";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import {
  Home,
  Users,
  LogOut,
  Menu,
  Crown,
  Swords,
  Eye,
  Settings,
  ChevronsLeft,
  ChevronsRight,
  CloudOff,
  EyeOff,
  ChevronRight,
  UserRound,
  Check,
  Mail,
  ShieldCheck,
  LibraryBig,
  MonitorDown,
  Share2,
  CircleCheck,
  MoreHorizontal,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogDescription,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { BrandMark, ThreadField } from "@/components/brand-mark";
import { FocusBrandMark, SectionSymbol } from "@/components/section-symbols";
import { GlobalSearch } from "@/components/global-search";
import { usePwaInstall } from "@/components/pwa-registration";
import { getAuthErrorMessage } from "@/lib/auth-errors";
import { isApplicationAdministrator } from "@/lib/permissions";
import { loadFeatureFlags } from "@/lib/feature-flag-repository";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import "@/styles/desktop-shell.css";
import "@/styles/workspace.css";
import "@/styles/hero-backgrounds.css";
const roleIcons: Record<string, typeof Crown> = {
  mestre: Crown,
  jogador: Swords,
  espectador: Eye,
};

const COLLAPSE_KEY = "tadeon.sidebar.collapsed";
const NAV_FLAGS_KEY = "tadeon.navigation.flags";

interface NavigationFlags {
  knowledge: boolean;
  tabletop: boolean;
}

const DEFAULT_NAVIGATION_FLAGS: NavigationFlags = {
  knowledge: false,
  tabletop: CORE_SURFACES.tabletop,
};

function readNavigationFlags(userId?: string): NavigationFlags {
  if (typeof window === "undefined" || !userId) return DEFAULT_NAVIGATION_FLAGS;
  try {
    const value = window.localStorage.getItem(`${NAV_FLAGS_KEY}:${userId}`);
    if (!value) return DEFAULT_NAVIGATION_FLAGS;
    const parsed = JSON.parse(value) as Partial<NavigationFlags>;
    return {
      knowledge: parsed.knowledge === true,
      tabletop: CORE_SURFACES.tabletop,
    };
  } catch {
    return DEFAULT_NAVIGATION_FLAGS;
  }
}

function storeNavigationFlags(userId: string, flags: NavigationFlags) {
  try {
    // Feature visibility is not an authorization boundary. Persisting this harmless
    // presentation cache prevents O Nexus and Mesa Nexus from briefly disappearing
    // on every new tab while the secure flag repository is refreshed.
    window.localStorage.setItem(
      `${NAV_FLAGS_KEY}:${userId}`,
      JSON.stringify(flags),
    );
  } catch {
    // Navegação continua funcional mesmo quando o armazenamento está indisponível.
  }
}

const GameFocusContext = createContext<((value: boolean) => void) | null>(null);

/** Temporary focus mode must never rewrite the user's saved sidebar preference. */
export function useGameFocus(active: boolean) {
  const request = useContext(GameFocusContext);
  useEffect(() => {
    if (!active || !request) return;
    request(true);
    return () => request(false);
  }, [active, request]);
}

export function AppLayout({ children }: { children: ReactNode }) {
  const { profile, role, user, signOut, refresh } = useAuth();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  // Routes can replace the main node after an intermediate render at the same URL.
  const focusRouteMain = useCallback((element: HTMLElement | null) => {
    element?.focus({ preventScroll: true });
  }, []);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [gameFocused, setGameFocused] = useState(false);
  const [gameSidebarOverride, setGameSidebarOverride] = useState<
    boolean | null
  >(null);
  const requestGameFocus = useCallback((value: boolean) => {
    setGameFocused(value);
    setGameSidebarOverride(null);
  }, []);
  const sidebarCollapsed = gameFocused
    ? (gameSidebarOverride ?? true)
    : collapsed;
  const toggleSidebar = () => {
    if (gameFocused) setGameSidebarOverride(!sidebarCollapsed);
    else setCollapsed((value) => !value);
  };
  const [accountOpen, setAccountOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileAccountTriggerRef = useRef<HTMLButtonElement>(null);
  const portalReturnFocusRef = useRef<HTMLElement | null>(null);
  const openAccount = () => {
    const source = document.activeElement;
    portalReturnFocusRef.current = mobileOpen
      ? mobileAccountTriggerRef.current
      : source?.closest(".tadeon-global-search-dialog")
        ? window.matchMedia("(max-width: 767px)").matches
          ? mobileAccountTriggerRef.current
          : document.querySelector<HTMLButtonElement>(
              ".tadeon-desktop-toolbar__account",
            )
        : null;
    setMobileOpen(false);
    setAccountOpen(true);
  };
  const openInstall = () => {
    portalReturnFocusRef.current = mobileOpen
      ? mobileMenuTriggerRef.current
      : null;
    setMobileOpen(false);
    setInstallOpen(true);
  };
  const restorePortalFocus = (event: Event) => {
    const target = portalReturnFocusRef.current;
    portalReturnFocusRef.current = null;
    if (target?.isConnected) {
      event.preventDefault();
      target.focus({ preventScroll: true });
    }
  };
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeDrawer = () => {
      if (desktop.matches && mobileOpen) {
        setMobileOpen(false);
        document.getElementById("tadeon-main")?.focus({ preventScroll: true });
      }
    };
    desktop.addEventListener("change", closeDrawer);
    return () => desktop.removeEventListener("change", closeDrawer);
  }, [mobileOpen]);
  const pwaInstall = usePwaInstall();
  const [navigationFlags, setNavigationFlags] = useState<NavigationFlags>(() =>
    readNavigationFlags(user?.id),
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {
      /* Navigation works without preference storage. */
    }
  }, [collapsed]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const userId = user.id;
    const cached = readNavigationFlags(userId);
    setNavigationFlags(cached);

    const requests = createLatestRequestGate();
    const refreshFlags = () => {
      const ticket = requests.begin();
      void loadFeatureFlags(userId).then((flags) => {
        if (!active || !requests.isCurrent(ticket)) return;
        const next = {
          knowledge: flags.nexus_knowledge_enabled,
          tabletop: CORE_SURFACES.tabletop,
        };
        setNavigationFlags(next);
        storeNavigationFlags(userId, next);
      });
    };

    refreshFlags();
    window.addEventListener("focus", refreshFlags);
    return () => {
      active = false;
      requests.invalidate();
      window.removeEventListener("focus", refreshFlags);
    };
  }, [user?.id]);

  const RoleIcon = role ? roleIcons[role] : Eye;
  const isMestre = isApplicationAdministrator({ appRole: role });
  const isNexusRoute = path === "/nexus" || path.startsWith("/nexus/");
  const knowledgeEnabled = navigationFlags.knowledge || isNexusRoute;
  const tabletopEnabled =
    navigationFlags.tabletop || path.startsWith("/tabletop");
  const currentSection = path.startsWith("/sheet/")
    ? "Ficha"
    : path.startsWith("/nexus-tools")
      ? "Saúde do arquivo"
      : isNexusRoute
        ? "O Nexus"
        : path.startsWith("/tabletop")
          ? "Mesa Nexus"
          : path.startsWith("/master-panel")
            ? "Painel do Mestre"
            : path.startsWith("/manage-users")
              ? "Usuários"
              : path.startsWith("/offline")
                ? "Consulta offline"
                : "Dashboard";
  const materialTone =
    (
      {
        "O Nexus": "146 179 155",
        "Mesa Nexus": "146 181 202",
        "Painel do Mestre": "194 139 145",
        Usuários: "207 168 125",
        "Consulta offline": "176 166 190",
        "Saúde do arquivo": "175 183 192",
      } as Record<string, string>
    )[currentSection] ?? "217 215 164";
  const currentSectionDescription: Record<string, string> = {
    Dashboard: "Visão geral do arquivo e personagens",
    "O Nexus": "Conhecimento, continuidade e referências",
    "Mesa Nexus": "Montagem e condução visual da sessão",
    "Painel do Mestre": "Condução, ritmo e estado da campanha",
    Usuários: "Papéis e acesso ao arquivo",
    "Saúde do arquivo": "Integridade, backup e diagnóstico",
    "Consulta offline": "Leitura local protegida",
    Ficha: "Registro vivo da personagem",
  };
  const showMobileDock =
    !path.startsWith("/tabletop") && !path.startsWith("/sheet/");

  const handleSignOut = async () => {
    try {
      await signOut();
      void navigate({ to: "/login", search: { next: "" } });
    } catch (error) {
      toast.error(getAuthErrorMessage(error, "session"));
    }
  };

  const renderNav = (mini: boolean, enableSearchShortcut: boolean) => (
    <SelectionGroup
      motionId={`primary:${user?.id}:${mini}:${enableSearchShortcut}`}
      activeKey={`${path}:${mini}:${knowledgeEnabled}:${tabletopEnabled}`}
      selector='.tadeon-nav-item[aria-current="page"]'
      className="tadeon-primary-nav space-y-1"
      aria-label="Navegação principal"
    >
      <GlobalSearch
        key={user?.id + ":" + role}
        onAccount={openAccount}
        onNavigate={() => setMobileOpen(false)}
        compact={mini}
        enableShortcut={enableSearchShortcut}
        knowledgeEnabled={knowledgeEnabled}
        tabletopEnabled={tabletopEnabled}
      />
      <NavGroupLabel label="Arquivo" mini={mini} />
      <NavItem
        to="/"
        icon={<Home className="w-4 h-4" />}
        label="Dashboard"
        active={path === "/"}
        mini={mini}
        onClick={() => setMobileOpen(false)}
      />
      {knowledgeEnabled && (
        <NavItem
          to="/nexus"
          icon={<LibraryBig className="w-4 h-4" />}
          label="O Nexus"
          active={isNexusRoute}
          mini={mini}
          onClick={() => setMobileOpen(false)}
        />
      )}
      {tabletopEnabled && (
        <NavItem
          to="/tabletop"
          icon={<SectionSymbol section="tabletop" className="w-4 h-4" />}
          label="Mesa Nexus"
          active={path.startsWith("/tabletop")}
          mini={mini}
          onClick={() => setMobileOpen(false)}
        />
      )}
      <NavItem
        to="/offline"
        icon={<CloudOff className="w-4 h-4" />}
        label={UTILITY_AREAS.offline.label}
        active={path.startsWith("/offline")}
        mini={mini}
        onClick={() => setMobileOpen(false)}
      />
      {isMestre && (
        <>
          <NavGroupLabel label="Condução" mini={mini} />
          <NavItem
            to="/master-panel"
            icon={<SectionSymbol section="master" className="w-4 h-4" />}
            label="Painel do Mestre"
            active={path.startsWith("/master-panel")}
            mini={mini}
            onClick={() => setMobileOpen(false)}
          />
          <NavGroupLabel label="Sistema" mini={mini} />
          <NavItem
            to="/manage-users"
            icon={<Users className="w-4 h-4" />}
            label={UTILITY_AREAS.users.label}
            active={path.startsWith("/manage-users")}
            mini={mini}
            onClick={() => setMobileOpen(false)}
          />
          <NavItem
            to="/nexus-tools"
            icon={<SectionSymbol section="tools" className="w-4 h-4" />}
            label={UTILITY_AREAS.backup.label}
            active={path.startsWith("/nexus-tools")}
            mini={mini}
            onClick={() => setMobileOpen(false)}
          />
        </>
      )}
    </SelectionGroup>
  );

  const renderSidebar = ({
    mini,
    enableSearchShortcut = false,
  }: {
    mini: boolean;
    enableSearchShortcut?: boolean;
  }) => (
    <div className="tadeon-sidebar__body relative flex h-full w-full min-h-0 min-w-0 flex-col overflow-hidden p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <ThreadField className="text-sidebar-primary opacity-40" />
      <div
        className="tadeon-sidebar-identity relative z-10 mb-4 shrink-0"
        data-mini={mini ? "true" : "false"}
      >
        <div className="tadeon-sidebar-identity__brand">
          <BrandMark className="h-9 w-9 shrink-0 text-primary" />
          <div
            className="tadeon-sidebar-identity__name"
            aria-hidden={mini || undefined}
          >
            <div className="tadeon-eyebrow">Fio-Mestre</div>
            <p className="font-cinzel text-xl font-semibold leading-none text-primary">
              Tadeon Nexus
            </p>
          </div>
        </div>
        <div
          className="tadeon-sidebar-identity__details"
          aria-hidden={mini || undefined}
        >
          <div>
            <button
              type="button"
              className="tadeon-sidebar-profile"
              aria-label="Editar perfil"
              aria-haspopup="dialog"
              tabIndex={mini ? -1 : 0}
              onClick={openAccount}
            >
              <span className="tadeon-monogram" aria-hidden="true">
                {initials(profile?.full_name || user?.email || "")}
              </span>
              <span className="min-w-0">
                <span className="block truncate">
                  {profile?.full_name || user?.email}
                </span>
                {role && (
                  <span className="mt-1 flex items-center gap-1.5 text-[11px] text-primary">
                    <RoleIcon className="w-3 h-3" />
                    <span className="capitalize">{role}</span>
                  </span>
                )}
              </span>
              <ChevronRight aria-hidden size={15} />
            </button>
          </div>
        </div>
      </div>

      <div className="tadeon-sidebar__scroll relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
        {renderNav(mini, enableSearchShortcut)}
      </div>

      <div className="tadeon-sidebar-foot relative z-10 shrink-0 space-y-1 border-t border-sidebar-border pt-3">
        {!pwaInstall.installed && (
          <SideAction
            mini={mini}
            icon={<MonitorDown className="w-4 h-4" />}
            label="Instalar aplicativo"
            onClick={() => {
              setMobileOpen(false);
              openInstall();
            }}
          />
        )}
        <SideAction
          mini={mini}
          icon={<Settings className="w-4 h-4" />}
          label="Conta"
          onClick={() => {
            setMobileOpen(false);
            openAccount();
          }}
        />
        <SideAction
          mini={mini}
          icon={<LogOut className="w-4 h-4" />}
          label="Sair"
          danger
          onClick={handleSignOut}
        />
        {!mini && (
          <p className="tadeon-mono mt-3 text-center text-[10px] uppercase text-muted-foreground">
            Arquivo · {new Date().getFullYear()}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <MaterialToneContext.Provider value={materialTone}>
      <GameFocusContext.Provider value={requestGameFocus}>
        <div
          style={{ "--material-rgb": materialTone } as CSSProperties}
          className="tadeon-shell relative isolate flex min-h-screen overflow-x-clip"
          data-section={
            currentSection === "Saúde do arquivo"
              ? UTILITY_AREAS.backup.label
              : currentSection
          }
          data-mobile-dock={showMobileDock ? "visible" : "hidden"}
        >
          <a className="tadeon-skip-link" href="#tadeon-main">
            Pular para o conteúdo principal
          </a>
          <div aria-hidden className="tadeon-ambient tadeon-ambient--veil" />
          <div aria-hidden className="tadeon-ambient tadeon-ambient--flow" />
          {/* Desktop sidebar */}
          <ThreadField variant="backdrop" className="tadeon-fabric-backdrop" />
          <aside
            id="tadeon-desktop-sidebar"
            data-collapsed={sidebarCollapsed ? "true" : "false"}
            className={`tadeon-sidebar relative z-20 hidden shrink-0 border-r border-sidebar-border bg-sidebar/95 text-sidebar-foreground shadow-[24px_0_80px_-50px_rgba(0,0,0,.95)] md:flex ${
              sidebarCollapsed ? "w-16" : "w-64"
            }`}
          >
            {renderSidebar({
              mini: sidebarCollapsed,
              enableSearchShortcut: true,
            })}
            <button
              data-material-surface="navigation"
              type="button"
              onClick={() => toggleSidebar()}
              aria-label={sidebarCollapsed ? "Expandir menu" : "Recolher menu"}
              aria-controls="tadeon-desktop-sidebar"
              aria-expanded={!sidebarCollapsed}
              data-state={sidebarCollapsed ? "collapsed" : "expanded"}
              title={sidebarCollapsed ? "Expandir" : "Recolher"}
              className="tadeon-sidebar-collapse absolute -right-5 top-6 z-30 flex h-10 w-10 items-center justify-center border text-muted-foreground transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-[var(--ease-out)]"
            >
              {sidebarCollapsed ? (
                <ChevronsRight className="h-4 w-4" />
              ) : (
                <ChevronsLeft className="h-4 w-4" />
              )}
            </button>
          </aside>

          <div className="relative z-10 flex min-w-0 flex-1 flex-col">
            <header className="tadeon-desktop-toolbar hidden md:flex">
              <div className="min-w-0">
                <FocusBrandMark />
                <p className="tadeon-eyebrow">Área em foco</p>
                <div className="flex min-w-0 items-baseline gap-3">
                  <h2 className="truncate font-cinzel text-xl font-semibold text-foreground">
                    {currentSection === "Saúde do arquivo"
                      ? UTILITY_AREAS.backup.label
                      : currentSection}
                  </h2>
                  <p className="hidden truncate text-xs text-muted-foreground xl:block">
                    {currentSectionDescription[currentSection]}
                  </p>
                </div>
              </div>
              <div className="ml-auto flex items-center gap-2">
                {!pwaInstall.installed && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="hidden gap-2 lg:inline-flex"
                    onClick={() => openInstall()}
                  >
                    <MonitorDown className="h-3.5 w-3.5" />
                    Instalar app
                  </Button>
                )}
                {role && (
                  <span className="tadeon-desktop-toolbar__role">
                    <RoleIcon className="h-3.5 w-3.5" />
                    <span className="capitalize">{role}</span>
                  </span>
                )}
                <button
                  data-material-surface="navigation"
                  type="button"
                  className="tadeon-desktop-toolbar__account"
                  onClick={() => openAccount()}
                  aria-label="Abrir configurações da conta"
                  aria-haspopup="dialog"
                  aria-expanded={accountOpen}
                >
                  <span className="min-w-0 text-right">
                    <strong className="block truncate text-xs font-semibold text-foreground">
                      {profile?.full_name || "Conta"}
                    </strong>
                    <small className="block truncate text-[10px] text-muted-foreground">
                      {user?.email}
                    </small>
                  </span>
                  <Settings className="h-4 w-4 text-primary" />
                </button>
              </div>
            </header>
            {/* Mobile header */}
            <header className="tadeon-mobile-header sticky top-0 z-30 grid min-h-16 grid-cols-[5.9rem_minmax(0,1fr)_5.9rem] items-center px-3 py-2 md:hidden">
              <span aria-hidden className="tadeon-mobile-header__thread" />
              <button
                data-material-surface="navigation"
                type="button"
                onClick={() => setMobileOpen(true)}
                className="tadeon-mobile-header__control flex h-11 w-11 items-center justify-center rounded-xl border transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-out)]"
                ref={mobileMenuTriggerRef}
                aria-label="Abrir menu"
                aria-controls="tadeon-mobile-navigation"
                aria-expanded={mobileOpen}
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="tadeon-mobile-header__identity flex min-w-0 items-center justify-center gap-2.5">
                <FocusBrandMark />
                <div className="min-w-0 text-left">
                  <p className="tadeon-mono truncate text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                    Área em foco
                  </p>
                  <p className="line-clamp-2 font-cinzel text-sm font-semibold leading-tight text-primary">
                    {currentSection === "Saúde do arquivo"
                      ? UTILITY_AREAS.backup.label
                      : currentSection}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-1">
                <GlobalSearch
                  key={user?.id + ":" + role}
                  onAccount={openAccount}
                  mobile
                  knowledgeEnabled={knowledgeEnabled}
                  tabletopEnabled={tabletopEnabled}
                />
                <button
                  data-material-surface="navigation"
                  type="button"
                  onClick={() => openAccount()}
                  className="tadeon-mobile-header__control flex h-11 w-11 items-center justify-center rounded-xl border transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-out)]"
                  ref={mobileAccountTriggerRef}
                  aria-label="Conta"
                  aria-haspopup="dialog"
                  aria-expanded={accountOpen}
                >
                  <Settings className="w-5 h-5" />
                </button>
              </div>
            </header>

            <main
              id="tadeon-main"
              ref={focusRouteMain}
              key={path}
              tabIndex={-1}
              className="tadeon-route-stage min-w-0 flex-1"
              data-section={
                currentSection === "Saúde do arquivo"
                  ? UTILITY_AREAS.backup.label
                  : currentSection
              }
            >
              {children}
            </main>
          </div>

          {showMobileDock && (
            <SelectionGroup
              motionId={`dock:${user?.id}`}
              activeKey={`${path}:${knowledgeEnabled}:${tabletopEnabled}`}
              selector='.tadeon-mobile-dock__item[aria-current="page"],.tadeon-mobile-dock__item[data-more-active="true"]'
              className="tadeon-mobile-dock md:hidden"
              aria-label="Atalhos principais"
            >
              <Link
                to="/"
                activeOptions={{ exact: true }}
                aria-current={path === "/" ? "page" : undefined}
                data-material-surface="navigation"
                className="tadeon-mobile-dock__item"
              >
                <Home className="h-5 w-5" />
                <span>Início</span>
              </Link>
              {knowledgeEnabled && (
                <Link
                  to="/nexus"
                  search={{ node: undefined }}
                  aria-current={isNexusRoute ? "page" : undefined}
                  data-material-surface="navigation"
                  className="tadeon-mobile-dock__item"
                >
                  <LibraryBig className="h-5 w-5" />
                  <span>Nexus</span>
                </Link>
              )}
              {tabletopEnabled && (
                <Link
                  to="/tabletop"
                  aria-current={
                    path.startsWith("/tabletop") ? "page" : undefined
                  }
                  data-material-surface="navigation"
                  className="tadeon-mobile-dock__item"
                >
                  <SectionSymbol section="tabletop" className="h-5 w-5" />
                  <span>Mesa</span>
                </Link>
              )}
              {isMestre ? (
                <Link
                  to="/master-panel"
                  search={{ tab: undefined }}
                  aria-current={
                    path.startsWith("/master-panel") ? "page" : undefined
                  }
                  data-material-surface="navigation"
                  className="tadeon-mobile-dock__item"
                >
                  <SectionSymbol section="master" className="h-5 w-5" />
                  <span>Mestre</span>
                </Link>
              ) : (
                <Link
                  to="/offline"
                  aria-current={
                    path.startsWith("/offline") ? "page" : undefined
                  }
                  data-material-surface="navigation"
                  className="tadeon-mobile-dock__item"
                >
                  <CloudOff className="h-5 w-5" />
                  <span>Offline</span>
                </Link>
              )}
              {isMestre ? (
                <MobileMoreMenu key={path} path={path} />
              ) : (
                <button
                  type="button"
                  data-material-surface="navigation"
                  className="tadeon-mobile-dock__item"
                  onClick={() => setMobileOpen(true)}
                  aria-controls="tadeon-mobile-navigation"
                  aria-expanded={mobileOpen}
                >
                  <MoreHorizontal className="h-5 w-5" />
                  <span>Mais</span>
                </button>
              )}
            </SelectionGroup>
          )}

          {/* Mobile drawer: Radix preserves focus, Escape and symmetric exit motion. */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetContent
              overlayClassName="tadeon-navigation-overlay"
              id="tadeon-mobile-navigation"
              side="left"
              onCloseAutoFocus={(event) => {
                if (accountOpen || installOpen) event.preventDefault();
                else if (window.matchMedia("(min-width: 768px)").matches) {
                  event.preventDefault();
                  document
                    .getElementById("tadeon-main")
                    ?.focus({ preventScroll: true });
                }
              }}
              data-motion-surface="navigation"
              className="tadeon-mobile-drawer h-[100dvh] w-[min(19rem,88vw)] border-sidebar-border bg-sidebar p-0 text-sidebar-foreground sm:max-w-none md:hidden"
            >
              <SheetTitle className="sr-only">Navegação principal</SheetTitle>
              <SheetDescription className="sr-only">
                Acesse as áreas do Tadeon Nexus e as opções da sua conta.
              </SheetDescription>
              {renderSidebar({ mini: false })}
            </SheetContent>
          </Sheet>

          <AccountDialog
            key={user?.id + ":" + role}
            actorId={user?.id}
            role={role}
            isMestre={isMestre}
            open={accountOpen}
            onOpenChange={setAccountOpen}
            onCloseAutoFocus={restorePortalFocus}
            initialName={profile?.full_name || ""}
            email={user?.email || ""}
            onSaved={() => refresh()}
          />
          <PwaInstallDialog
            open={installOpen}
            onOpenChange={setInstallOpen}
            onCloseAutoFocus={restorePortalFocus}
            status={pwaInstall.status}
            platform={pwaInstall.platform}
            install={pwaInstall.install}
          />
        </div>
      </GameFocusContext.Provider>
    </MaterialToneContext.Provider>
  );
}

function NavItem({
  to,
  icon,
  label,
  active,
  mini,
  onClick,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  active: boolean;
  mini: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: to === "/" }}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      data-mini={mini ? "true" : "false"}
      aria-label={mini ? label : undefined}
      title={mini ? label : undefined}
      data-material-surface="navigation"
      className={`tadeon-nav-item group flex min-h-11 items-center gap-2 rounded-xl px-2 py-2 text-sm ${active ? "font-medium" : ""}`}
    >
      <span className="tadeon-nav-item__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="tadeon-nav-item__label" aria-hidden={mini || undefined}>
        {label}
      </span>
      {!mini && <span className="tadeon-nav-thread" aria-hidden="true" />}
    </Link>
  );
}

function NavGroupLabel({ label, mini }: { label: string; mini: boolean }) {
  return (
    <p
      className="tadeon-nav-group-label"
      data-mini={mini ? "true" : "false"}
      aria-hidden={mini || undefined}
    >
      <span>{label}</span>
      {!mini && <i aria-hidden="true" />}
    </p>
  );
}

function SideAction({
  icon,
  label,
  onClick,
  mini,
  danger,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  mini: boolean;
  danger?: boolean;
}) {
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      data-danger={danger || undefined}
      title={mini ? label : undefined}
      aria-label={mini ? label : undefined}
      data-mini={mini ? "true" : "false"}
      className={`tadeon-side-action w-full gap-2 justify-start ${
        danger
          ? "text-destructive hover:bg-destructive/10 hover:text-destructive"
          : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      }`}
    >
      {icon}
      <span className="tadeon-nav-item__label" aria-hidden={mini || undefined}>
        {label}
      </span>
    </Button>
  );
}

function PwaInstallDialog({
  onCloseAutoFocus,
  open,
  onOpenChange,
  status,
  platform,
  install,
}: {
  onCloseAutoFocus?: (event: Event) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  status: "checking" | "installable" | "manual" | "installed";
  platform: "ios" | "other";
  install: () => Promise<"accepted" | "dismissed" | "manual">;
}) {
  const [installing, setInstalling] = useState(false);

  const requestInstall = async () => {
    setInstalling(true);
    try {
      const outcome = await install();
      if (outcome === "accepted") {
        toast.success("Tadeon Nexus foi adicionado aos seus aplicativos.");
        onOpenChange(false);
      }
    } finally {
      setInstalling(false);
    }
  };

  const manualTitle =
    platform === "ios"
      ? "Adicionar à Tela de Início"
      : "Instalar pelo navegador";
  const manualDescription =
    platform === "ios"
      ? "No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”."
      : "Abra o menu do navegador e escolha “Instalar Tadeon Nexus” ou “Adicionar à tela inicial”.";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        className="tadeon-install-panel overflow-y-auto sm:max-w-md"
      >
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary to-transparent"
        />
        <DialogHeader>
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary shadow-[0_18px_50px_-28px_hsl(var(--primary))]">
            <MonitorDown className="h-6 w-6" />
          </div>
          <p className="tadeon-eyebrow">Tadeon no seu dispositivo</p>
          <DialogTitle className="font-cinzel text-2xl">
            Instalar como aplicativo
          </DialogTitle>
        </DialogHeader>
        <DialogDescription>
          Abra o Tadeon em uma janela própria pelo ícone do aplicativo.
        </DialogDescription>
        {status === "installable" ? (
          <div className="rounded-xl border border-primary/25 bg-primary/[0.06] p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <CircleCheck className="h-4 w-4 text-primary" />
              Pronto para instalar
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              O navegador verificou o aplicativo. A instalação não altera suas
              contas nem os dados do Nexus.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-border/70 bg-secondary/25 p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              {platform === "ios" ? (
                <Share2 className="h-4 w-4 text-primary" />
              ) : (
                <MonitorDown className="h-4 w-4 text-primary" />
              )}
              {manualTitle}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {manualDescription}
            </p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Agora não
          </Button>
          {status === "installable" ? (
            <Button onClick={() => void requestInstall()} disabled={installing}>
              <MonitorDown className="h-4 w-4" />
              {installing ? "Instalando..." : "Instalar Tadeon Nexus"}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function initials(name: string) {
  const words = name.trim().split("@")[0].split(/\s+/);
  return (
    [words[0]?.[0], words.length > 1 ? words.at(-1)?.[0] : ""]
      .join("")
      .toLocaleUpperCase("pt-BR") || "T"
  );
}

function AccountDialog({
  onCloseAutoFocus,
  open,
  onOpenChange,
  initialName,
  email,
  onSaved,
  actorId,
  role,
  isMestre,
}: {
  onCloseAutoFocus?: (event: Event) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialName: string;
  email: string;
  onSaved?: () => void;
  actorId?: string;
  role?: string | null;
  isMestre: boolean;
}) {
  const [tab, setTab] = useState("profile");
  const [name, setName] = useState(initialName);
  const [savedName, setSavedName] = useState(initialName);
  const [newEmail, setNewEmail] = useState(email);
  const [pendingEmail, setPendingEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [prompt, setPrompt] = useState<"sessions" | "discard" | null>(null);
  const alive = useRef(false);
  const previousOpen = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (open && !previousOpen.current) {
      setTab("profile");
      setName(initialName);
      setSavedName(initialName);
      setNewEmail(email);
      setError("");
      setPrompt(null);
    }
    if (!open) {
      setPassword("");
      setConfirm("");
      setShow(false);
    }
    previousOpen.current = open;
  }, [open, initialName, email]);
  const profileChanged =
    name.trim() !== savedName.trim() ||
    newEmail.trim().toLowerCase() !== email.toLowerCase();
  const secretChanged = Boolean(password || confirm);
  const dirty = profileChanged || secretChanged;
  const close = () => {
    if (saving) return;
    if (prompt) {
      setPrompt(null);
      return;
    }
    if (dirty) {
      setPrompt("discard");
      return;
    }
    onOpenChange(false);
  };
  const save = async (action: "profile" | "password" | "sessions") => {
    if (saving || !actorId || (prompt && action !== "sessions")) return;
    const nextName = name.trim(),
      nextEmail = newEmail.trim().toLowerCase();
    if (action === "profile" && !nextName)
      return setError("Informe um nome de exibição.");
    if (
      action === "profile" &&
      nextEmail !== email.toLowerCase() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)
    )
      return setError("Confira o endereço de e-mail.");
    if (action === "password" && password.length < 8)
      return setError("Use pelo menos 8 caracteres.");
    if (action === "password" && password !== confirm)
      return setError("Revise a confirmação antes de salvar.");
    setSaving(true);
    setError("");
    try {
      const { data, error: identityError } = await supabase.auth.getUser();
      if (!alive.current) return;
      if (identityError || data.user?.id !== actorId) {
        setError("A sessão mudou. Abra a conta novamente.");
        return;
      }
      if (action === "sessions") {
        const { error } = await supabase.auth.signOut({ scope: "others" });
        if (error) throw error;
        if (!alive.current) return;
        setPrompt(null);
        toast.success("Outras sessões encerradas.");
        return;
      }
      if (action === "password") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        if (!alive.current) return;
        setPassword("");
        setConfirm("");
        setShow(false);
        toast.success("Senha atualizada.");
        return;
      }
      if (nextName !== savedName.trim()) {
        const { error } = await supabase
          .from("profiles")
          .update({ full_name: nextName })
          .eq("id", actorId);
        if (error) throw error;
        if (!alive.current) return;
        const { error: metadataError } = await supabase.auth.updateUser({
          data: { full_name: nextName },
        });
        if (!alive.current) return;
        if (metadataError) {
          setError(
            "O nome foi salvo no perfil. Tente salvar novamente para atualizar a conta.",
          );
          return;
        }
        setSavedName(nextName);
        setName(nextName);
        onSaved?.();
      }
      if (nextEmail !== email.toLowerCase()) {
        const { error } = await supabase.auth.updateUser({ email: nextEmail });
        if (error) throw error;
        if (!alive.current) return;
        setPendingEmail(nextEmail);
        setNewEmail(email);
        toast.info("Confira seu e-mail para confirmar a troca.");
      } else toast.success("Perfil atualizado.");
    } catch (cause) {
      if (alive.current)
        setError(
          getAuthErrorMessage(
            cause,
            action === "sessions" ? "session" : "account-update",
          ),
        );
    } finally {
      if (alive.current) setSaving(false);
    }
  };
  const Role = role ? (roleIcons[role] ?? Eye) : Eye;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        className="tadeon-account-panel"
        data-pane={tab}
      >
        <DialogHeader>
          <div className="tadeon-account-heading">
            <span className="tadeon-monogram" aria-hidden="true">
              {initials(name || email)}
            </span>
            <div>
              <DialogTitle>Configurações da Conta</DialogTitle>
              <DialogDescription>
                <Role size={14} aria-hidden /> <span>{role || "Conta"}</span> ·{" "}
                <span>{savedName || email}</span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <Tabs
          value={tab}
          onValueChange={(value) => {
            if (saving) return;
            setTab(value);
            setError("");
            setPrompt(null);
            setShow(false);
          }}
        >
          <TabsList aria-label="Configurações">
            <TabsTrigger value="profile" aria-description={profileChanged ? "Alterações pendentes" : undefined}>
              <UserRound aria-hidden />
              Perfil{profileChanged && <i aria-hidden="true" />}
            </TabsTrigger>
            <TabsTrigger value="security" aria-description={secretChanged ? "Alterações pendentes" : undefined}>
              <ShieldCheck aria-hidden />
              Segurança{secretChanged && <i aria-hidden="true" />}
            </TabsTrigger>
            <TabsTrigger value="data">
              <SectionSymbol section="tools" aria-hidden />
              Dados
            </TabsTrigger>
          </TabsList>
          <TabsContent value="profile">
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                if (profileChanged) void save("profile");
              }}
            >
              <Label htmlFor="tadeon-profile-name">Nome de exibição</Label>
              <Input
                id="tadeon-profile-name"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError("");
                }}
                maxLength={80}
                disabled={saving}
              />
              <Label htmlFor="tadeon-profile-email">
                <Mail size={15} aria-hidden /> E-mail
              </Label>
              <Input
                id="tadeon-profile-email"
                type="email"
                autoComplete="email"
                value={newEmail}
                onChange={(e) => {
                  setNewEmail(e.target.value);
                  setError("");
                }}
                disabled={saving}
              />
              <p>
                {pendingEmail && pendingEmail !== email
                  ? "Aguardando confirmação de " + pendingEmail
                  : "Para trocar de endereço, confirme a alteração pelo e-mail."}
              </p>
              <Button
                type="submit"
                disabled={!profileChanged || saving || !!prompt}
              >
                <Check />
                {saving ? "Salvando…" : "Salvar perfil"}
              </Button>
            </form>
          </TabsContent>
          <TabsContent value="security">
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                if (secretChanged) void save("password");
              }}
            >
              <Label htmlFor="tadeon-password">Nova senha</Label>
              <div className="tadeon-password">
                <Input
                  type={show ? "text" : "password"}
                  id="tadeon-password"
                  autoComplete="new-password"
                  placeholder="Mínimo de 8 caracteres"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  disabled={saving}
                />
                <button
                  type="button"
                  aria-label={show ? "Ocultar senha" : "Mostrar senha"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </div>
              <Label htmlFor="tadeon-confirm">Confirmar senha</Label>
              <Input
                id="tadeon-confirm"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value);
                  setError("");
                }}
                disabled={saving}
              />
              <p aria-live="polite">
                {confirm && confirm !== password
                  ? "As senhas não coincidem."
                  : password.length >= 8 && password === confirm
                    ? "Senhas iguais."
                    : "Use pelo menos 8 caracteres."}
              </p>
              <Button
                type="submit"
                disabled={!secretChanged || saving || !!prompt}
              >
                <ShieldCheck />
                Atualizar senha
              </Button>
            </form>
            {!prompt && (
              <Button
                variant="ghost"
                disabled={saving}
                onClick={() => setPrompt("sessions")}
              >
                <LogOut />
                Encerrar outras sessões
              </Button>
            )}
          </TabsContent>
          <TabsContent value="data">
            {dirty && <p>Salve suas alterações antes de abrir outra área.</p>}
            {(
              [
                {
                  section: "offline",
                  area: UTILITY_AREAS.offline,
                  copy: "Consulte a cópia salva neste dispositivo.",
                },
                ...(isMestre
                  ? [
                      {
                        section: "tools" as const,
                        area: UTILITY_AREAS.backup,
                        copy: "Confira versões, exporte fichas e revise o arquivo.",
                      },
                    ]
                  : []),
              ] as const
            ).map(({ section, area, copy }) => (
              <Link
                key={area.to}
                className="tadeon-account-link"
                to={area.to}
                disabled={dirty || saving}
                onClick={() => {
                  if (!dirty && !saving) onOpenChange(false);
                }}
              >
                <SectionSymbol section={section} />
                <span>
                  <strong>{area.label}</strong>
                  <small>{copy}</small>
                </span>
                <ChevronRight />
              </Link>
            ))}
          </TabsContent>
        </Tabs>
        {error && <p role="alert">{error}</p>}
        {prompt && (
          <div
            className="tadeon-account-confirm"
            role="group"
            aria-label="Confirmar ação"
          >
            <p role="alert">
              {prompt === "sessions"
                ? "Encerrar as sessões nos outros dispositivos? Você continua conectado aqui."
                : "Descartar as alterações que ainda não foram salvas?"}
            </p>
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => setPrompt(null)}
            >
              Voltar
            </Button>
            <Button
              variant="destructive"
              disabled={saving}
              onClick={() =>
                prompt === "sessions"
                  ? void save("sessions")
                  : onOpenChange(false)
              }
            >
              {prompt === "sessions" ? "Encerrar sessões" : "Descartar"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
