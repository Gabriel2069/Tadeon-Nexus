import { MasterFieldChoice as TdvSelect, MasterChoice } from "./master-choice";
import { TdvPresenceFields, TdvPresenceScale } from "./tdv2-presence-fields";
import { MOLDS, presenceMold, selectPresenceMold } from "@/lib/tdv2-presence";
import { MasterAppearance } from "./master-appearance";
import { masterAppearance } from "./master-tone";
import { FioIcon } from "@/components/sheet/fio-icon";
import { TdvArsenal } from "@/components/sheet/tdv-arsenal";
import { tabletopPersistenceService } from "@/lib/tabletop/tabletop-persistence-service";
import { TdvOperations, TdvPhysicalResolution, TdvOppositionRead } from "./tdv2-procedures";
import { cacheTdv2MasterState } from "@/lib/offline-cache";
import { WorkspaceActions } from "@/components/workspace-actions";
import { AssetLibraryPanel } from "@/components/assets/asset-library-panel";
import { loadFeatureFlags } from "@/lib/feature-flag-repository";
import { useEffect, useState, useRef } from "react";
import { Link, useBlocker } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageState } from "@/components/page-state";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import { AlertTriangle, Loader2 } from "lucide-react";
import { SaveStatus } from "@/components/save-status";
import { Section } from "@/components/sheet/sheet-ui";
import {
  TdvDisclosure,
  TdvCheck,
  TdvField,
  TdvNumber,
} from "@/components/sheet/tdv2-sheet";
import { useMasterDraft } from "./use-master-draft";
import {
  DICE,
  DIFFICULTIES,
  POSITIONS,
  RECORD_FIELDS,
  constitution,
  MATRICES,
  ALINHAVOS,
  type Matrix,
  readTest,
  resolveTest,
  tdv2CharacterSchema,
  uid,
  type TdvCharacter,
} from "@/lib/tdv2";
import {
  newOpposition,
  newTdvMaster,
  nextRound, advancePhase,
  orderInitiative,
  ordinaryRoundEconomy, reconcileParticipantEconomy,
  pressureChange,
  spendImpulse,
  spendResponse,
  tdvMasterSchema,
  type TdvMasterState,
} from "@/lib/tdv2-master";
import { toast } from "sonner";
import "@/styles/workspace.css";
import "@/styles/sheet-premium.css";

const ROUND_PHASES = ["Abertura", "Suporte", "Intervenção", "Fechamento"] as const;
function MasterParticipantReserves({ character }: { character?: TdvCharacter }) {
  if (!character) return null;
  const { maximums } = constitution(character);
  return (
    <div className="tdv-master-reserves">
      {([
        ["pv", "Vitalidade"],
        ["pi", "Inteireza"],
        ["pe", "Esforço"],
      ] as const).map(([key, label]) => {
        const current = character.resources[key];
        const maximum = maximums[key];
        return (
          <div key={key} data-resource={key.toUpperCase()}>
            <span><FioIcon name={label} /> {label}</span>
            <strong>{current} <small>/ {maximum}</small></strong>
            <span className="tadeon-master-metric-rail" aria-hidden="true">
              <span style={{ width: `${maximum > 0 ? Math.min(100, Math.max(0, current / maximum * 100)) : 0}%` }} />
            </span>
          </div>
        );
      })}
    </div>
  );
}
type RosterRow = { id: string; name: string; tdv2_data: TdvCharacter; updated_at: string };
type InitiativeBridge = {
  queue: readonly { name: string; isPlayer: boolean }[];
  onAdd: (row: { name: string; pv: number }) => void;
};

