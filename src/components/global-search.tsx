import { UTILITY_AREAS, utilitySearchKey } from "@/lib/utility-areas";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BookOpenText,
  Loader2,
  Search,
  Settings,
  X,
  RotateCw,
} from "lucide-react";
import { SectionSymbol } from "@/components/section-symbols";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { isApplicationAdministrator } from "@/lib/permissions";
import "@/styles/global-search.css";
type SearchGroup = "Áreas" | "Fichas" | "Campanha";
type SearchIconName =
  | "account"
  | "dashboard"
  | "sheet"
  | "master"
  | "tools"
  | "offline"
  | "knowledge"
  | "tabletop"
  | "users";

interface SearchItem {
  id: string;
  label: string;
  detail: string;
  group: SearchGroup;
  icon: SearchIconName;
  sheetId?: string;
  keywords?: string;
  masterTab?:
    | "session"
    | "scenes"
    | "npcs-v2"
    | "investigation"
    | "threats"
    | "interludes"
    | "folds";
  route?:
    | "/"
    | "/nexus"
    | "/tabletop"
    | "/nexus-tools"
    | "/manage-users"
    | "/offline";
}

const masterCollections = [
  ["scenes_detailed", "scenes", "Cena"],
  ["master_npcs", "npcs-v2", "NPC"],
  ["investigation_clues", "investigation", "Pista"],
  ["threats", "threats", "Ameaça"],
  ["interludes", "interludes", "Interlúdio"],
  ["folds", "folds", "Dobra"],
] as const;

