import { tdvMasterSchema } from "@/lib/tdv2-master";
import { tdv2CharacterSchema, constitution, DICE } from "@/lib/tdv2";
import { PageHeader } from "@/components/page-header";
import { UTILITY_AREAS, utilitySearchKey } from "@/lib/utility-areas";
import { UtilitySummary } from "@/components/utility-summary";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BookOpenText, CloudOff, Eye, FileText, RefreshCw, ShieldCheck, Wifi } from "lucide-react";
import { ProtectedShell } from "@/components/protected-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { clearOfflineCache, readOfflineCache, type OfflineCache } from "@/lib/offline-cache";

export const Route = createFileRoute("/offline")({
  head: () => ({
    meta: [
      { title: `${UTILITY_AREAS.offline.label} · Tadeon Nexus` },
      {
        name: "description",
        content: "Consulta local e somente leitura das informações recentes do Tadeon Nexus.",
      },
    ],
  }),
  component: () => (
    <ProtectedShell>
      <OfflinePage />
    </ProtectedShell>
  ),
});

export function OfflinePage() {
  const { user, role } = useAuth();
  return <OfflinePageContent key={`${user?.id ?? ""}:${role ?? ""}`} />;
}

function readSheet(
  summary: OfflineCache["sheetSummaries"][number],
  data?: Record<string, unknown>,
) {
  const isTdv = data?.rules_version === 2 || summary.rules_version === 2;
  if (data && isTdv) {
    try {
      const parsed = tdv2CharacterSchema.safeParse(data.tdv2_data);
      if (parsed.success) {
        return {
          summary,
          data,
          tdv: parsed.data,
          derived: constitution(parsed.data),
          availability: "details" as const,
        };
      }
    } catch {
      // Uma incorporação inválida não deve bloquear as outras fichas.
    }
    return { summary, data, availability: "review" as const };
  }
  return { summary, data, availability: data ? ("details" as const) : ("summary" as const) };
}