export function Tdv2MasterPanel({
  initiative,
  embedded = false,
  initialTab = "scene",
}: {
  initiative?: InitiativeBridge;
  embedded?: boolean;
  initialTab?: string;
}) {
  const { user, role } = useAuth();
  return (
    <TdvMasterWorkspace key={`${user?.id}:${role}`} initiative={initiative} embedded={embedded} initialTab={initialTab} />
  );
}
function TdvMasterWorkspace({ embedded, initialTab, initiative }: { initiative?: InitiativeBridge; embedded: boolean; initialTab: string }) {
  const { user, role } = useAuth();
  const [error, setError] = useState<string | null>(null),
    [loading, setLoading] = useState(true),
    [attempt, setAttempt] = useState(0),
    [roster, setRoster] = useState<RosterRow[]>([]),
    [legacy, setLegacy] = useState<{ id: string; name: string }[]>([]),
    [pressureCause, setPressureCause] = useState(""),
    [busy, setBusy] = useState<string | null>(null),
    [tab, setTab] = useState(initialTab);
  const revision = useRef(0);
  const [conflict, setConflict] = useState(false);
  const [scenes, setScenes] = useState<{ id: string; name: string }[]>([]);
  const draft = useMasterDraft<{ id: string; state: TdvMasterState }>(async (snapshot, signal) => {
    if (conflict) throw new Error("A condução mudou em outra janela.");
    const parsed = tdvMasterSchema.parse(snapshot.state);
    const { data, error } = await supabase
      .from("game_settings")
      .update({ tdv2_state: parsed as never })
      .eq("id", snapshot.id)
      .eq("tdv2_revision", revision.current)
      .select("id,tdv2_revision,tdv2_state")
      .abortSignal(signal)
      .maybeSingle();
    signal.throwIfAborted();
    if (error) throw error;
    if (!data) {
      setConflict(true);
      throw new Error("A condução mudou em outra janela.");
    }
    revision.current = data.tdv2_revision;
    return { ...snapshot, state: tdvMasterSchema.parse(data.tdv2_state) };
  });
  useEffect(() => {
    if (!draft.value || !user || role !== "mestre") return;
    const timer = window.setTimeout(
      () => cacheTdv2MasterState(draft.value!.state, { userId: user.id, role }),
      600,
    );
    return () => window.clearTimeout(timer);
  }, [draft.value, user, role]);
  const latest = useRef<TdvMasterState | null>(null);
  const [initiativeMatrix, setInitiativeMatrix] = useState<Matrix>("Cadência");
  const [initiativeSkill, setInitiativeSkill] = useState<string>("Iniciativa");
  const initiativeAbort = useRef<AbortController | null>(null);
  useEffect(() => () => initiativeAbort.current?.abort(), []);
  latest.current = draft.value?.state ?? null;
  const [assetsEnabled, setAssetsEnabled] = useState(false);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void loadFeatureFlags().then((flags) => {
      if (alive) setAssetsEnabled(flags.nexus_assets_v2_enabled);
    });
    return () => {
      alive = false;
    };
  }, []);
  const load = draft.load;
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    void (async () => {
      try {
        const [settings, sheets] = await Promise.all([
          supabase
            .from("game_settings")
            .select("id,campaign_id,tdv2_state,tdv2_revision")
            .eq("key", "global")
            .abortSignal(abort.signal)
            .maybeSingle(),
          supabase
            .from("character_sheets")
            .select("id,name,rules_version,tdv2_data,updated_at")
            .abortSignal(abort.signal),
        ]);
        if (abort.signal.aborted) return;
        if (settings.error || sheets.error || !settings.data)
          throw new Error("Não foi possível carregar a condução da mesa.");
        const raw = settings.data.tdv2_state;
        const empty = !raw || (typeof raw === "object" && Object.keys(raw).length === 0);
        const state = empty ? newTdvMaster() : tdvMasterSchema.parse(raw);
        revision.current = settings.data.tdv2_revision ?? 0;
        setConflict(false);
        setCampaignId(settings.data.campaign_id);
        if (settings.data.campaign_id) {
          const result = await tabletopPersistenceService.listScenes(settings.data.campaign_id);
          if (abort.signal.aborted) return;
          setScenes(result);
        } else setScenes([]);
        load({ id: settings.data.id, state });
        setLegacy(
          (sheets.data ?? [])
            .filter((row) => row.rules_version !== 2)
            .map((row) => ({ id: row.id, name: row.name })),
        );
        setRoster(
          (sheets.data ?? []).flatMap((row) => {
            const c = tdv2CharacterSchema.safeParse(row.tdv2_data);
            return row.rules_version === 2 && c.success
              ? [{ id: row.id, name: row.name, tdv2_data: c.data, updated_at: row.updated_at }]
              : [];
          }),
        );
        setError(null);
      } catch {
        if (!abort.signal.aborted)
          setError(
            "A condução não pôde ser carregada ou precisa de revisão de formato. Nenhum registro foi substituído.",
          );
      } finally {
        if (!abort.signal.aborted) setLoading(false);
      }
    })();
    return () => abort.abort();
  }, [attempt, load]);
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) =>
      (draft.dirty || draft.saving) &&
      (embedded
        ? current.pathname !== next.pathname ||
          JSON.stringify(current.search) !== JSON.stringify(next.search)
        : current.pathname !== next.pathname),
    enableBeforeUnload: draft.dirty || draft.saving,
    withResolver: true,
  });
  if (loading)
    return (
      <div role="status" className="p-8">
        <Loader2 className="animate-spin" />
        Reunindo a condução TdV II…
      </div>
    );
  if (error || !draft.value)
    return (
      <PageState
        icon={AlertTriangle}
        title="A condução TdV II não abriu"
        description={error ?? "Registro indisponível."}
        action={<Button onClick={() => setAttempt((n) => n + 1)}>Tentar novamente</Button>}
      />
    );
  const s = draft.value.state,
    update = (state: TdvMasterState) => draft.update("state", state),
    field = (
      key:
        | "title"
        | "objective"
        | "oppositionGoal"
        | "endCondition"
        | "position"
        | "urgency"
        | "rest"
        | "notes",
      value: string,
    ) => update({ ...s, [key]: value });
  const run = (fn: () => TdvMasterState) => {
    try {
      update(fn());
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const turns = s.participants.map((original) =>
    reconcileParticipantEconomy(original, roster.find((row) => row.id === original.sheetId)?.tdv2_data)
  );
  const available = roster.filter((row) => row.tdv2_data.ready && !turns.some((turn) => turn.sheetId === row.id));
  const addParticipant = (row: RosterRow) => {
    if (s.participants.some((p) => p.sheetId === row.id)) return;
    const c = constitution(row.tdv2_data), economy = ordinaryRoundEconomy(row.tdv2_data);
    update({
      ...s,
      participants: [
        ...s.participants,
        {
          id: uid(),
          sheetId: row.id,
          name: row.name,
          cadence: c.matrices["Cadência"],
          score: null,
          impulses: economy.maxImpulses,
          response: economy.ordinaryResponse,
          ...economy,
          position: "Disputada",
        },
      ],
    });
  };
  const rollInitiative = async (id: string) => {
    const participant = s.participants.find((p) => p.id === id),
      row = roster.find((r) => r.id === participant?.sheetId);
    if (!row || busy) return;
    setBusy(id);
    const controller = new AbortController();
    initiativeAbort.current = controller;
    try {
      const rolled = resolveTest(row.tdv2_data, {
        matrix: initiativeMatrix,
        alinhavo: initiativeSkill,
        dt: 2,
        prumoPro: 0,
        prumoDes: 0,
        tentoPro: 0,
        tentoDes: 0,
        force: "",
        extraordinary: false,
        counterpart: "",
        context: {
          intention: "Disputar Iniciativa",
          approach: "Disputa de prioridade pela abordagem pertinente",
          change: `Rodada ${s.round}`,
          point: s.objective,
          risk: true,
        },
      });
      const { data, error } = await supabase
        .from("character_sheets")
        .update({ tdv2_data: rolled.character as never })
        .eq("id", row.id)
        .eq("updated_at", row.updated_at)
        .select("updated_at")
        .abortSignal(controller.signal)
        .maybeSingle();
      if (controller.signal.aborted) return;
      if (error || !data)
        throw new Error("A ficha mudou durante a ação; atualize antes de rolar novamente.");
      setRoster((previous) =>
        previous.map((r) =>
          r.id === row.id ? { ...r, tdv2_data: rolled.character, updated_at: data.updated_at } : r,
        ),
      );
      const current = latest.current;
      if (current && current.round === s.round && current.phase === s.phase)
        update({
          ...current,
          participants: current.participants.map((p) =>
            p.id === id
              ? { ...p, score: rolled.result.criticalFailure ? 0 : rolled.result.enlace }
              : p,
          ),
        });
      toast.info(
        `Prumo ${rolled.result.prumo} + Tento ${rolled.result.tento} = ${rolled.result.enlace}${rolled.result.criticalFailure ? " · Falha Crítica, Cadência Abalada" : ""}`,
      );
    } catch (e) {
      if (!controller.signal.aborted) toast.error((e as Error).message);
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  };
  const applyToSheet = async (row: RosterRow, character: TdvCharacter, useResponse = false) => {
    if (busy) return false;
    setBusy(row.id);
    const controller = new AbortController();
    initiativeAbort.current = controller;
    try {
      const snapshot = draft.value!;
      let scene = snapshot.state;
      if (useResponse) {
        const participant = scene.participants.find((p) => p.sheetId === row.id);
        if (!participant || !ordinaryRoundEconomy(character).ordinaryResponse)
          throw new Error(
            "Sem Resposta ordinária disponível; a exceção exige autorização expressa.",
          );
        scene = spendResponse(scene, participant.id, row.tdv2_data);
      }
      scene = { ...scene, participants: scene.participants.map((p) => p.sheetId === row.id ? reconcileParticipantEconomy(p, character) : p) };
      const { data, error } = await supabase
        .rpc(
          "apply_tdv2_scene_action" as never,
          {
            p_sheet_id: row.id,
            p_sheet_updated_at: row.updated_at,
            p_character: tdv2CharacterSchema.parse(character),
            p_settings_id: snapshot.id,
            p_scene_revision: revision.current,
            p_scene: scene,
          } as never,
        )
        .abortSignal(controller.signal);
      if (controller.signal.aborted) return false;
      if (error || !data)
        throw new Error(
          "A ficha ou a cena mudou. Recarregue antes de aplicar a consequência; nada foi cobrado parcialmente.",
        );
      const result = data as unknown as {
        sheetUpdatedAt: string;
        sceneRevision: number;
        scene: unknown;
      };
      const persisted = tdvMasterSchema.parse(result.scene);
      revision.current = result.sceneRevision;
      if (latest.current === snapshot.state) draft.load({ id: snapshot.id, state: persisted });
      else if (latest.current)
        draft.update("state", {
          ...latest.current,
          participants: latest.current.participants.map((p) => {
            const authoritative = persisted.participants.find((x) => x.id === p.id);
            return authoritative
              ? {
                  ...p,
                  impulses: authoritative.impulses,
                  response: authoritative.response,
                  maxImpulses: authoritative.maxImpulses,
                  ordinaryResponse: authoritative.ordinaryResponse,
                }
              : p;
          }),
        });
      setRoster((previous) =>
        previous.map((r) =>
          r.id === row.id ? { ...r, tdv2_data: character, updated_at: result.sheetUpdatedAt } : r,
        ),
      );
      toast.success(
        "Consequência incorporada à ficha. Não aplique novamente o mesmo acontecimento.",
      );
      return true;
    } catch (e) {
      if (!controller.signal.aborted) toast.error((e as Error).message);
      return false;
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  };
  return (
    <MasterAppearance tool={tab}>
    <div
      {...masterAppearance(tab)}
      data-page-layout={embedded ? undefined : true}
      className={
        embedded ? "tadeon-tdv2-master" : "tadeon-page tadeon-master-panel tadeon-tdv2-master"
      }
    >
      {embedded ? (
        <div className="tdv-actions tdv-master-storage-strip" role="group" aria-label="Salvamento da condução">
          <div>
            <strong>Condução TdV II</strong>
            <p>Cena, rodada, operações e Pressão têm salvamento próprio.</p>
            {s.tabletopSceneId && <small>Destino dos contadores na Mesa · {scenes.find(scene => scene.id === s.tabletopSceneId)?.name || "Confira a cena vinculada"}</small>}
          </div>
          <SaveStatus
            state={
              draft.error ? "error" : draft.saving ? "saving" : draft.dirty ? "pending" : "saved"
            }
            savedAt={draft.savedAt}
            onRetry={() => void draft.save()}
          />
          <Button
            disabled={!draft.dirty || draft.saving || conflict}
            onClick={() => void draft.save()}
          >
            Salvar condução
          </Button>
          <Button variant="outline" asChild>
            <Link to="/tabletop">Abrir Mesa</Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/master-panel" search={{ edition: undefined, tab: undefined }}>
              Ferramentas da campanha
            </Link>
          </Button>
        </div>
      ) : (
        <PageHeader
          section="master"
          eyebrow="TdV II · Condução da Tessitura"
          title="Painel do Mestre"
          description="Objetivo, Posição, Pressão e aquilo que permanece."
          actions={
            <div className="tdv-actions">
              {!embedded && <WorkspaceActions workspace="/master-panel" />}
              <SaveStatus
                state={
                  draft.error
                    ? "error"
                    : draft.saving
                      ? "saving"
                      : draft.dirty
                        ? "pending"
                        : "saved"
                }
                savedAt={draft.savedAt}
                onRetry={() => void draft.save()}
              />
              <Button
                disabled={!draft.dirty || draft.saving || conflict}
                onClick={() => void draft.save()}
              >
                Salvar condução
              </Button>
              <Button variant="outline" asChild>
                <Link to="/tabletop">Abrir Mesa</Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link to="/master-panel" search={{ edition: undefined, tab: undefined }}>
                  Ferramentas da campanha
                </Link>
              </Button>
            </div>
          }
        />
      )}
      {conflict && (
        <div className="tdv-legacy-notice" role="alert">
          <h2>A condução mudou em outra janela</h2>
          <p>
            Seu rascunho continua aqui. Guarde uma cópia antes de carregar a versão atual; salvar
            por cima está bloqueado.
          </p>
          <div className="tdv-actions">
            <Button
              onClick={() => {
                const url = URL.createObjectURL(
                  new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }),
                );
                const a = document.createElement("a");
                a.href = url;
                a.download = "conducao-tdv2-rascunho.json";
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              Guardar rascunho
            </Button>
            <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
              Carregar versão atual
            </Button>
          </div>
        </div>
      )}
      {initiative && tab === "scene" && (
        <section className="tdv-turn-overview" aria-label="Rodada em foco">
          <div className="tdv-master-caption">
            <h2 className="font-cinzel text-xl">Rodada {s.round}</h2>
            <Button variant="outline" onClick={() => document.getElementById("tdv-round-phases")?.focus()}>Ir às etapas</Button>
          </div>
          <p className="tdv-note">Escolha uma ficha pronta para incluir na rodada. Copiar para a fila leva apenas o nome e os PV atuais, com iniciativa zero. As duas ordens são independentes.</p>
          <MasterChoice
            label="Incluir ficha na rodada" value="" disabled={!available.length}
            options={[{value:"", label:available.length ? "Incluir ficha na rodada" : "Nenhuma outra ficha pronta",disabled:true}, ...available.map(row => ({value:row.id,label:row.name}))]}
            onChange={(id) => { const row = available.find(r => r.id === id); if (row) addParticipant(row); }}
          />
          <div className="tdv-turn-grid">
            {turns.map((turn) => {
              const character = roster.find(row => row.id === turn.sheetId)?.tdv2_data;
              const queued = initiative.queue.some(entry => entry.isPlayer && entry.name.trim() === turn.name.trim());
              return <div key={turn.id} className="tdv-turn-card">
                <button type="button" onClick={() => document.getElementById("tdv-turn-" + turn.id)?.focus()} aria-label={"Ir à atuação de " + turn.name}>
                  <strong>{turn.name}</strong>
                  <span>{turn.position}</span>
                  <span><FioIcon name="Impulso" /> Impulsos · {turn.impulses}</span>
                  <span><FioIcon name="Resposta" /> {turn.response ? "Resposta disponível" : turn.ordinaryResponse === false ? "Sem Resposta ordinária" : "Resposta usada"}</span>
                </button>
                <Button variant="outline" disabled={!character || queued || !turn.name.trim()} onClick={() => character && initiative.onAdd({name:turn.name.trim(),pv:character.resources.pv})}>
                  {queued ? "Nome já na fila" : !character ? "Ficha indisponível" : "Copiar para a fila"}
                </Button>
              </div>;
            })}
          </div>
        </section>
      )}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="tdv-tabs">
          <TabsTrigger value="scene">Cena e rodada</TabsTrigger>
          <TabsTrigger value="procedures">Resolução e operações</TabsTrigger>
          <TabsTrigger value="world">Pessoas e ameaças</TabsTrigger>
          <TabsTrigger value="investigation">Investigação e Selagem</TabsTrigger>
          <TabsTrigger value="reference">Referência</TabsTrigger>
          {assetsEnabled && <TabsTrigger value="assets">Arquivos e miniaturas</TabsTrigger>}
        </TabsList>
        <TabsContent value="scene" data-sheet-content>
          <Section id="tdv-master-scene" title="O que está em disputa">
            <TdvField
              label="Título da cena"
              value={s.title}
              onChange={(v) => field("title", v)}
              short
            />
            <div className="tdv-grid">
              {(
                [
                  ["objective", "Objetivo dos personagens"],
                  ["oppositionGoal", "Objetivo da oposição"],
                  ["endCondition", "Condições de encerramento e rotas alternativas"],
                  ["position", "Posição inicial e relações decisivas"],
                  ["urgency", "Urgência e janela de oportunidade"],
                  ["rest", "Resto e Permanência"],
                ] as const
              ).map(([key, label]) => (
                <TdvField key={key} label={label} value={s[key]} onChange={(v) => field(key, v)} />
              ))}
            </div>
          </Section>
          <Section id="tdv-master-public-round" title="Rodada pública na Mesa">
            <div className="tdv-field">
              <label htmlFor="tdv-public-scene">Cena que recebe os contadores</label>
              <MasterChoice id="tdv-public-scene" label="Cena que recebe os contadores"
                value={s.tabletopSceneId ?? ""}
                onChange={(value) => update({ ...s, tabletopSceneId: value })}
                options={[{value:"", label:"Manter rodada apenas na condução privada"}, ...scenes.map(scene => ({value:scene.id,label:scene.name}))]}
              />
            </div>
            <p className="tdv-note">
              Ao salvar, somente rodada, Impulsos, Resposta e Posição serão publicados nos tokens
              vinculados às fichas participantes. Objetivos, pistas e notas continuam privados. Com
              a sala ativa, a Mesa recebe a atualização; fora dela, carregue a cena para obter o
              estado salvo.
            </p>
          </Section>
          <Section id="tdv-master-pressure" title="Frentes de Pressão">
            <TdvField
              label="Acontecimento ou intervenção que altera a Pressão"
              value={pressureCause}
              onChange={setPressureCause}
            />
            <div className="tdv-folios">
              {s.pressures.map((front) => (
                <div className="tdv-folio tdv-master-pressure-front" key={front.id} data-level={front.value}>
                  <TdvField
                    label="Nome da frente"
                    value={front.name}
                    short
                    onChange={(v) =>
                      update({
                        ...s,
                        pressures: s.pressures.map((p) =>
                          p.id === front.id ? { ...p, name: v } : p,
                        ),
                      })
                    }
                  />
                  <TdvField
                    label="Ruptura anunciada ao atingir 4"
                    value={front.rupture}
                    onChange={(v) =>
                      update({
                        ...s,
                        pressures: s.pressures.map((p) =>
                          p.id === front.id ? { ...p, rupture: v } : p,
                        ),
                      })
                    }
                  />
                  <div className="tdv-master-pressure-track" aria-hidden="true">
                    {[1, 2, 3, 4].map((level) => (
                      <span key={level} data-filled={level <= front.value} data-current={level === front.value}>
                        <FioIcon name="Pressão" />
                        <small>{level}</small>
                      </span>
                    ))}
                  </div>
                  <div className="tdv-actions tdv-master-pressure-controls">
                    <Button
                      variant="outline"
                      disabled={front.value === 0}
                      onClick={() => run(() => pressureChange(s, front.id, -1, pressureCause))}
                    >
                      Reduzir Pressão
                    </Button>
                    <output aria-label={`Pressão de ${front.name || "frente"}`}>
                      {front.value} / 4
                    </output>
                    <Button
                      variant="outline"
                      disabled={front.value === 4}
                      onClick={() => run(() => pressureChange(s, front.id, 1, pressureCause))}
                    >
                      Aumentar Pressão
                    </Button>
                  </div>
                  {front.value === 4 && (
                    <p role="alert">
                      Ruptura: {front.rupture || "registre a consequência estrutural anunciada"}
                    </p>
                  )}
                  <details>
                    <summary>Histórico da frente</summary>
                    {front.history.map((entry, i) => (
                      <p key={i}>{entry}</p>
                    ))}
                  </details>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      update({ ...s, pressures: s.pressures.filter((p) => p.id !== front.id) })
                    }
                  >
                    Encerrar frente
                  </Button>
                </div>
              ))}
            </div>
            <Button
              variant="outline"
              onClick={() =>
                update({
                  ...s,
                  pressures: [
                    ...s.pressures,
                    { id: uid(), name: "", value: 0, cause: "", rupture: "", history: [] },
                  ],
                })
              }
            >
              Nova frente de Pressão
            </Button>
            <p className="tdv-note">
              Pressão 0–4 acompanha deterioração de uma frente. Não equivale à Tensão pessoal nem à
              Urgência.
            </p>
          </Section>
          <Section id="tdv-master-round" title={`Rodada ${s.round}`}>
            <ol id="tdv-round-phases" tabIndex={-1} className="tdv-master-phase-track" aria-label="Etapas da rodada">
              {ROUND_PHASES.map((phase, index) => (
                <li key={phase} aria-current={phase === s.phase ? "step" : undefined}
                  data-state={!s.phase ? "inactive" : phase === s.phase ? "current" : index < ROUND_PHASES.indexOf(s.phase) ? "past" : "next"}>
                  <span aria-hidden="true">{index + 1}</span>{phase}
                </li>
              ))}
            </ol>
            <div className="tdv-master-round-summary">
              <div><span>Participantes</span><strong>{s.participants.length}</strong></div>
              <div><span><FioIcon name="Impulso" /> Impulsos disponíveis</span><strong>{turns.reduce((sum, p) => sum + p.impulses, 0)}</strong></div>
              <div><span><FioIcon name="Resposta" /> Respostas disponíveis</span><strong>{turns.filter((p) => p.response).length}</strong></div>
            </div>
            <TdvSelect
              label="Matriz da disputa de prioridade"
              value={initiativeMatrix}
              options={MATRICES}
              onChange={(v) => setInitiativeMatrix(v as Matrix)}
            />
            <TdvSelect
              label="Alinhavo da disputa de prioridade"
              value={initiativeSkill}
              options={ALINHAVOS}
              onChange={setInitiativeSkill}
            />
            <div className="tdv-actions">
              {s.phase && <strong aria-live="polite">{s.phase}</strong>}
              {s.phase && s.phase !== "Fechamento" && <Button onClick={() => run(() => advancePhase(s))}>Avançar etapa</Button>}
              {!s.phase && <Button onClick={() => run(() => nextRound(s, roster, true))}>Abrir próxima rodada por etapas</Button>}
              {(!s.phase || s.phase === "Fechamento") && <Button variant="outline" onClick={() => run(() => nextRound(s, roster))}>
                Iniciar próxima rodada
              </Button>}
              {!s.phase && <Button variant="outline" onClick={() => run(() => orderInitiative(s))}>
                Ordenar prioridade contestada
              </Button>}
            </div>
            <p className="tdv-note">
              {s.phase ? "Declare a intenção na Abertura. Impulsos pertencem à etapa escolhida. Respostas dependem de gatilho em qualquer etapa. Dispute precedência somente entre ações concorrentes. Cadência desempata; efeitos compatíveis podem ser simultâneos. No Fechamento, confira durações e gatilhos." : <>Ordem primariamente ficcional. Quando disputada: abordagem pertinente pelo Motor;
              maior Enlace, depois Cadência. Persistindo empate, a ordem anterior permanece para
              decisão da ficção. Impulsos não acumulam.</>}
            </p>
            <div className="tdv-master-participants">
              {turns.map((p) => {
                const character = roster.find((row) => row.id === p.sheetId)?.tdv2_data;
                return (
                <div key={p.id} id={"tdv-turn-" + p.id} tabIndex={-1} className="tdv-folio tdv-master-participant" data-position={p.position}>
                  <div className="tdv-actions tdv-master-participant-heading">
                    <strong>{p.name}</strong>
                    <span className="tdv-master-position">{p.position}</span>
                    <Button variant="ghost" asChild>
                      <Link to="/sheet/$id" params={{ id: p.sheetId }}>
                        Abrir ficha
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() =>
                        update({ ...s, participants: s.participants.filter((x) => x.id !== p.id) })
                      }
                    >
                      Retirar da rodada
                    </Button>
                  </div>
                  <MasterParticipantReserves character={character} />
                  <div className="tdv-grid">
                    {s.phase && <>
                      <TdvField label={`Intenção de ${p.name}`} value={p.intention ?? ""} disabled={s.phase !== "Abertura" && s.phase !== p.actionStage}
                        onChange={(intention) => update({...s, participants:s.participants.map(x=>x.id===p.id?{...x,intention}:x)})} short />
                      <TdvSelect label={`Etapa de ${p.name}`} options={["Sem atuação", "Suporte", "Intervenção"]} value={p.actionStage ?? "Sem atuação"} disabled={s.phase !== "Abertura"}
                        onChange={(v) => update({...s,participants:s.participants.map(x=>x.id===p.id?{...x,actionStage:v==="Suporte"||v==="Intervenção"?v:undefined}:x)})}/>
                    </>}
                    <TdvSelect
                      label={`Posição de ${p.name}`}
                      value={p.position}
                      options={POSITIONS}
                      onChange={(v) =>
                        update({
                          ...s,
                          participants: s.participants.map((x) =>
                            x.id === p.id ? { ...x, position: v as typeof p.position } : x,
                          ),
                        })
                      }
                    />
                    <div className="tdv-actions tdv-master-action-controls">
                      <div className="tdv-master-action-pips" aria-hidden="true">
                        {[1, 2].map((index) => <span key={index} data-filled={index <= p.impulses}><FioIcon name="Impulso" /></span>)}
                        <span data-response="true" data-filled={p.response}><FioIcon name="Resposta" /></span>
                      </div>
                      <output>
                        {p.impulses} Impulsos · {p.response ? "1 Resposta" : p.ordinaryResponse === false ? "Sem Resposta ordinária" : "Resposta utilizada"}
                      </output>
                      <Button
                        variant="outline"
                        disabled={p.impulses < 1 || Boolean(s.phase && s.phase !== p.actionStage)}
                        onClick={() => run(() => spendImpulse(s, p.id, 1, character))}
                      >
                        Usar 1 Impulso
                      </Button>
                      <Button
                        variant="outline"
                        disabled={p.impulses < 2 || Boolean(s.phase && s.phase !== p.actionStage)}
                        onClick={() => run(() => spendImpulse(s, p.id, 2, character))}
                      >
                        Usar 2 Impulsos
                      </Button>
                      <Button
                        variant="outline"
                        disabled={!p.response}
                        onClick={() => run(() => spendResponse(s, p.id, character))}
                      >
                        Usar Resposta
                      </Button>
                    </div>
                  </div>
                  <div className="tdv-actions">
                    <span>
                      Prioridade: {p.score ?? "definida pela ficção"} · Cadência {p.cadence}
                    </span>
                    <Button
                      variant="outline"
                      disabled={p.maxImpulses === 0 || Boolean(busy) || Boolean(s.phase && s.phase !== p.actionStage)}
                      onClick={() => void rollInitiative(p.id)}
                    >
                      Disputar prioridade
                    </Button>
                  </div>
                </div>
              );})}
            </div>
            <details className="tdv-disclosure">
              <summary>Adicionar personagens TdV II</summary>
              {roster
                .filter((r) => r.tdv2_data.ready)
                .map((row) => (
                  <div className="tdv-actions" key={row.id}>
                    <span>{row.name}</span>
                    {row.tdv2_data.foundation?.revision === "TDV-2026-11-23" && (
                      <span className="tdv-note">
                        {row.tdv2_data.resources.pe} PE · {row.tdv2_data.scene.tests?.at(-1)?.intention ?? "Nenhum teste registrado"}
                        {row.tdv2_data.scene.paidEvents?.filter((event) => event.reading).map((event) => (
                          <span key={event.id}>
                            <br />
                            {event.source} · {event.pe} PE · {event.pi} PI
                          </span>
                        ))}
                      </span>
                    )}
                    <Button
                      variant="outline"
                      disabled={s.participants.some((p) => p.sheetId === row.id)}
                      onClick={() => addParticipant(row)}
                    >
                      Incluir na rodada
                    </Button>
                    <Button variant="ghost" asChild>
                      <Link to="/sheet/$id" params={{ id: row.id }}>
                        Revisar Feição e conceder Marco
                      </Link>
                    </Button>
                  </div>
                ))}
            </details>
            {legacy.length > 0 && (
              <details className="tdv-disclosure">
                <summary>Fichas que aguardam revisão para TdV II · {legacy.length}</summary>
                {legacy.map((row) => (
                  <div className="tdv-actions" key={row.id}>
                    <span>{row.name}</span>
                    <Button variant="outline" asChild>
                      <Link to="/sheet/$id" params={{ id: row.id }}>
                        Revisar conversão
                      </Link>
                    </Button>
                  </div>
                ))}
              </details>
            )}
          </Section>
        </TabsContent>
        <TabsContent value="procedures" data-sheet-content>
          <TdvOperations state={s} onChange={update} />
          <TdvPhysicalResolution roster={roster} onApply={applyToSheet} busy={!!busy} />
          <TdvOppositionRead />
        </TabsContent>
        <TabsContent value="world" data-sheet-content>
          <Section id="tdv-master-opposition" title="Estado suficiente da oposição">
            <p className="tdv-note">
              Os quatro Moldes organizam a Anatomia da Presença. Ameaças usam Magnitude I a XX, PP e Entalhes; Enredamento I a V é independente.
            </p>
            <div className="tdv-actions">
              {MOLDS.map((kind) => (
                <Button
                  key={kind}
                  variant="outline"
                  onClick={() =>
                    update({ ...s, opposition: [...s.opposition, selectPresenceMold(newOpposition(kind === "Ameaça" ? "Ameaça" : kind === "Incidental" ? "Figurante" : "Adversário"), kind)] })
                  }
                >
                  {kind === "Ameaça" ? "Nova" : "Novo"} {kind}
                </Button>
              ))}
            </div>
            {s.opposition.map((record, index) => (
              <TdvDisclosure key={record.id} initiallyOpen={!record.name} className="tdv-master-opposition-record">
                <summary>
                  <span className="tdv-master-opposition-heading" data-kind={record.kind}>
                    <FioIcon name={record.kind === "Ameaça" ? "Pressão" : "Guarda"} />
                    <span>{presenceMold(record) ?? "Molde a revisar"} · {record.name || `Presença ${index + 1}`}</span>
                    <TdvPresenceScale record={record} />
                  </span>
                </summary>
                <TdvField
                  label={`Identidade da presença ${index + 1}`}
                  short
                  value={record.name}
                  onChange={(v) =>
                    update({
                      ...s,
                      opposition: s.opposition.map((x) =>
                        x.id === record.id ? { ...x, name: v } : x,
                      ),
                    })
                  }
                />
                <TdvPresenceFields record={record} onChange={(next) => update({
                  ...s, opposition: s.opposition.map(x => x.id === record.id ? next : x),
                })} />
                <Button
                  variant="ghost"
                  onClick={() =>
                    update({ ...s, opposition: s.opposition.filter((x) => x.id !== record.id) })
                  }
                >
                  Remover presença {index + 1}
                </Button>
              </TdvDisclosure>
            ))}
          </Section>
        </TabsContent>
        <TabsContent value="investigation" data-sheet-content>
          <Section id="tdv-master-investigation" title="Investigação">
            <div className="tdv-grid">
              {(
                [
                  ["question", "Pergunta Central"],
                  ["hypothesis", "Hipótese"],
                  ["contradiction", "Contradição"],
                  ["intervention", "Próxima intervenção"],
                ] as const
              ).map(([key, label]) => (
                <TdvField
                  key={key}
                  label={label}
                  value={s.investigation[key]}
                  onChange={(v) =>
                    update({ ...s, investigation: { ...s.investigation, [key]: v } })
                  }
                />
              ))}
            </div>
            <p className="tdv-note">
              Pistas Fundamentais chegam com acesso coerente. O teste decide contexto, tempo,
              exposição e compreensão, sem bloquear a única informação necessária.
            </p>
            {s.investigation.clues.map((clue, index) => (
              <div key={clue.id} className="tdv-folio tdv-master-clue" data-revealed={clue.revealed}>
                <div className="tdv-master-clue-status">
                  <span>{clue.revealed ? "Entregue" : "Reservada"}</span>
                  {clue.fundamental && <span>Fundamental</span>}
                  {clue.deep && <span>Profunda</span>}
                </div>
                <div className="tdv-grid">
                  {(
                    [
                      ["name", "Pista"],
                      ["content", "Conteúdo"],
                      ["relations", "Relações com outras evidências"],
                    ] as const
                  ).map(([key, label]) => (
                    <TdvField
                      key={key}
                      label={`${label} ${index + 1}`}
                      value={clue[key]}
                      onChange={(v) =>
                        update({
                          ...s,
                          investigation: {
                            ...s.investigation,
                            clues: s.investigation.clues.map((x) =>
                              x.id === clue.id ? { ...x, [key]: v } : x,
                            ),
                          },
                        })
                      }
                    />
                  ))}
                </div>
                {(
                  [
                    ["fundamental", "Fundamental"],
                    ["deep", "Profunda"],
                    ["revealed", "Entregue aos personagens"],
                  ] as const
                ).map(([key, label]) => (
                  <TdvCheck
                    key={key}
                    label={`${label} · pista ${index + 1}`}
                    value={clue[key]}
                    onChange={(v) =>
                      update({
                        ...s,
                        investigation: {
                          ...s.investigation,
                          clues: s.investigation.clues.map((x) =>
                            x.id === clue.id ? { ...x, [key]: v } : x,
                          ),
                        },
                      })
                    }
                  />
                ))}
                <Button
                  variant="ghost"
                  onClick={() =>
                    update({
                      ...s,
                      investigation: {
                        ...s.investigation,
                        clues: s.investigation.clues.filter((x) => x.id !== clue.id),
                      },
                    })
                  }
                >
                  Remover pista {index + 1}
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              onClick={() =>
                update({
                  ...s,
                  investigation: {
                    ...s.investigation,
                    clues: [
                      ...s.investigation.clues,
                      {
                        id: uid(),
                        name: "",
                        content: "",
                        fundamental: false,
                        deep: false,
                        revealed: false,
                        relations: "",
                      },
                    ],
                  },
                })
              }
            >
              Nova pista
            </Button>
          </Section>
          <Section id="tdv-master-sealing" title="Selagem">
            <p className="tdv-note">
              Diagnóstico → Acesso → Tecitura → Fixação → Resto e Permanência. Sem DT automática por
              estágio, +3 por Costura ou tarifa universal de Cargas.
            </p>
            {s.seals.map((seal, index) => (
              <div key={seal.id} className="tdv-folio tdv-master-seal">
                <TdvField
                  label={`Nome do Selo ${index + 1}`}
                  value={seal.name}
                  short
                  onChange={(v) =>
                    update({
                      ...s,
                      seals: s.seals.map((x) => (x.id === seal.id ? { ...x, name: v } : x)),
                    })
                  }
                />
                <div className="tdv-grid">
                  {RECORD_FIELDS.Selo.map((key) => (
                    <TdvField
                      key={key}
                      label={`${key} · Selo ${index + 1}`}
                      value={seal.fields[key] || ""}
                      onChange={(v) =>
                        update({
                          ...s,
                          seals: s.seals.map((x) =>
                            x.id === seal.id ? { ...x, fields: { ...x.fields, [key]: v } } : x,
                          ),
                        })
                      }
                    />
                  ))}
                </div>
                <Button
                  variant="ghost"
                  onClick={() => update({ ...s, seals: s.seals.filter((x) => x.id !== seal.id) })}
                >
                  Remover Selo {index + 1}
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              onClick={() =>
                update({ ...s, seals: [...s.seals, { id: uid(), name: "", fields: {} }] })
              }
            >
              Preparar Selagem
            </Button>
          </Section>
        </TabsContent>
        <TabsContent value="reference" data-sheet-content>
          <Section id="tdv-master-reference" title="Referência do Motor">
            <TdvArsenal />
            <p>
              Prumo + Tento = Enlace. Maior Fio é Ascendente; menor é Retorno; Prumo − Tento é
              Desvio Bruto. O Desvio Relativo compara as faixas proporcionais dos dados. O crítico
              exige dupla máxima e cumprimento da condição principal; (1,1) é Falha Crítica.
              Igualdade não basta.
            </p>
            <dl className="tdv-reference-dts">
              {DIFFICULTIES.map((dt, index) => (
                <div key={dt}>
                  <dt>
                    {dt}
                    {dt === 32 ? "+" : ""}
                  </dt>
                  <dd>
                    {
                      [
                        "Rotineira sob risco",
                        "Desafio treinado",
                        "Importante",
                        "Alto",
                        "Excepcional",
                        "Raro",
                        "Limite humano",
                        "Transcendente baixo",
                        "Transcendente alto",
                        "Transcendente máximo",
                      ][index]
                    }
                  </dd>
                </div>
              ))}
            </dl>
            <p>Magnitude I a XX define o orçamento de construção da Ameaça. Enredamento I a V expressa a complexidade da resolução.</p>
            <p>
              Margens: 0–3 Êxito · 4–7 Elevado · 8+ Excepcional · −1/−2 Quase · −3/−5 Consequência ·
              −6 ou menos Severa.
            </p>
            <OppositionMotor />
            <TdvField
              label="Memória da condução"
              value={s.notes}
              onChange={(v) => field("notes", v)}
            />
          </Section>
        </TabsContent>
        {assetsEnabled && (
          <TabsContent value="assets">
            <AssetLibraryPanel campaignId={campaignId} />
          </TabsContent>
        )}
      </Tabs>
      <AlertDialog open={blocker.status === "blocked"}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Condução com alterações pendentes</AlertDialogTitle>
            <AlertDialogDescription>
              Salve a condução antes de navegar ou permaneça no painel para continuar a revisão.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" onClick={() => blocker.reset?.()}>
              Continuar no painel
            </Button>
            <Button
              disabled={draft.saving}
              onClick={() =>
                void draft.save().then((ok) => {
                  if (ok) blocker.proceed?.();
                })
              }
            >
              Salvar e continuar
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
    </MasterAppearance>
  );
}
function OppositionMotor() {
  const [prumo, setPrumo] = useState(8),
    [tento, setTento] = useState(6),
    [dt, setDt] = useState(10),
    [result, setResult] = useState<ReturnType<typeof readTest> | null>(null);
  return (
    <details className="tdv-disclosure">
      <summary>Resolver intervenção da oposição</summary>
      <div className="tdv-grid">
        <TdvSelect
          label="Dado de Prumo da oposição"
          value={String(prumo)}
          options={DICE.map(String)}
          onChange={(v) => setPrumo(Number(v))}
        />
        <TdvSelect
          label="Dado de Tento da oposição"
          value={String(tento)}
          options={DICE.map(String)}
          onChange={(v) => setTento(Number(v))}
        />
        <TdvNumber
          label="DT ou Defesa enfrentada pela oposição"
          value={dt}
          onChange={setDt}
          min={2}
        />
      </div>
      <p className="tdv-note">
        Escolha os Fios que a capacidade e o método realmente sustentam. d20 precisa de fonte
        extraordinária; Magnitude não altera dados.
      </p>
      <Button
        onClick={() =>
          setResult(
            readTest(
              1 + Math.floor(Math.random() * prumo),
              1 + Math.floor(Math.random() * tento),
              dt,
              0,
              { prumo, tento, revision: "VIII" },
            ),
          )
        }
      >
        Rolar intervenção
      </Button>
      {result && (
        <p role="status">
          Prumo {result.prumo} + Tento {result.tento} = Enlace {result.enlace} · {result.quality}
          {result.critical ? " · Dupla máxima crítica" : ""} · Desvio {result.desvio}.{" "}
          {result.criticalFailure ? "Matriz da oposição Abalada até o fim da cena." : ""}
        </p>
      )}
    </details>
  );
}