export function GlobalSearch({
  compact = false,
  mobile = false,
  enableShortcut = false,
  onAccount,
  onNavigate,
  knowledgeEnabled = false,
  tabletopEnabled = false,
}: {
  compact?: boolean;
  mobile?: boolean;
  enableShortcut?: boolean;
  onAccount?: () => void;
  onNavigate?: () => void;
  knowledgeEnabled?: boolean;
  tabletopEnabled?: boolean;
}) {
  const { role, user } = useAuth();
  const owner = [user?.id, role, knowledgeEnabled, tabletopEnabled].join(":");
  const input = useRef<HTMLInputElement>(null);
  const [mac, setMac] = useState(false);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<SearchGroup | "Tudo">("Tudo");
  const [retry, setRetry] = useState(0);
  const [loadedOwner, setLoadedOwner] = useState("");
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadNotice, setLoadNotice] = useState<string | null>(null);
  const [items, setItems] = useState<SearchItem[]>([]);
  const isMestre = isApplicationAdministrator({ appRole: role });

  const changeOpen = (next: boolean) => {
    if (!next) {
      setQuery("");
      setScope("Tudo");
      setItems([]);
      setLoadedOwner("");
      setLoadNotice(null);
    }
    setOpen(next);
  };
  useEffect(() => {
    if (!enableShortcut) return;
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        event.key.toLowerCase() === "k"
      ) {
        if (event.repeat || event.isComposing || event.defaultPrevented) return;
        if (
          !open &&
          document.querySelector(
            '[role="dialog"][data-state="open"],[role="alertdialog"][data-state="open"]',
          )
        )
          return;
        event.preventDefault();
        changeOpen(!open);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [enableShortcut, open]);

  const canOpenAccount = !!onAccount;
  const areas = useMemo(() => {
    const nextItems: SearchItem[] = [
      {
        id: "dashboard",
        label: "Dashboard",
        keywords: "início",
        detail: "Arquivo de personagens e visão geral",
        group: "Áreas",
        icon: "dashboard",
        route: "/",
      },
      {
        id: "offline",
        label: UTILITY_AREAS.offline.label,
        detail: "Cópia local protegida para leitura",
        group: "Áreas",
        icon: "offline",
        route: "/offline",
      },
    ];

    if (knowledgeEnabled) {
      nextItems.splice(1, 0, {
        id: "knowledge",
        label: "O Nexus",
        detail: "Conhecimento, continuidade e referências",
        group: "Áreas",
        icon: "knowledge",
        route: "/nexus",
      });
    }

    if (tabletopEnabled) {
      nextItems.splice(knowledgeEnabled ? 2 : 1, 0, {
        id: "tabletop",
        label: "Mesa Nexus",
        detail: "Cenas, mapas, tokens e transmissão",
        group: "Áreas",
        icon: "tabletop",
        route: "/tabletop",
      });
    }

    if (isMestre) {
      nextItems.push(
        {
          id: "session",
          label: "Painel do Mestre",
          detail: "Condução, ritmo e estado da campanha",
          group: "Áreas",
          icon: "master",
          masterTab: "session",
        },
        {
          id: "users",
          label: UTILITY_AREAS.users.label,
          keywords: "acessos",
          detail: "Papéis, convites e permissões",
          group: "Áreas",
          icon: "users",
          route: "/manage-users",
        },
        {
          id: "tools",
          label: UTILITY_AREAS.backup.label,
          detail: "Integridade, versões e restauração",
          group: "Áreas",
          icon: "tools",
          route: "/nexus-tools",
        },
      );
    }

    if (canOpenAccount)
      nextItems.push({
        id: "account",
        label: "Configurações da Conta",
        group: "Áreas",
        icon: "account",
        detail: "Perfil, segurança e dados",
        keywords: "config senha email sessões preferências",
      });
    return nextItems;
  }, [canOpenAccount, isMestre, knowledgeEnabled, tabletopEnabled]);

  useEffect(() => {
    if (!open || !user?.id) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadNotice(null);
    void (async () => {
      const nextItems: SearchItem[] = [];
      const failures: string[] = [];
      try {
        const sheetRequest = supabase
          .from("character_sheets")
          .select("id,name,occupation,exposure,rules_version")
          .order("name")
          .abortSignal(controller.signal);
        const settingsRequest = isMestre
          ? supabase
              .from("game_settings")
              .select(
                "scenes_detailed,master_npcs,investigation_clues,threats,interludes,folds",
              )
              .eq("key", "global")
              .abortSignal(controller.signal)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null });
        const [sheets, settings] = await Promise.allSettled([
          sheetRequest,
          settingsRequest,
        ]);
        if (controller.signal.aborted) return;
        const sheetResult =
          sheets.status === "fulfilled"
            ? sheets.value
            : { error: true, data: null };
        const settingsResult =
          settings.status === "fulfilled"
            ? settings.value
            : { error: true, data: null };

        if (sheetResult.error) {
          failures.push("fichas");
        } else {
          for (const sheet of sheetResult.data ?? []) {
            nextItems.push({
              id: `sheet:${sheet.id}`,
              label: sheet.name || "Ficha sem nome",
              detail: [
                sheet.occupation,
                sheet.rules_version === 2
                  ? "TdV II"
                  : "Rank " + (sheet.exposure || 0),
              ]
                .filter(Boolean)
                .join(" · "),
              keywords: "personagem ficha",
              group: "Fichas",
              icon: "sheet",
              sheetId: sheet.id,
            });
          }
        }

        if (settingsResult.error) {
          failures.push("campanha");
        } else if (isMestre) {
          const source = (settingsResult.data ?? {}) as unknown as Record<
            string,
            unknown
          >;
          for (const [field, tab, type] of masterCollections) {
            const records = Array.isArray(source[field])
              ? (source[field] as Array<Record<string, unknown>>)
              : [];
            for (const [index, record] of records.entries()) {
              if (!record || typeof record !== "object") continue;
              const name = String(
                record.name || record.title || `${type} sem nome`,
              );
              const status = String(
                record.status ?? record.stage ?? record.classification ?? "",
              );
              nextItems.push({
                id: `${field}:${String(record.id ?? index)}`,
                label: name,
                detail: status ? `${type} · ${status}` : type,
                group: "Campanha",
                icon: "master",
                masterTab: tab,
              });
            }
          }
        }
      } catch {
        failures.push("conteúdo dinâmico");
      }

      if (controller.signal.aborted) return;
      setItems(nextItems);
      setLoadedOwner(owner);
      setLoadNotice(
        failures.length
          ? "Falha ao buscar " + failures.join(" e ") + "."
          : null,
      );
      setLoading(false);
    })();
    return () => controller.abort();
  }, [isMestre, open, owner, retry, user?.id]);

  const filtered = useMemo(() => {
    const terms = utilitySearchKey(query).split(/\s+/).filter(Boolean);
    return [...areas, ...(loadedOwner === owner ? items : [])]
      .map((item) => {
        const name = utilitySearchKey(item.label);
        const all = [
          name,
          utilitySearchKey([item.group, item.detail, item.keywords].join(" ")),
        ].join(" ");
        return { item, name, all };
      })
      .filter(({ all }) => terms.every((term) => all.includes(term)))
      .sort(
        (a, b) =>
          Number(b.name.startsWith(terms[0] ?? "")) -
          Number(a.name.startsWith(terms[0] ?? "")),
      )
      .map(({ item }) => item);
  }, [areas, items, loadedOwner, owner, query]);
  const scopes: SearchGroup[] = isMestre
    ? ["Áreas", "Fichas", "Campanha"]
    : ["Áreas", "Fichas"];
  const groups = scopes.map((group) => ({
    group,
    items: filtered.filter((item) => item.group === group),
  }));
  const visible = groups.filter((g) => scope === "Tudo" || g.group === scope);
  const total = visible.reduce((n, g) => n + g.items.length, 0);
  const reset = () => {
    setScope("Tudo");
    setQuery("");
    input.current?.focus();
  };
  const selectItem = (item: SearchItem) => {
    changeOpen(false);
    if (item.icon === "account") {
      onAccount?.();
      return;
    }
    onNavigate?.();
    if (item.sheetId) {
      void navigate({ to: "/sheet/$id", params: { id: item.sheetId } });
      return;
    }
    if (item.masterTab) {
      void navigate({ to: "/master-panel", search: { tab: item.masterTab } });
      return;
    }
    if (item.route) void navigate({ to: item.route });
  };

  return (
    <>
      <Button
        variant="ghost"
        onClick={() => changeOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Abrir busca global"
        title={compact ? "Busca global" : undefined}
        className={
          mobile
            ? "tadeon-mobile-header__control h-11 w-11 p-0"
            : `tadeon-global-search-trigger w-full gap-2.5 text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground ${
                compact ? "justify-center px-2" : "justify-start px-3"
              }`
        }
      >
        <Search aria-hidden className="h-4 w-4" />
        {!compact && !mobile && (
          <>
            <span>Busca global</span>
            {enableShortcut && (
              <kbd className="ml-auto hidden rounded border border-sidebar-border px-1.5 py-0.5 text-[10px] lg:inline">
                {mac ? "⌘ K" : "Ctrl K"}
              </kbd>
            )}
          </>
        )}
      </Button>

      <CommandDialog
        open={open}
        onOpenChange={changeOpen}
        shouldFilter={false}
        contentClassName="tadeon-global-search-dialog"
        commandClassName="tadeon-global-search-command"
      >
        <CommandInput
          ref={input}
          aria-label="Buscar no Tadeon"
          value={query}
          onValueChange={setQuery}
          placeholder={isMestre ? "Ficha, cena ou área…" : "Ficha ou área…"}
        />
        <div
          className="tadeon-search-filters"
          role="group"
          aria-label="Filtrar resultados"
        >
          {(
            [
              { group: "Tudo", count: filtered.length },
              ...groups.map((g) => ({ group: g.group, count: g.items.length })),
            ] as const
          ).map(({ group, count }) => (
            <button
              type="button"
              key={group}
              aria-label={group}
              aria-pressed={scope === group}
              onClick={() => {
                setScope(group);
                input.current?.focus();
              }}
            >
              {group} <span>{count}</span>
            </button>
          ))}
          {query && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => {
                setQuery("");
                input.current?.focus();
              }}
            >
              <X aria-hidden size={16} />
            </button>
          )}
        </div>
        <CommandList className="tadeon-command-list" aria-busy={loading}>
          {visible.map(
            ({ group, items: matches }) =>
              matches.length > 0 && (
                <CommandGroup heading={group} key={group}>
                  {matches.map((item) => (
                    <CommandItem
                      key={item.id}
                      value={item.id}
                      data-area={item.icon}
                      onSelect={() => selectItem(item)}
                      className="tadeon-command-item"
                    >
                      <span className="tadeon-search-sigil" aria-hidden="true">
                        {item.icon === "sheet" ? (
                          <BookOpenText />
                        ) : item.icon === "account" ? (
                          <Settings />
                        ) : (
                          <SectionSymbol
                            section={
                              item.icon === "knowledge" ? "nexus" : item.icon
                            }
                          />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate" title={item.label}>
                          {item.label}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.detail}
                        </p>
                      </div>
                      <CommandShortcut>
                        {item.group === "Campanha" ? "Ver no painel" : "Abrir"}
                        <ArrowUpRight aria-hidden />
                      </CommandShortcut>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ),
          )}
          {loading && (
            <div className="tadeon-search-notice" role="status">
              <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
              Buscando no arquivo…
            </div>
          )}
          {!loading && !total && (
            <div className="tadeon-search-empty">
              <Search size={24} aria-hidden />
              <strong>
                Nenhum resultado {scope !== "Tudo" && "em " + scope}
              </strong>
              {scope !== "Tudo" && filtered.length > 0 ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setScope("Tudo");
                    input.current?.focus();
                  }}
                >
                  Ver em todas as áreas
                </Button>
              ) : (
                <Button variant="outline" onClick={reset}>
                  Limpar filtros
                </Button>
              )}
            </div>
          )}
        </CommandList>
        {loadNotice && loadedOwner === owner && (
          <div role="status" className="tadeon-search-notice">
            {loadNotice}
            <Button variant="ghost" onClick={() => setRetry((r) => r + 1)}>
              <RotateCw size={15} /> Tentar novamente
            </Button>
          </div>
        )}
        <div className="tadeon-command-footer">
          <span role="status">
            {total} {total === 1 ? "resultado" : "resultados"}
          </span>
          <span>↑↓ navegar · Enter abrir · Esc fechar</span>
        </div>
      </CommandDialog>
    </>
  );
}