function OfflinePageContent() {
  const { user, role } = useAuth();
  const [tab, setTab] = useState("sheets");
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "all" | "details" | "review" | "summary"
  >("all");
  const [query, setQuery] = useState("");
  const [cache, setCache] = useState<OfflineCache>(() => readOfflineCache());
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  useEffect(() => {
    setCache(readOfflineCache());
    const refreshCache = () => setCache(readOfflineCache());
    const updateStatus = () => setOnline(navigator.onLine);
    window.addEventListener("storage", refreshCache);
    window.addEventListener("focus", refreshCache);
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);
    return () => {
      window.removeEventListener("storage", refreshCache);
      window.removeEventListener("focus", refreshCache);
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, [user?.id, role]);

  const cachedSheets = useMemo(
    () =>
      cache.sheetSummaries.map((summary) =>
        readSheet(summary, cache.sheets[summary.id] as Record<string, unknown> | undefined),
      ),
    [cache],
  );
  const search = utilitySearchKey(query);
  const filteredSheets = cachedSheets.filter(
    ({ summary, availability }) =>
      (availabilityFilter === "all" || availability === availabilityFilter) &&
      utilitySearchKey(`${summary.name} ${summary.occupation ?? ""}`).includes(search),
  );
  const detailedCount = cachedSheets.filter((sheet) => sheet.availability === "details").length;
  const reviewCount = cachedSheets.filter((sheet) => sheet.availability === "review").length;
  const summaryCount = cachedSheets.length - detailedCount - reviewCount;
  const resetFilters = () => {
    setAvailabilityFilter("all");
    setQuery("");
    setTab("sheets");
  };
  const updated = new Date(cache.updatedAt);
  const hasCache = Number.isFinite(updated.getTime()) && updated.getTime() > 0;

  return (
    <div data-page-layout className="tadeon-page tadeon-route-offline space-y-6">
      <PageHeader
        section="offline"
        eyebrow="Memória neste navegador"
        title={UTILITY_AREAS.offline.label}
        description="Consulte neste aparelho as fichas que você abriu enquanto estava conectado."
        actions={
          <Button variant="outline" size="sm" onClick={() => setCache(readOfflineCache())}>
            <RefreshCw className="h-4 w-4" />
            Ler cópia local
          </Button>
        }
      >
        <Badge variant="outline" className="gap-1.5">
          <Eye className="h-3.5 w-3.5" />
          Somente leitura
        </Badge>
        <p className="text-xs text-muted-foreground">
          {hasCache
            ? `Cópia atualizada em ${updated.toLocaleString("pt-BR")}`
            : "Nenhuma cópia local disponível"}
        </p>
      </PageHeader>

      <UtilitySummary
        items={[
          {
            label: "Fichas locais",
            value: cachedSheets.length,
            detail: "Nesta conta e navegador",
            icon: BookOpenText,
            action: hasCache
              ? {
                  name: "Mostrar todas as fichas",
                  run: resetFilters,
                  pressed: tab === "sheets" && availabilityFilter === "all" && !query,
                }
              : undefined,
          },
          {
            label: "Com detalhes",
            value: detailedCount,
            detail: "Recursos e atributos",
            icon: FileText,
            tone: "local",
            ratio: cachedSheets.length ? detailedCount / cachedSheets.length : undefined,
            action: hasCache
              ? {
                  name: "Filtrar fichas com detalhes",
                  pressed: tab === "sheets" && availabilityFilter === "details",
                  run: () => {
                    setAvailabilityFilter(
                      tab === "sheets" && availabilityFilter === "details" ? "all" : "details",
                    );
                    setTab("sheets");
                  },
                }
              : undefined,
          },
          {
            label: "Conexão",
            value: online ? "Conectado" : "Offline",
            detail: "Estado da rede",
            icon: online ? Wifi : CloudOff,
            tone: online ? "healthy" : "warning",
          },
        ]}
      />
      <details className="tadeon-utility-note">
        <summary>Cópia deste dispositivo</summary>
        <p>
          O conteúdo é preparado ao abrir as áreas conectado. Ler novamente a cópia não busca dados
          no servidor. O acesso depende da sessão verificada; este arquivo não substitui um backup.
        </p>
      </details>
      {hasCache && (
        <div className="tadeon-utility-toolbar">
          {tab === "sheets" && (
            <label>
              Buscar fichas locais
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Nome ou ocupação"
                type="search"
              />
            </label>
          )}
          {tab === "master" && (
            <p className="flex-1 text-sm">Última condução salva neste navegador</p>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline">Limpar cópia local</Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="tadeon-utility-dialog" data-utility-tone="danger">
              <AlertDialogHeader>
                <AlertDialogTitle>Limpar a cópia desta conta?</AlertDialogTitle>
                <AlertDialogDescription>
                  Os dados principais permanecem no servidor. Será necessário abrir as áreas
                  conectado para preparar outra cópia neste navegador.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="tadeon-utility-review">
                <strong>
                  {cachedSheets.length} {cachedSheets.length === 1 ? "ficha" : "fichas"}
                </strong>
                {role === "mestre" && cache.master && <strong>Campanha local</strong>}
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground"
                  onClick={() => {
                    const cleared = clearOfflineCache();
                    const next = readOfflineCache();
                    setCache(next);
                    if (cleared) resetFilters();
                    if (!cleared) toast.error("O navegador não permitiu limpar a cópia.");
                    else toast.success("Cópia local removida.");
                  }}
                >
                  Limpar cópia
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
      {!hasCache ? (
        <Card family="folio" className="tadeon-surface rounded-2xl px-6 py-16 text-center">
          <CloudOff className="mx-auto h-10 w-10 text-muted-foreground" />
          <h2 className="mt-4 font-cinzel text-xl font-semibold">Arquivo local ainda vazio</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
            Quando estiver conectado, abra o dashboard, as fichas importantes e o Painel do Mestre.
            O Nexus preparará automaticamente uma versão de consulta neste dispositivo.
          </p>
        </Card>
      ) : (
        <Tabs value={tab} onValueChange={setTab} className="space-y-4">
          <TabsList
            className={`grid h-auto w-full bg-card/60 p-1 md:w-fit ${role === "mestre" ? "grid-cols-2" : "grid-cols-1"}`}
          >
            <TabsTrigger value="sheets" className="gap-2">
              <BookOpenText className="h-4 w-4" />
              Fichas
            </TabsTrigger>
            {role === "mestre" && (
              <TabsTrigger value="master" className="gap-2">
                <ShieldCheck className="h-4 w-4" />
                Campanha
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="sheets">
            <div className="tadeon-utility-results">
              <p role="status">
                {filteredSheets.length} de {cachedSheets.length}{" "}
                {cachedSheets.length === 1 ? "ficha" : "fichas"}{" "}
                {availabilityFilter === "details" && "· com detalhes"}
              </p>
              <div className="tadeon-availability-filters">
                {(summaryCount > 0 || availabilityFilter === "summary") && (
                  <Button
                    size="sm"
                    variant="outline"
                    aria-pressed={availabilityFilter === "summary"}
                    onClick={() =>
                      setAvailabilityFilter(availabilityFilter === "summary" ? "all" : "summary")
                    }
                  >
                    <BookOpenText aria-hidden /> Só resumo · {summaryCount}
                  </Button>
                )}
                {(reviewCount > 0 || availabilityFilter === "review") && (
                  <Button
                    size="sm"
                    variant="outline"
                    data-utility-tone="warning"
                    aria-pressed={availabilityFilter === "review"}
                    onClick={() =>
                      setAvailabilityFilter(availabilityFilter === "review" ? "all" : "review")
                    }
                  >
                    <FileText aria-hidden /> Revisar · {reviewCount}
                  </Button>
                )}
                {(query || availabilityFilter !== "all") && (
                  <Button variant="ghost" size="sm" onClick={resetFilters}>
                    Limpar filtros
                  </Button>
                )}
              </div>
            </div>
            {filteredSheets.length === 0 ? (
              <EmptyCard
                text={
                  cachedSheets.length
                    ? "Nenhuma ficha corresponde aos filtros."
                    : "Abra uma ficha com conexão para consultá-la neste dispositivo."
                }
              />
            ) : (
              <div className="tadeon-offline-sheet-grid">
                {filteredSheets.map((sheet) => (
                  <OfflineSheetCard key={sheet.summary.id} sheet={sheet} online={online} />
                ))}
              </div>
            )}
          </TabsContent>

          {role === "mestre" && (
            <TabsContent value="master">
              {cache.master ? (
                <OfflineMaster cache={cache.master} />
              ) : (
                <EmptyCard text="Abra o Painel do Mestre conectado para preparar esta seção." />
              )}
            </TabsContent>
          )}
        </Tabs>
      )}
    </div>
  );
}

function OfflineSheetCard({
  sheet,
  online,
}: {
  sheet: ReturnType<typeof readSheet>;
  online: boolean;
}) {
  const { summary, data, availability, tdv, derived } = sheet;
  const invalidTdv = availability === "review";
  const attributes = (derived?.matrices ?? data?.attributes ?? {}) as Record<string, number>;
  const stats = (data?.stats ?? {}) as Record<string, number>;
  const resources: [string, number, number?][] =
    tdv && derived
      ? [
          ["PV", tdv.resources.pv, derived.maximums.pv],
          ["PI", tdv.resources.pi, derived.maximums.pi],
          ["PE", tdv.resources.pe, derived.maximums.pe],
        ]
      : [
          ["PV", stats.pv_current],
          ["PS", stats.ps_current],
          ["PE", stats.pe_current],
          ["PA", stats.pa_current],
        ];
  const identity = (data?.identity_data ?? {}) as Record<string, unknown>;

  return (
    <Card family="folio" className="tadeon-offline-folio" data-availability={availability}>
      <div className="tadeon-offline-folio__meta">
        <span>
          {summary.rules_version === 2 || tdv ? "Desenvolvimento" : "Exposição"}{" "}
          {derived ? derived.development : (summary.development ?? summary.exposure ?? 0)}%
        </span>
        <span>
          {invalidTdv ? "Revisar cópia" : data ? "Detalhes disponíveis" : "Somente resumo"}
        </span>
      </div>
      <h2 className="tadeon-offline-folio__title">{summary.name}</h2>
      <p className="text-xs text-muted-foreground">
        {summary.occupation || "Ocupação não definida"}
      </p>
      {invalidTdv ? (
        <p role="alert" className="tdv-note">
          {online
            ? "Abra a versão principal para conferir esta ficha."
            : "Reconecte-se para conferir esta ficha na versão principal."}{" "}
          Os dados locais foram preservados.
        </p>
      ) : data ? (
        <>
          <dl className="tadeon-offline-resources" aria-label="Recursos locais">
            {resources.map(([label, value, max]) => (
              <div key={label} data-utility-tone={label}>
                <dt>{label}</dt>
                <dd>
                  {typeof value === "number" ? value : <span aria-label="Não armazenado">n/d</span>}
                  {max !== undefined && <small> / {max}</small>}
                  {max !== undefined && max > 0 && (
                    <span className="tadeon-utility-gauge" aria-hidden>
                      <span
                        style={{ width: Math.min(100, Math.max(0, (value / max) * 100)) + "%" }}
                      />
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {Object.entries(attributes).map(([key, value]) => (
              <Badge key={key} variant="secondary">
                {key} {tdv && DICE[value] ? `d${DICE[value]}` : value}
              </Badge>
            ))}
          </div>
          {typeof identity.conviction === "string" && identity.conviction && (
            <p className="mt-4 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">Convicção:</span>{" "}
              {identity.conviction}
            </p>
          )}
        </>
      ) : (
        <p className="mt-4 text-xs text-muted-foreground">
          {online
            ? "Abra a versão principal para guardar os detalhes."
            : "Abra a ficha quando estiver conectado para guardar os detalhes."}
        </p>
      )}
      {online && (
        <Button asChild variant="outline" size="sm" className="tadeon-offline-folio__action">
          <Link to="/sheet/$id" params={{ id: summary.id }}>
            Abrir versão principal
          </Link>
        </Button>
      )}
    </Card>
  );
}

function OfflineMaster({ cache }: { cache: NonNullable<OfflineCache["master"]> }) {
  const tdv = tdvMasterSchema.safeParse(cache.tdv2);
  if (tdv.success) {
    const s = tdv.data;
    return (
      <div className="grid gap-4">
        <Card family="folio" className="tadeon-surface rounded-2xl p-4 md:p-6">
          <p className="tadeon-eyebrow">Condução TdV II · somente leitura</p>
          <h2 className="font-cinzel text-2xl">{s.title || "Cena sem título"}</h2>
          <p>{s.objective}</p>
          <div className="tadeon-pressure-list">
            <h3>Frentes de Pressão</h3>
            {!s.pressures.length && <p>Nenhum registro.</p>}
            {s.pressures.map((p, i) => (
              <div key={i} data-utility-tone={p.value === 4 ? "danger" : "warning"}>
                <strong>
                  {p.name || "Frente"} · {p.value}/4
                </strong>
                <div aria-hidden>
                  {[1, 2, 3, 4].map((step) => (
                    <span key={step} data-filled={step <= p.value} />
                  ))}
                </div>
                <p>{p.value === 4 ? p.rupture : p.cause}</p>
              </div>
            ))}
          </div>
          <ReadOnlyList
            title={`Rodada ${s.round}`}
            items={s.participants.map(
              (p) =>
                `${p.name}: ${p.impulses} Impulsos, ${p.ordinaryResponse === false ? "Sem Resposta ordinária" : p.response ? "1 Resposta" : "Resposta utilizada"}. ${p.position}`,
            )}
          />
          <ReadOnlyList title="Pistas" items={s.investigation.clues.map((c) => c.name)} />
          <p className="tdv-note">
            Cópia local da última condução aberta nesta conta. A edição e a sincronização exigem
            conexão.
          </p>
        </Card>
      </div>
    );
  }
  const activeScenes = (cache.scenes as Array<Record<string, unknown>>).filter(
    (scene) => scene.status === "Em curso",
  );
  const pendingClues = (cache.clues as Array<Record<string, unknown>>).filter(
    (clue) => !clue.discovered,
  );
  const activeFolds = (cache.folds as Array<Record<string, unknown>>).filter(
    (fold) => !fold.sealed,
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_.9fr]">
      <Card family="folio" className="tadeon-surface rounded-2xl p-4 md:p-6">
        <p className="tadeon-eyebrow">Campanha</p>
        <h2 className="font-cinzel text-2xl font-semibold">{cache.campaignTitle}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {cache.campaignPhase || "Fase não registrada"}
        </p>
        <div className="mt-5 space-y-2">
          <ReadOnlyList
            title="Cenas em curso"
            items={activeScenes.map((item) => String(item.title ?? "Cena sem título"))}
          />
          <ReadOnlyList
            title="Pistas pendentes"
            items={pendingClues.slice(0, 8).map((item) => String(item.title ?? "Pista sem título"))}
          />
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-3">
        {[
          ["Cenas", cache.scenes.length],
          ["NPCs", cache.npcs.length],
          ["Ameaças", cache.threats.length],
          ["Dobras ativas", activeFolds.length],
        ].map(([label, value]) => (
          <Card family="folio" key={String(label)} className="tadeon-surface rounded-2xl p-4">
            <p className="font-sans text-2xl font-medium tabular-nums">{value}</p>
            <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
              {label}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}

function ReadOnlyList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl border border-border/60 p-3">
      <div className="mb-2 flex items-center gap-2">
        <FileText className="h-3.5 w-3.5 text-primary" />
        <p className="text-xs font-semibold">{title}</p>
      </div>
      {items.length ? (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {items.map((item, index) => (
            <li key={`${item}-${index}`}>• {item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">Nenhum registro.</p>
      )}
    </div>
  );
}

function EmptyCard({ text }: { text: string }) {
  return (
    <Card family="folio" className="tadeon-surface rounded-2xl px-5 py-12 text-center">
      <p className="text-sm text-muted-foreground">{text}</p>
    </Card>
  );
}
