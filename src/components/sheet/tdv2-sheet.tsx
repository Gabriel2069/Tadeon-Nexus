import { useGameFocus } from "@/components/app-layout";
import { TdvManualComposition } from "./tdv2-manual-composition";
import { acquireLavor } from "@/lib/tdv2";
import { lavorRecordId } from "@/lib/tdv-lavor-catalog";
import { TdvLavorTree } from "./tdv-lavor-tree";
import {
  TdvFoundationConversion,
  TdvFoundationDevelopment,
  TdvFrontRecovery,
  TdvConvictionUse,
  TdvBondProgress,
} from "./tdv2-foundation-controls";
import { TdvSurfaceContext } from "./tdv2-surface-context";
import { TdvDevelopmentPreview } from "./tdv2-development-preview";
import { TdvGamePanel } from "./tdv2-game-panel";
import { TdvProtection } from "./tdv2-protection";
import { TdvRecordCollection } from "./tdv2-retained-tools";
import { TdvAnchorSeal } from "./tdv2-visual-instruments";
import { FioIcon } from "./fio-icon";

import { TdvCreationLoom, TdvFamiliarities } from "./tdv2-creation-loom";
import { TdvPlayPresence } from "./tdv2-play-presence";
import { TdvCompetency, TdvDevelopment, MATRIX_CATEGORIES } from "./tdv2-competencies";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import AttributeRadar from "./attribute-radar";
import { useState, type ReactNode, type CSSProperties } from "react";
import {
  TdvAction,
  TdvDisclosure,
  TdvField,
  TdvSelect,
  TdvNumber,
  TdvCheck,
  TdvInscription,
  TdvChoices,
} from "./tdv2-fields";
import {
  TdvGuard,
  TdvLinkUse,
  TdvOutcome,
  TdvExpressionUse,
  TdvActiveExpressions,
} from "./tdv2-procedures";
import { TdvTestPanel, type TdvRollReading } from "./tdv2-test-panel";
export { TdvTestPanel } from "./tdv2-test-panel";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Section } from "./sheet-ui";
import {
  ALINHAVOS,
  CONVICTIONS,
  LIMITS,
  BOND_GRADES,
  CADERNO_BOND_LABELS,
  bondLabel,
  capabilityCost,
  capabilityCeiling,
  spendNexoStep,
  DICE,
  LINK_STATES,
  MATRICES,
  PILLARS,
  anchor,
  resettle,
  stabilize,
  grantMilestone,
  advanceCapability,
  reverseCapability,
  reverseProgression,
  allocateCreation,
  creationErrors,
  constitution,
  withResourceConditions,
  capabilityEffects,
  addCapabilityEffect,
  endCharacterScene,
  conditionImpact,
  capabilityConditions,
  invest,
  recover,
  uid,
  type Matrix,
  type TdvCharacter,
} from "@/lib/tdv2";
import { toast } from "sonner";

const correctionText = (payload: string) => {
  try {
    const record = JSON.parse(payload) as { target?: string; event?: string };
    return record.target || record.event || "Registro preservado";
  } catch {
    return "Registro preservado";
  }
};
export { TdvDisclosure, TdvField, TdvSelect, TdvNumber, TdvCheck } from "./tdv2-fields";
type FolioDestination = readonly [id: string, label: string, parentId?: string];
/** Local navigation: opens a folded Section and focuses its real heading. */
function FolioIndex({ label, destinations }: { label: string; destinations: readonly FolioDestination[] }) {
  return (
    <nav className="tdv-action-index" aria-label={`Ir para instrumento de ${label}`}>
      {destinations.map(([id, title, parentId]) => (
        <button key={id} type="button" onClick={(event) => {
          const panel = event.currentTarget.closest('[role="tabpanel"]');
          const parent = panel?.querySelector<HTMLElement>("#" + (parentId ?? id));
          const folded = parent?.closest('[data-collapsed="true"]');
          folded?.querySelector<HTMLButtonElement>('[data-sheet-fold-trigger]')?.click();
          requestAnimationFrame(() => {
            const target = panel?.querySelector<HTMLElement>("#" + id);
            if (!target) return;
            if (target instanceof HTMLDetailsElement) target.open = true;
            const heading = target.matches("h2,h3") ? target : target.querySelector<HTMLElement>("h2,h3,summary,button");
            (heading ?? target).focus({ preventScroll: true });
            (heading ?? target).scrollIntoView({ block: "center" });
          });
        }}>{title}</button>
      ))}
    </nav>
  );
}

export function Tdv2Sheet({
  name = "Personagem",
  presentation = "edit",
  character: incoming,
  onChange: onPersist,
  canEdit,
  isMaster,
  personaExtra,
  belongings,
  inventoryOrganizer,
  narrative,
  preferenceKey,
}: {
  name?: string;
  presentation?: "edit" | "game";
  character: TdvCharacter;
  onChange: (value: TdvCharacter) => void;
  canEdit: boolean;
  isMaster: boolean;
  personaExtra?: ReactNode;
  belongings?: ReactNode;
  inventoryOrganizer?: ReactNode;
  narrative?: ReactNode;
  preferenceKey?: string;
}) {
  const [initialDraft, setInitialDraft] = useState<TdvCharacter | null>(null);
  const source = withResourceConditions(initialDraft ?? incoming);
  const c =
    source.ready || source.creation
      ? source
      : { ...source, creation: { groupReason: "", familiarities: [], reviewed: false } };
  const onChange = (value: TdvCharacter) => {
    const next = withResourceConditions(value);
    if (initialDraft) setInitialDraft(next);
    else onPersist(next);
  };
  const [tab, setTab] = useState(c.ready && c.foundation?.revision !== "TDV-2026-11-23" ? "constituicao" : "pessoa"),
    [reason, setReason] = useState(""),
    [kind, setKind] = useState("Matriz"),
    [target, setTarget] = useState<string>(MATRICES[0]),
    [cost, setCost] = useState(4),
    [transcendent, setTranscendent] = useState(false);
  const [markEditing, setMarkEditing] = useState(false);
  const [milestoneCelebration, setMilestoneCelebration] = useState<{ number: number; gained: number } | null>(null);
  const [developmentOpen, setDevelopmentOpen] = useState(false),
    [expressionUse, setExpressionUse] = useState<string | null>(null),
    [skillSearch, setSkillSearch] = useState(""),
    [showAllGameSkills, setShowAllGameSkills] = useState(false);
  const [gameProfile, setGameProfile] = useState<"digital" | "hibrido" | "fisico">(() => {
    if (!preferenceKey || typeof sessionStorage === "undefined") return "digital";
    try {
      const value = sessionStorage.getItem(`tdv-play-profile:${preferenceKey}`);
      return value === "hibrido" || value === "fisico" ? value : "digital";
    } catch {
      return "digital";
    }
  });
  const [gameToolsOpen, setGameToolsOpen] = useState(false);
  const [gameDestination, setGameDestination] = useState<string | undefined>();
  const [gameTab, setGameTab] = useState(
    gameProfile === "hibrido"
      ? "expressao"
      : gameProfile === "fisico"
        ? "constituicao"
        : "constituicao",
  );
  const selectProfile = (value: "digital" | "hibrido" | "fisico") => {
    setGameProfile(value);
    if (preferenceKey)
      try {
        sessionStorage.setItem(`tdv-play-profile:${preferenceKey}`, value);
      } catch {
        /* optional preference */
      }
    setGameTab(
      value === "hibrido" ? "expressao" : value === "fisico" ? "constituicao" : "constituicao",
    );
  };
  const develop = (name: string, matrix: boolean) => {
    setKind(matrix ? "Matriz" : "Alinhavo");
    setTarget(name);
    setReason("");
    setTranscendent(false);
    setDevelopmentOpen(true);
  };
  const impacts = (name: string) =>
    capabilityConditions(c, name).map((item) => ({
      name: item.name || "Condição ativa",
      kind: conditionImpact(item.effect)!.kind,
    }));
  const [latestRoll, setLatestRoll] = useState<TdvRollReading | null>(null);
  const [rollChoice, setRollChoice] = useState<{ matrix?: Matrix; alinhavo?: string } | null>(null);
  const [newLinkId, setNewLinkId] = useState<string | null>(null);
  const [recovery, setRecovery] = useState("Pausa breve"),
    [care, setCare] = useState(false),
    [rebuilt, setRebuilt] = useState(false),
    [window, setWindow] = useState("");
  const [openLinks, setOpenLinks] = useState<Record<string, boolean>>({});
  const [anchorMode, setAnchorMode] = useState<"Sustentar" | "Redirecionar">("Sustentar");
  const [consequence, setConsequence] = useState(""),
    [outcome, setOutcome] = useState(""),
    [careAction, setCareAction] = useState("");
  const stats = constitution(c),
    disabled = !canEdit || Boolean(initialDraft);
  const consolidated = c.foundation?.revision === "TDV-2026-11-23";
  const investmentGrade =
    kind === "Matriz"
      ? stats.matrices[target as Matrix]
      : kind === "Alinhavo"
        ? stats.alinhavos[target]
        : undefined;
  const investmentCost =
    kind === "Matriz" || kind === "Alinhavo"
      ? capabilityCost(c, investmentGrade ?? 0, kind === "Matriz")
      : cost;
  const investmentAtLimit =
    investmentGrade !== undefined && investmentGrade >= capabilityCeiling(c, kind === "Matriz");
  const upd = <K extends keyof TdvCharacter>(key: K, value: TdvCharacter[K]) =>
    onChange({ ...c, [key]: value });
  const run = (action: () => TdvCharacter) => {
    try {
      onChange(action());
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const FaceField = TdvInscription;
  const initialUnlocked = !c.ready || (isMaster && Boolean(initialDraft));
  const mayGrantMilestone = isMaster || Boolean(c.progression?.allowMilestones);
  const allocationPossible = (name: string, grade: number, matrix: boolean) => {
    try {
      allocateCreation(c, name, grade, matrix);
      return true;
    } catch {
      return false;
    }
  };
  const matrixAllocation = `${(c.foundation ? 4 : 6) - Object.values(c.matrices).reduce((sum, value) => sum + value - 1, 0)} Passadas restantes · ${c.foundation ? "uma redução opcional a d4" : "duas d10 e duas d8"}`;
  const skillAllocation = c.foundation
    ? `${6 + 2 * c.matrices.Nexo - Object.values(c.alinhavos).reduce((a, b) => a + b, 0)} Passadas restantes · teto d8`
    : `${2 - Object.values(c.alinhavos).filter((n) => n === 2).length} escolhas d8 · ${4 - Object.values(c.alinhavos).filter((n) => n === 1).length} escolhas d6`;
  const conditionSeverity = c.conditions.some((item) => item.intensity === "Crítica")
    ? "Crítica"
    : c.conditions.some((item) => item.intensity === "Grave")
      ? "Grave"
      : c.conditions.length
        ? "Leve"
        : "Nenhuma";
  const face = <K extends keyof TdvCharacter["face"]>(key: K, value: TdvCharacter["face"][K]) =>
    upd("face", { ...c.face, [key]: value });
  const activeTab = presentation === "game" ? gameTab : tab;
  const station = presentation === "game" && !initialDraft;
  useGameFocus(station && c.ready);
  const openGameTool = (value: string, destination?: string) => {
    setGameTab(value === "equipamento" ? "expressao" : value);
    setGameDestination(destination);
    setGameToolsOpen(true);
  };
  const presence = (
    <TdvPlayPresence
            name={name}
            character={c}
            onChange={onChange}
            canEdit={canEdit && !initialDraft}
            canAdjudicate={isMaster}
            physical={presentation === "game" && gameProfile === "fisico"}
            onInspectAnchor={station ? undefined : () => {
              if (presentation === "game") {
                openGameTool("pessoa", "tdv-ancora");
              } else setTab("pessoa");
            }}
            onInspectState={() => {
              if (presentation === "game") {
                openGameTool("constituicao", "tdv-protecao");
              } else setTab("constituicao");
            }}
          />
  );
  const frictionInstrument = (
    <div className="tdv-friction-instrument">
                  <div className="tdv-atrito"><button type="button" aria-label="Gastar um ponto de Atrito" disabled={disabled || !c.face.friction} onClick={()=>face("friction",(c.face.friction ?? 0)-1)}>−</button>
                    <div className="tdv-atrito-thread">
                      <output className="tdv-atrito-reading" aria-live="polite"><strong>{c.face.friction ?? 0}</strong> / 3 pontos</output>
                      <div className="tdv-friction-weave" aria-hidden="true">{[1,2,3].map(n=><i key={n} data-filled={n <= (c.face.friction ?? 0)}><span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/ruptura.svg)"}} /><b>{n}</b></i>)}</div>
                      <input aria-label="Pontos de Atrito" type="range" min={0} max={3} step={1} value={c.face.friction ?? 0} disabled={disabled || !isMaster} onChange={event=>face("friction",Number(event.target.value))}/>
                    </div>
                    <button type="button" aria-label="Ganhar um ponto de Atrito" disabled={disabled || (c.face.incidences?.length ?? 0) !== 4 || c.face.friction===3 || c.scene.frictionEarned} onClick={()=>onChange({...c, face:{...c.face, friction:(c.face.friction ?? 0)+1}, scene:{...c.scene, frictionEarned:true}})}>+</button></div>
                  <div><h4>Incidências de Atrito</h4>
                    <ul className="tdv-incidence-slots" aria-label="Quatro Incidências do Limite">
                      {Array.from({length:4}, (_, i) => <li key={i} data-chosen={Boolean(c.face.incidences?.[i])}>
                        {c.face.incidences?.[i] ?? <span aria-label="Incidência disponível">◇</span>}
                      </li>)}
                    </ul>
                    <TdvAction title="Escolher Incidências" disabled={disabled}>
                      <div className="tdv-grid">{ALINHAVOS.map(name => {
                        const chosen = c.face.incidences ?? [];
                        return <TdvCheck key={name} label={name} value={chosen.includes(name)}
                          disabled={disabled || (!chosen.includes(name) && chosen.length >= 4)}
                          onChange={checked => face("incidences", checked ? [...chosen,name] : chosen.filter(x=>x!==name))}/>;
                      })}</div>
                    </TdvAction>
                  </div>
                </div>
  );
  const sceneActions = (
    <>
      <TdvAction title="Consequência" className="tdv-consequence-dialog">
            {!c.scene.tests?.length && <p className="tdv-empty-reading">Nenhum teste registrado nesta cena. Abra os dados opcionais para registrar uma resolução.</p>}
            <TdvOutcome character={c} onChange={onChange} canEdit={canEdit} />
            <Button variant="ghost" onClick={() => setRollChoice({ matrix: "Nexo" })}>
              Abrir dados opcionais
            </Button>
          </TdvAction>
          <TdvAction title="Recuperação e efeitos" className="tdv-recovery-dialog">
            <Section variant="folio" id="tdv-cena" title="Continuidade da cena">
              <p>
                Matrizes Abaladas: {c.scene.shaken.join(", ") || "nenhuma"}. Forçar a 0 PE:{" "}
                {c.scene.forcedAtZero ? "já utilizado" : "disponível, mediante contrapartida"}.
              </p>
              <Button
                disabled={disabled}
                variant="outline"
                onClick={() => onChange(endCharacterScene(c))}
              >
                Encerrar cena e liberar efeitos de cena
              </Button>
              <p className="tdv-note">
                Encerrar cena não recupera recursos nem remove Condições ou Marcas.{!consolidated && " Também não Reassenta a Âncora."}
              </p>
            </Section>
            <Section variant="folio" id="tdv-recuperacao" title="Recuperação">
              {c.foundation ? (
                <TdvFrontRecovery character={c} onChange={onChange} canEdit={!disabled} />
              ) : (
                <>
                  <TdvSelect
                    label="Profundidade da recuperação"
                    value={recovery}
                    options={["Pausa breve", "Repouso profundo", "Recuperação plena"]}
                    onChange={setRecovery}
                    disabled={disabled}
                  />
                  <TdvField
                    label="Nova janela real de recuperação"
                    value={window}
                    onChange={setWindow}
                    disabled={disabled}
                  />
                  <TdvCheck
                    label="Houve cuidado corporal adequado"
                    value={care}
                    onChange={setCare}
                    disabled={disabled}
                  />
                  <TdvCheck
                    label="Houve reconstrução real da continuidade para PI pleno"
                    value={rebuilt}
                    onChange={setRebuilt}
                    disabled={disabled}
                  />
                  <Button
                    disabled={disabled || !c.ready}
                    onClick={() =>
                      run(() =>
                        recover(
                          c,
                          recovery as "Pausa breve" | "Repouso profundo" | "Recuperação plena",
                          care,
                          rebuilt,
                          window,
                        ),
                      )
                    }
                  >
                    Aplicar recuperação
                  </Button>
                  <p className="tdv-note">
                    Repetir o mesmo intervalo não multiplica recuperação. Pausa: PE +2, PI +1, PV +2
                    só com cuidado. Repouso: PE máximo, PI +3, PV +5 com cuidado ou +2 sem.
                  </p>
                </>
              )}
            </Section>
          </TdvAction>
    </>
  );
  const sheetContents = (
    <Tabs
      className="tdv-sheet-tabs"
      value={activeTab}
      onValueChange={presentation === "game" ? setGameTab : setTab}
    >
      <TabsList
        className="tdv-tabs tdv-tabs--sheet"
        data-caderno={consolidated || undefined}
        aria-label={presentation === "game" ? "Instrumentos de jogo" : "Fólios da Ficha Integral"}
      >
        {(
          [
            ["pessoa", "Feição", "Feição", "fio"],
            ["constituicao", "Ação", "Ação", "ruptura"],
            ["expressao", "Expressão", "Expressão", "malha"],
            ["percurso", "Transformação", "Transformação", "dobra"],
          ] as const
        ).map(([value, label, compact, sign]) => (
          <TabsTrigger
            key={value}
            value={value}
            aria-label={label}
            title={label}
            disabled={Boolean(initialDraft) && !["pessoa", "constituicao"].includes(value)}
          >
            <i aria-hidden="true" className="tdv-official-sign tdv-tab-sign" style={{maskImage:`url(/icons/fio-mestre/${sign}.svg)`}} />
            <span>{compact}</span>
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="pessoa" data-sheet-content>
        <FolioIndex label="Feição" destinations={[
          ["tdv-feicao", consolidated ? "Identidade" : "Pessoa"],
          ["tdv-ancora", "Âncora"], ["tdv-marca", "Marca"],
          ...(consolidated ? [["tdv-atrito", "Atrito"]] as const : []),
          ["tdv-vinculos", "Vínculos"], ["tdv-historia", "História"],
        ]} />
        <div className="tdv-persona-layout" data-caderno={consolidated || undefined}>
          <div className="tdv-persona-column tdv-persona-column--identity">
            <Section variant="folio" id="tdv-feicao" title={consolidated ? "Identidade" : "Pessoa"}>
              <div className="tdv-feicao-spread">
                {([
                  ["Identidade", [["origin", "Origem"], ["occupation", "Ofício"]]],
                  ["Princípios", [["conviction", "Convicção"], ["limit", "Limite"]]],
                ] as const).map(([grupo, campos]) => (
                  <section key={grupo} aria-label={grupo}>
                    {(!consolidated || grupo !== "Identidade") && <h3>{grupo}</h3>}
                    <div className="tdv-grid tdv-grid--identity">
                      {campos.map(([key,label]) => <div key={key}>
                        {c.foundation && (key === "conviction" || key === "limit") && (() => {
                          const isConviction = key === "conviction";
                          const category = isConviction ? c.face.convictionCategory : c.face.limitCategory;
                          const categoryLabel = isConviction ? "Categoria de Convicção" : "Categoria de Limite";
                          return disabled || (c.ready && !isMaster)
                            ? <small className="tdv-principle-category" aria-label={categoryLabel}>{category}</small>
                            : <TdvAction title={categoryLabel}>
                                <TdvChoices label={categoryLabel} value={category ?? ""}
                                  options={isConviction ? CONVICTIONS : LIMITS}
                                  onChange={value => isConviction
                                    ? face("convictionCategory", value as typeof c.face.convictionCategory)
                                    : face("limitCategory", value as typeof c.face.limitCategory)}
                                />
                              </TdvAction>;
                        })()}
                        <FaceField label={label} sign={key === "origin" ? "fio" : key === "occupation" ? "dobra" : key === "conviction" ? "malha" : "ruptura"} short={key === "origin" || key === "occupation"} value={c.face[key]}
                          onChange={v => face(key,v)} disabled={disabled} />
                      </div>)}
                    </div>
                  </section>
                ))}
              </div>
              {c.foundation && !consolidated && (
                <TdvInscription
                  label="Consequência do Limite"
                  value={c.face.limitConsequence ?? ""}
                  onChange={(limitConsequence) => upd("face", { ...c.face, limitConsequence })}
                  disabled={disabled}
                />
              )}
              <TdvConvictionUse character={c} onChange={onChange} canEdit={!disabled} />
            </Section>
          <Section variant="folio" id="tdv-ancora" title="Âncora">
            {consolidated ? <>
              <div className="tdv-anchor-reading">
                <div className="tdv-anchor-identity" aria-hidden="true"><span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/ancora.svg)"}} /></div>
              <div className="tdv-grid">
                {([["element", "Elemento"], ["detail", "Significado"], ["scope", "Alcance"]] as const).map(([key, label]) => (
                  <FaceField key={key} label={label} value={c.face.anchor[key] ?? ""}
                    onChange={value => upd("face", { ...c.face, anchor: { ...c.face.anchor, [key]: value } })}
                    disabled={disabled} />
                ))}
              </div>
              </div>
              <TdvDisclosure initiallyOpen={false}><summary>Aplicar a Âncora</summary>
                <p>Uma vez por rodada, reduza à metade o dano elegível à Inteireza, arredondando para cima. Role d4. Com 1, aplique o dano reduzido a PI. Com 2, aplique a PE ou escolha PI. Com 3, aplique a PV. Com 4, anule o dano. O excedente de PE ou PV retorna a PI. Gastos voluntários de PI ficam fora desse procedimento.</p>
              </TdvDisclosure>
            </> : <>
            <div className="tdv-anchor-state" data-shaken={c.face.anchor.shaken}>
              <span aria-hidden="true" className="tdv-anchor-knot" />
              <div>
                <small>Continuidade</small>
                <strong>{c.face.anchor.shaken ? "Abalada" : "Assentada"}</strong>
              </div>
              <span>{c.face.anchor.pillar}</span>
            </div>
            <div className="tdv-anchor">
              <div className="tdv-anchor-foundation" data-locked={!initialUnlocked}>
                <div className={initialUnlocked ? "tdv-anchor-rose" : "tdv-anchor-portrait"}>
                  <TdvAnchorSeal shaken={c.face.anchor.shaken} pillar={c.face.anchor.pillar} />
                  {initialUnlocked && (
                    <TdvChoices
                      label="Pilar escolhido como Âncora"
                      value={c.face.anchor.pillar}
                      options={PILLARS}
                      onChange={(v) =>
                        upd("face", {
                          ...c.face,
                          anchor: {
                            ...c.face.anchor,
                            pillar: v as TdvCharacter["face"]["anchor"]["pillar"],
                          },
                        })
                      }
                      disabled={!canEdit}
                    />
                  )}
                </div>
                <FaceField
                  label="A que parte de mim consigo retornar?"
                  value={c.face.anchor.detail}
                  onChange={(v) =>
                    upd("face", { ...c.face, anchor: { ...c.face.anchor, detail: v } })
                  }
                  disabled={disabled}
                />
              </div>
              <TdvAction title={c.face.anchor.shaken ? "Reassentar" : "Ancorar"}>
                <div className="tdv-anchor-operation__body">
                  <p className="tdv-note">
                    Ancorar sustenta ou redireciona uma consequência plausível; não a apaga. Depois,
                    a Âncora fica Abalada até uma ação significativa de Reassentar.
                  </p>
                  {!c.face.anchor.shaken && (
                    <>
                      <TdvSelect
                        label="Forma de Ancorar"
                        value={anchorMode}
                        options={["Sustentar", "Redirecionar"]}
                        onChange={(v) => setAnchorMode(v as typeof anchorMode)}
                        disabled={disabled}
                      />
                      <TdvField
                        label="Consequência concreta"
                        value={consequence}
                        onChange={setConsequence}
                        disabled={disabled}
                      />
                    </>
                  )}
                  <TdvField
                    label={
                      c.face.anchor.shaken
                        ? "Ação significativa de Reassentar"
                        : "Como a consequência permanece na ficção"
                    }
                    value={outcome}
                    onChange={setOutcome}
                    disabled={disabled}
                  />
                  <Button
                    variant="outline"
                    disabled={disabled || !c.ready}
                    onClick={() =>
                      run(() =>
                        c.face.anchor.shaken
                          ? resettle(c, outcome)
                          : anchor(c, anchorMode, consequence, outcome),
                      )
                    }
                  >
                    {c.face.anchor.shaken ? "Registrar Reassentamento" : "Ancorar e abalar Âncora"}
                  </Button>
                </div>
              </TdvAction>
            </div></>}
          </Section>
            <Section variant="folio" id="tdv-marca" title="Marca">
                {consolidated || markEditing || Object.values(c.face.mark).some((value) => value?.trim()) ? (
                  <div className="tdv-mark-triptych">
                    {(
                      [
                        ["trigger", "Gatilho"],
                        ["manifestation", "Manifestação"],
                        ...(consolidated ? ([["avesso", "Avesso"]] as const) : ([["residue", "Resíduo"]] as const)),
                        ...(c.foundation && !consolidated
                          ? ([
                              ["effect", "Efeito"],
                              ["counterpart", "Contrapartida"],
                              ["ending", "Encerramento"],
                            ] as const)
                          : []),
                      ] as const
                    ).map(([key, label]) => (
                      <TdvInscription
                        key={key}
                        label={label}
                        value={c.face.mark[key] ?? ""}
                        disabled={disabled}
                        onChange={(value) =>
                          upd("face", { ...c.face, mark: { ...c.face.mark, [key]: value } })
                        }
                      />
                    ))}
                  </div>
                ) : (
                  <p>Não manifestada</p>
                )}
                {consolidated && <p className="tdv-note">Ativação uma vez por cena. Custo em PI por rodada de manifestação: d4, d6, d8, d10, d12 e d20.</p>}
                {consolidated && (["residue","effect","counterpart","ending"] as const).some(k=>c.face.mark[k]) &&
                  <details><summary>Anotações anteriores da Marca</summary>{(["residue","effect","counterpart","ending"] as const).map((k,i)=>c.face.mark[k] && <p key={k}><strong>{["Resíduo","Efeito","Contrapartida","Encerramento"][i]}</strong> · {c.face.mark[k]}</p>)}</details>}
                {!consolidated && canEdit && !Object.values(c.face.mark).some((value) => value?.trim()) && (
                  <Button
                    variant="ghost"
                    disabled={disabled}
                    onClick={() => setMarkEditing((value) => !value)}
                  >
                    {markEditing ? "Fechar edição" : "Definir Marca"}
                  </Button>
                )}
            </Section>
          </div>
          <div className="tdv-persona-column tdv-persona-column--relations">
              {consolidated && <Section variant="folio" id="tdv-atrito" title="Atrito">

                {frictionInstrument}
                <small>{c.scene.frictionEarned ? "Ganho desta cena já registrado. " : ""}Registre manualmente até 1 ponto por cena por falha com risco real em uma Incidência. Antes de um Enlace, cada ponto gasto acrescenta +1. {(c.face.incidences?.length ?? 0) !== 4 ? "Complete as quatro Incidências." : ""}</small>
              </Section>}
          {consolidated ? null : personaExtra}
        <Section variant="folio" id="tdv-vinculos" title="Vínculos">
          <div className="tdv-folios tdv-link-list" data-weave={consolidated || undefined}>
            {c.face.links.map((link, index) => (
              <TdvDisclosure
                key={link.id}
                initiallyOpen={newLinkId === link.id}
                open={openLinks[link.id] ?? newLinkId === link.id}
                onOpenChange={(open) =>
                  setOpenLinks((previous) =>
                    previous[link.id] === open ? previous : { ...previous, [link.id]: open },
                  )
                }
                className="tdv-folio tdv-link-folio"
              >
                <summary className="tdv-link-summary">
                  <span className="tdv-link-emblem" aria-hidden="true">
                    {consolidated ? <svg viewBox="0 0 48 48" className="tdv-bond-cord">
                      <circle cx="5" cy="24" r="3"/><circle cx="43" cy="24" r="3"/>
                      {(link.grade ?? BOND_GRADES.findIndex(s => s === link.state)) < 1 ?
                        <path d="M8 24h12m8 0h12" strokeDasharray="3 3"/> :
                        Array.from({length:link.grade ?? BOND_GRADES.findIndex(s => s === link.state)}, (_,i) =>
                          <path key={i} d={["M8 24 Q16 10 24 24 T40 24","M8 24 Q16 38 24 24 T40 24","M8 24 Q20 20 24 24 T40 24"][i]}/>)}
                    </svg> : <svg viewBox="0 0 48 48">
                      <circle cx="11" cy="24" r="5" />
                      <circle cx="37" cy="24" r="5" />
                      <path
                        d={
                          link.state === "Rompido"
                            ? "M16 24h5m6 0h5"
                            : "M16 24c7-15 9 15 16 0M16 24c7 15 9-15 16 0"
                        }
                      />
                    </svg>}
                  </span>
                  <strong>{link.node.trim() || `Vínculo ${index + 1}`}</strong>
                  <small>{link.nature.trim() || "Definir relação"}</small>
                  <span className="tdv-link-state" data-link-state={link.state}>
                    {bondLabel(c, link)}
                  </span>
                  {!consolidated && (link.offer || link.demand) && (
                    <span className="tdv-link-exchange">
                      {link.offer && (
                        <span>
                          <b>Oferece</b>
                          <span>{link.offer}</span>
                        </span>
                      )}
                      {link.demand && (
                        <span>
                          <b>Cobra</b>
                          <span>{link.demand}</span>
                        </span>
                      )}
                    </span>
                  )}
                </summary>
                <div className="tdv-link-editor">
                  <div className="tdv-grid tdv-grid--identity">
                    {(
                      [
                        ["node", "Nó"],
                        ["nature", "Natureza"],
                        ["offer", "Oferta"],
                        ["demand", "Cobrança"],
                        ["tension", "Condição de tensão"],
                      ] as const
                    ).filter(([key]) => !consolidated || key === "node" || key === "nature").map(([key, label]) => (
                      <TdvInscription
                        key={key}
                        label={`${label} do vínculo ${index + 1}`}
                        value={link[key]}
                        onChange={(v) =>
                          upd("face", {
                            ...c.face,
                            links: c.face.links.map((l) =>
                              l.id === link.id ? { ...l, [key]: v } : l,
                            ),
                          })
                        }
                        disabled={disabled}
                        short={key === "node" || key === "nature"}
                      />
                    ))}
                    {consolidated ? (
                      <div className="tdv-bond-knots" role="group" aria-label={`Grau do vínculo ${index + 1}`}>
                        {CADERNO_BOND_LABELS.map((label, grade) => (
                          <button type="button" key={grade} aria-label={label} aria-pressed={bondLabel(c, link) === label}
                            disabled={disabled || (c.ready && !isMaster)}
                            onClick={() => upd("face", { ...c.face, links: c.face.links.map(l => l.id === link.id
                              ? { ...l, grade, state: BOND_GRADES[grade] } : l) })}>
                            <b>{grade ? "d" + (2 * grade + 2) : "∅"}</b><span>{label.split(" · ")[1]}</span>
                          </button>
                        ))}
                      </div>
                    ) : <TdvSelect label={`Estado do vínculo ${index + 1}`} value={bondLabel(c, link)}
                      options={c.foundation ? BOND_GRADES : LINK_STATES}
                      onChange={v => upd("face", { ...c.face, links: c.face.links.map(l => l.id === link.id
                        ? { ...l, state: v as typeof link.state, ...(c.foundation ? { grade: BOND_GRADES.findIndex(s => s === v) } : {}) } : l) })}
                      disabled={disabled || Boolean(c.foundation && c.ready && !isMaster)} />}
                  </div>
                  <TdvBondProgress
                    character={c}
                    onChange={onChange}
                    canEdit={canEdit}
                    linkId={link.id}
                  />
                  <TdvLinkUse
                    character={c}
                    linkId={link.id}
                    onChange={onChange}
                    canEdit={canEdit}
                  />
                  <Button
                    variant="ghost"
                    disabled={disabled}
                    onClick={() =>
                      upd("face", {
                        ...c.face,
                        links: c.face.links.filter((l) => l.id !== link.id),
                      })
                    }
                  >
                    Remover vínculo {index + 1}
                  </Button>
                </div>
              </TdvDisclosure>
            ))}
          </div>
          {!c.face.links.length && <p className="tdv-empty-reading">Nenhum vínculo registrado.</p>}
          <Button
            variant="outline"
            className="tdv-new-bond"
            disabled={disabled || c.face.links.length >= 50}
            onClick={() => {
              const id = uid();
              setNewLinkId(id);
              upd("face", {
                ...c.face,
                links: [
                  ...c.face.links,
                  {
                    id,
                    node: "",
                    nature: "",
                    state: consolidated ? "Frágil" : "Presente",
                    ...(consolidated ? { grade: 1 } : {}),
                    offer: "",
                    demand: "",
                    tension: "",
                  },
                ],
              });
            }}
          >
            Novo vínculo
          </Button>
        </Section>
          </div>
        </div>
        <Section variant="folio" id="tdv-historia" title="História e memória">
          <div className="tdv-narrative-ledger">
            {narrative && <div className="tdv-narrative-page">{narrative}</div>}
          {!narrative && (
            <TdvField
              label="História da personagem"
              value={c.history}
              onChange={(v) => upd("history", v)}
              disabled={disabled}
            />
          )}
          <TdvDisclosure initiallyOpen={Boolean(c.notes.trim())}>
            <summary><span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/dobra.svg)"}} aria-hidden="true" />Anotações e Restos</summary>
            <TdvField
              label="Anotações e Restos"
              value={c.notes}
              onChange={(v) => upd("notes", v)}
              disabled={disabled}
            />
          </TdvDisclosure>
          </div>
        </Section>
      </TabsContent>
      <TabsContent value="constituicao" data-sheet-content>
        <FolioIndex label="Ação" destinations={[
          ["tdv-constituicao", "Matrizes"], ["tdv-alinhavos-title", "Alinhavos", "tdv-constituicao"],
          ["tdv-protecao", "Proteção"], ["tdv-motor", "Consequência"],
        ]} />
        <Section variant="folio" id="tdv-constituicao" title="Matrizes e Alinhavos">
          {initialUnlocked && (
            <p className="tdv-allocation-status" role="status">
              Matrizes · {matrixAllocation}
              <br />
              Alinhavos · {skillAllocation}
            </p>
          )}
          <div className="tdv-constitution-instruments">
            <div className="tdv-radar-view">
              <div className="tadeon-attribute-radar">
                <AttributeRadar
                  title="Distribuição das Matrizes"
                  valueText={(value) =>
                    `${MATRIX_CATEGORIES[value].split(" · ")[0]} · d${DICE[value]}`
                  }
                  color="#a397bf"
                  tickColor="#e9e3d5"
                  data={MATRICES.map((attr, index) => ({
                    attr,
                    value: stats.matrices[attr],
                    color: ["#d28f84", "#89bec5", "#b29ed3", "#b1be8d"][index],
                  }))}
                />
              </div>
            </div>
            <div className="tdv-matrices">
              {MATRICES.map((matrix) => (
                <TdvCompetency
                  key={matrix}
                  name={matrix}
                  grade={stats.matrices[matrix]}
                  matrix
                  temporaryEffects={capabilityEffects(c, matrix)}
                  onAddEffect={(kind, value, note) =>
                    run(() => addCapabilityEffect(c, matrix, kind, value, note))
                  }
                  onRemoveEffect={(id) =>
                    upd(
                      "temporaryEffects",
                      (c.temporaryEffects ?? []).filter((e) => e.id !== id),
                    )
                  }
                  onAdvance={() =>
                    run(() =>
                      initialDraft
                        ? allocateCreation(c, matrix, c.matrices[matrix] + 1, true)
                        : advanceCapability(c, matrix, true),
                    )
                  }
                  onReverse={() =>
                    run(() =>
                      initialDraft
                        ? allocateCreation(c, matrix, c.matrices[matrix] - 1, true)
                        : reverseCapability(c, matrix, true),
                    )
                  }
                  canReverse={
                    (isMaster || !c.ready) &&
                    (c.ready && !initialDraft
                      ? c.investments.some((i) => i.target === matrix && i.kind === "Matriz")
                      : c.matrices[matrix] > (c.foundation ? 0 : 1))
                  }
                  advanceCost={capabilityCost(c, stats.matrices[matrix], true)}
                  ceiling={capabilityCeiling(c, true)}
                  availablePU={stats.pu}
                  shaken={c.scene.shaken.includes(matrix)}
                  creation={initialUnlocked}
                  disabled={!canEdit}
                  onRoll={() => setRollChoice({ matrix })}
                  onDevelop={() => develop(matrix, true)}
                  effects={impacts(matrix)}
                  allocationHint={matrixAllocation}
                  choiceAllowed={(grade) => allocationPossible(matrix, grade, true)}
                  onChange={(grade) => run(() => allocateCreation(c, matrix, grade, true))}
                />
              ))}
            </div>
          </div>
          <div className="tdv-alinhavos-heading">
            <h3 id="tdv-alinhavos-title" tabIndex={-1}>Alinhavos</h3>
            <div className="tdv-capability-filters">
              {presentation === "game" && c.ready && (
                <button
                  type="button"
                  aria-pressed={showAllGameSkills}
                  onClick={() => setShowAllGameSkills((value) => !value)}
                >
                  {showAllGameSkills ? "Só praticados" : "Todos os 21"}
                </button>
              )}
              <label>
                <span className="sr-only">Buscar Alinhavo</span>
                <input
                  data-view-control=""
                  type="search"
                  aria-label="Buscar Alinhavo"
                  placeholder="Encontrar gesto…"
                  value={skillSearch}
                  onChange={(event) => setSkillSearch(event.target.value)}
                />
              </label>
            </div>
          </div>
          <div className="tdv-alinhavos">
            {ALINHAVOS.filter(
              (name) =>
                (presentation !== "game" ||
                  !c.ready ||
                  showAllGameSkills ||
                  skillSearch ||
                  (stats.alinhavos[name] ?? 0) > 0) &&
                name
                  .normalize("NFD")
                  .replace(/[\u0300-\u036f]/g, "")
                  .toLowerCase()
                  .includes(
                    skillSearch
                      .normalize("NFD")
                      .replace(/[\u0300-\u036f]/g, "")
                      .toLowerCase(),
                  ),
            ).map((name) => (
              <TdvCompetency
                key={name}
                name={name}
                grade={stats.alinhavos[name] ?? 0}
                familiar={!consolidated && c.creation?.familiarities.includes(name)}
                incidence={consolidated && Boolean(c.face.incidences?.includes(name))}
                temporaryEffects={capabilityEffects(c, name)}
                onAddEffect={(kind, value, note) =>
                  run(() => addCapabilityEffect(c, name, kind, value, note))
                }
                onRemoveEffect={(id) =>
                  upd(
                    "temporaryEffects",
                    (c.temporaryEffects ?? []).filter((e) => e.id !== id),
                  )
                }
                onAdvance={() =>
                  run(() =>
                    initialDraft
                      ? allocateCreation(c, name, (c.alinhavos[name] ?? 0) + 1, false)
                      : advanceCapability(c, name, false),
                  )
                }
                onReverse={() =>
                  run(() =>
                    initialDraft
                      ? allocateCreation(c, name, (c.alinhavos[name] ?? 0) - 1, false)
                      : reverseCapability(c, name, false),
                  )
                }
                canReverse={
                  (isMaster || !c.ready) &&
                  (c.ready && !initialDraft
                    ? c.investments.some(
                        (i) => i.target === name && (i.kind === "Alinhavo" || i.kind === "Nexo"),
                      )
                    : (c.alinhavos[name] ?? 0) > 0)
                }
                advanceCost={capabilityCost(c, stats.alinhavos[name] ?? 0, false)}
                ceiling={capabilityCeiling(c, false)}
                nexoSteps={stats.nexoSteps}
                onNexo={() => run(() => spendNexoStep(c, name))}
                availablePU={stats.pu}
                creation={initialUnlocked}
                disabled={!canEdit}
                allocationHint={skillAllocation}
                choiceAllowed={(grade) => allocationPossible(name, grade, false)}
                onChange={(grade) => run(() => allocateCreation(c, name, grade, false))}
                onRoll={() => setRollChoice({ alinhavo: name })}
                onDevelop={() => develop(name, false)}
                effects={impacts(name)}
              />
            ))}
          </div>
          {skillSearch && (
            <Button variant="ghost" onClick={() => setSkillSearch("")}>
              Limpar busca
            </Button>
          )}
          {!consolidated && <TdvFamiliarities
            character={c}
            onChange={onChange}
            canEdit={canEdit && initialUnlocked}
          />}
        </Section>
        <Section variant="folio" id="tdv-protecao" title="Proteção">
          <TdvProtection character={c} />
          <TdvGuard character={c} onChange={onChange} canEdit={canEdit} />
          {c.guard.totalCover && (
            <p className="tdv-protection-note">Cobertura total · {c.guard.totalCover}</p>
          )}
          {c.resources.pi === 0 && (
            <p role="alert">
              Colapso: registre Condição Crítica e transformação duradoura na Feição. Nenhum
              diagnóstico ou perda arbitrária de autonomia é presumido.
            </p>
          )}
          {c.resources.pe === 0 && (
            <p className="tdv-note">
              A 0 PE, ações ordinárias continuam possíveis; custos em PE precisam ser pagos. Forçar
              a 0 PE é uma exceção por cena.
            </p>
          )}
          {(c.resources.pv === 0 || c.critical !== "Ativa") && (
            <div>
              <p role="alert">
                {c.critical}: 0 PV incapacita; uma nova consequência física relevante pode levar a À
                Beira.
              </p>
              <TdvChoices
                label="Estado crítico físico"
                value={c.critical}
                options={
                  c.resources.pv > 0
                    ? [c.critical, "À Beira", "Morta"]
                    : ["Incapacitada", "À Beira", "Morta"]
                }
                onChange={(v) => upd("critical", v as TdvCharacter["critical"])}
                disabled={disabled}
              />
              <TdvField
                label="Janela de estabilização e risco anunciado"
                value={c.deathWindow}
                onChange={(v) => upd("deathWindow", v)}
                disabled={disabled}
              />
              <TdvField
                label="Cuidado ou intervenção de estabilização"
                value={careAction}
                onChange={setCareAction}
                disabled={disabled}
              />
              <Button
                variant="outline"
                disabled={disabled || c.critical === "Morta"}
                onClick={() => run(() => stabilize(c, careAction))}
              >
                Registrar estabilização
              </Button>
              <p className="tdv-note">
                A 0 PV, estabilizar conserva a incapacidade. Condições e marcas permanecem até suas
                saídas próprias.
              </p>
            </div>
          )}
        </Section>
        <div id="tdv-motor" className="tdv-scene-actions">{sceneActions}</div>
      </TabsContent>
      <TabsContent value="expressao" data-sheet-content>
        <FolioIndex label="Expressão" destinations={[
          ...(consolidated ? [["tdv-composicao", "Composição"]] as const : []),
          ["tdv-lavores", "Lavores"], ["tramas-fragmentos", "Tramas e Fragmentos"],
          ["sec-armas", "Armas"], ["sec-inv", "Inventário"], ["tdv-permanencias", "Continuidade"],
        ]} />
        {consolidated && <Section variant="folio" id="tdv-composicao" title="Composição de Nexo">
          <TdvManualComposition character={c} onChange={onChange} canEdit={canEdit} />
        </Section>}
        {!consolidated && presentation !== "game" && belongings}
        <TdvActiveExpressions character={c} onChange={onChange} canEdit={canEdit} />
        <TdvRecordCollection
          character={c}
          onChange={onChange}
          canEdit={canEdit}
          onUse={setExpressionUse}
          beforeContinuity={(consolidated || presentation === "game") ? belongings : undefined}
        />
      </TabsContent>
      <TabsContent value="percurso" data-sheet-content>
        <FolioIndex label="Transformação" destinations={[
          ["tdv-desenvolvimento", "Desenvolvimento e PU"], ["tdv-trajetoria", "Trajetória"],
          ...(consolidated ? [["tdv-arvores", "Árvores de Lavores"]] as const : []),
        ]} />
        <Section variant="folio" id="tdv-desenvolvimento" title="Desenvolvimento e PU">
          <TdvDevelopment
            percent={stats.development}
            available={stats.pu}
            spent={stats.spent}
            history={c.milestones}
            milestonePU={c.foundation?.revision === "TDV-2026-11-23" ? 4 : c.foundation ? 3 : 2}
          />
          <div className="tdv-marco-command">            {mayGrantMilestone && (
              <Button
                className="tdv-grant-marco"
                disabled={disabled || c.milestones.length >= 20}
                onClick={() => {
                  if (!c.ready && consolidated && c.face.incidences?.length !== 4) {
                    toast.error("Complete as quatro Incidências do Limite na Feição.");
                    setTab("pessoa");
                    setGameTab("pessoa");
                    return;
                  }
                  if (!c.ready && creationErrors(c).length) {
                    toast.error(creationErrors(c).join(" "));
                    setTab("constituicao");
                    setGameTab("constituicao");
                    return;
                  }
                  run(() => {
                    const next = grantMilestone(c);
                    setMilestoneCelebration({ number: next.milestones.length, gained: constitution(next).pu - stats.pu });
                    return next;
                  });
                }}
              >
                <FioIcon name="Marco" />
                <span><strong>Conceder Marco</strong><small>+5% · {consolidated ? ((c.milestones.length + 1) % 4 === 0 ? 6 : 4) : c.foundation ? 3 : 2} PU</small></span>
              </Button>
            )}

          </div>
          <div className="tdv-development-commands">
          <TdvDevelopmentPreview character={c} />
          <TdvFoundationConversion
            character={c}
            onChange={onChange}
            canEdit={canEdit && isMaster}
          />
          <TdvFoundationDevelopment
            character={c}
            onChange={onChange}
            canEdit={!disabled}
            isMaster={isMaster}
          />
          {stats.nexoSteps > 0 && (
            <p className="tdv-cargo-reading">
              {stats.nexoSteps} Passadas de Nexo reservadas · aplicar nos menus dos Alinhavos.
            </p>
          )}
          <Button
            variant="outline"
            disabled={disabled || !c.ready || stats.pu < 2}
            onClick={() => {
              setKind("Matriz");
              setTarget(MATRICES[0]);
              setReason("");
              setTranscendent(false);
              setDevelopmentOpen(true);
            }}
          >
            Investir PU
          </Button>
          <div className="tdv-milestone-actions">
            {isMaster && (
              <TdvAction title="Correções e permissões">
                <div className="tdv-correction-overview">
                  <span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/dobra.svg)"}} aria-hidden="true" />
                  <div><small>Revisão da trajetória</small><strong>{c.milestones.length} Marcos · {c.investments.length} investimentos</strong></div>
                  <b>{stats.pu} PU <small>disponíveis</small></b>
                </div>
                <h3 className="tdv-operation-chapter">Autoridade e permissões</h3>
                {c.foundation && (
                  <TdvCheck
                    label="Reconhecer requisitos extraordinários nesta ficha"
                    value={Boolean(c.progression?.allowExtraordinary)}
                    disabled={disabled}
                    onChange={(allowExtraordinary) =>
                      upd("progression", {
                        allowCreation: false,
                        allowMilestones: false,
                        ...c.progression,
                        allowExtraordinary,
                      })
                    }
                  />
                )}
                <h3 className="tdv-operation-chapter">Revisar a trajetória</h3>
                <p className="tdv-note">
                  Corrigir preserva o registro anterior. Um Marco com PU já investidos exige
                  reverter o investimento primeiro.
                </p>
                {c.ready && !initialDraft && (
                  <DialogClose asChild>
                    <Button
                      variant="outline"
                      disabled={!canEdit || c.investments.length > 0}
                      onClick={() => {
                        setInitialDraft({
                          ...c,
                          progression: {
                            allowMilestones: c.progression?.allowMilestones ?? false,
                            allowCreation: true,
                          },
                        });
                        setGameToolsOpen(false);
                        setTab("constituicao");
                        setGameTab("constituicao");
                      }}
                    >
                      Rever escolhas iniciais
                    </Button>
                  </DialogClose>
                )}

                <div className="tdv-actions tdv-correction-actions">
                  <Button variant="outline"
                    disabled={disabled || !c.milestones.length || stats.pu < (c.foundation ? 3 : 2)}
                    onClick={() => run(() => reverseProgression(c, "Marco"))}
                  >
                    Reverter último Marco
                  </Button>
                  <Button variant="outline"
                    disabled={disabled || !c.investments.length}
                    onClick={() => run(() => reverseProgression(c, "Investimento"))}
                  >
                    Reverter último investimento
                  </Button>
                </div>
                <TdvCheck
                  label="Autorizar jogador a conceder Marcos nesta ficha"
                  value={Boolean(c.progression?.allowMilestones)}
                  disabled={disabled}
                  onChange={(value) =>
                    upd("progression", {
                      ...c.progression,
                      allowCreation: c.progression?.allowCreation ?? false,
                      allowMilestones: value,
                    })
                  }
                />
              </TdvAction>
            )}
          </div>

          </div>
        </Section>
        <Section variant="folio" id="tdv-trajetoria" title="Trajetória">
          <div className="tdv-trajectory-ledger">
            {consolidated ? <ol className="tdv-marco-ledger">
              {[...c.milestones].reverse().map((m, i) => {
                const number = c.milestones.length - i;
                return <li key={m.id} data-boundary={number % 4 === 0}>
                  <b>{number}</b><div><small>Marco {number}{number % 4 === 0 ? " · Patamar " + number / 4 : ""}</small><strong>{m.event}</strong><p>{m.incorporation}</p></div>
                  <small>{number * 5}% · +{number % 4 === 0 ? 6 : 4} PU</small>
                </li>;
              })}
              <li data-origin="true"><b>0</b><div><strong>Criação</strong><p>Fundação disponível</p></div><small>+10 PU</small></li>
            </ol> : c.milestones.map((m, i) => (
              <p key={m.id}>{(i + 1) * 5}% · {m.event} · {m.incorporation}</p>
            ))}
            <div className="tdv-investment-ledger">
              <h3>Investimentos incorporados</h3>
              {!c.investments.length && <p className="tdv-empty-reading">Nenhum investimento registrado.</p>}
              {[...c.investments].reverse().map((i) => (
                <div key={i.id}><span><small>{i.kind}</small><strong>{i.target}</strong>{i.reason && <p>{i.reason}</p>}</span><b>{i.cost} PU</b></div>
              ))}
            </div>
            {!!c.corrections?.length && <div className="tdv-correction-ledger">
              <h3>Correções preservadas</h3>
              {[...c.corrections].reverse().map((item) => (
                <p key={item.id}>
                  {item.kind} revertido · {new Date(item.at).toLocaleDateString("pt-BR")}
                  <br />
                  {correctionText(item.payload)}
                </p>
              ))}
            </div>}
          </div>
        </Section>
        {consolidated && <TdvLavorTree character={c} canEdit={!disabled}
          onBuy={node => run(() => acquireLavor(c, node))}
          onOpen={node => {
            setTab("expressao");
            setGameTab("expressao");
            requestAnimationFrame(() => {
              document.querySelector<HTMLElement>("#tdv-lavores h2")?.focus({preventScroll: true});
              requestAnimationFrame(() => {
                const card = document.getElementById("record-" + lavorRecordId(node));
                card?.focus({preventScroll: true});
                card?.scrollIntoView({block: "center"});
              });
            });
          }} />}
      </TabsContent>
    </Tabs>
  );
  return (
    <TdvSurfaceContext.Provider value={activeTab}>
      <div
        className="tadeon-tdv2-sheet"
        data-folio={activeTab}
        data-severity={conditionSeverity}
        data-zero-pv={c.resources.pv === 0 || c.critical === "Morta" || undefined}
        data-zero-pi={c.resources.pi === 0 || undefined}
        data-zero-pe={c.resources.pe === 0 || undefined}
        style={
          {
            "--equilibrium-tint": c.equilibrium < 0 ? "242 88 70" : "244 205 62",
            "--equilibrium-strength": Math.abs(c.equilibrium) / 100,
            "--crisis-rgb":
              c.resources.pv === 0 || c.critical === "Morta"
                ? "255 72 98"
                : c.resources.pi === 0
                  ? "176 112 255"
                  : "82 208 135",
            "--crisis-strength":
              Object.values(c.resources).some((value) => value === 0) || c.critical === "Morta"
                ? 0.22
                : 0,
          } as CSSProperties
        }
        data-presentation={presentation}
        data-game-profile={gameProfile}
      >
        <div className="tdv-presentation-layout">
          {presentation === "game" && (
            <div className="tdv-game-profiles" aria-label="Combinação de jogo">
              {(
                [
                  ["digital", "Digital"],
                  ["hibrido", "Híbrido"],
                  ["fisico", "Apoio físico"],
                ] as const
              ).map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={gameProfile === value}
                  disabled={Boolean(initialDraft)}
                  onClick={() => selectProfile(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {initialDraft && (
            <div className="tdv-allocation-status">
              <p>Revisão das escolhas · alterações ainda não salvas</p>
              {creationErrors(c).length > 0 && (
                <ul aria-live="polite">
                  {creationErrors(c).map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              )}
              <div className="tdv-actions">
                <Button variant="ghost" onClick={() => setInitialDraft(null)}>
                  Cancelar revisão
                </Button>
                <Button
                  disabled={creationErrors(c).length > 0}
                  onClick={() => {
                    const merged = {
                      ...incoming,
                      matrices: c.matrices,
                      alinhavos: c.alinhavos,
                      creation: c.creation
                        ? { ...incoming.creation!, familiarities: c.creation.familiarities }
                        : incoming.creation,
                      face: {
                        ...incoming.face,
                        anchor: { ...incoming.face.anchor, pillar: c.face.anchor.pillar },
                      },
                    };
                    const maximums = constitution(merged).maximums;
                    onPersist({
                      ...merged,
                      resources: {
                        pv: Math.min(incoming.resources.pv, maximums.pv),
                        pi: Math.min(incoming.resources.pi, maximums.pi),
                        pe: Math.min(incoming.resources.pe, maximums.pe),
                      },
                    });
                    setInitialDraft(null);
                  }}
                >
                  Salvar escolhas iniciais
                </Button>
              </div>
            </div>
          )}
          {!station && presence}
          {!c.ready && (
            <TdvCreationLoom
              character={c}
              onChange={onChange}
              canEdit={canEdit}
              onSelect={presentation === "game" ? setGameTab : setTab}
            />
          )}
          {presentation === "game" && !initialDraft ? (
            <>
              <TdvGamePanel
                character={c}
                onChange={onChange}
                canEdit={canEdit}
                isMaster={isMaster}
                onUse={setExpressionUse}
                onTranscend={develop}
                latestRoll={latestRoll}
                onRoll={setRollChoice}
                presence={presence}
                friction={consolidated ? frictionInstrument : undefined}
                sceneActions={sceneActions}
                inventoryOrganizer={inventoryOrganizer}
                onOpen={openGameTool}
              />
              <Dialog open={gameToolsOpen} onOpenChange={setGameToolsOpen}>
                <DialogContent className="tdv-game-tools-dialog" onOpenAutoFocus={event => {
                  if (!gameDestination) return;
                  const dialog = event.target instanceof HTMLElement ? event.target : null;
                  const target = dialog?.querySelector<HTMLElement>("#" + gameDestination);
                  if (!target) return;
                  const folded = target.closest('[data-collapsed="true"]');
                  folded?.querySelector<HTMLButtonElement>('[data-sheet-fold-trigger]')?.click();
                  const heading = target.querySelector<HTMLElement>("h2,h3,summary,button") ?? target;
                  event.preventDefault();
                  heading.focus({ preventScroll: true });
                  heading.scrollIntoView({ block: "start" });
                }}>
                  <DialogHeader>
                    <DialogTitle>Instrumentos da personagem</DialogTitle>
                    <DialogDescription>Detalhes e operações da ficha integral.</DialogDescription>
                  </DialogHeader>
                  <div className="tadeon-tdv2-sheet" data-folio={activeTab}>
                    {sheetContents}
                  </div>
                </DialogContent>
              </Dialog>
            </>
          ) : (
            sheetContents
          )}

          <Dialog open={milestoneCelebration !== null} onOpenChange={open => { if (!open) setMilestoneCelebration(null); }}>
            <DialogContent className="tdv-development-dialog tdv-marco-celebration">
              <DialogHeader><DialogTitle>Marco alcançado</DialogTitle><DialogDescription>Um novo fio incorporado à trajetória.</DialogDescription></DialogHeader>
              {milestoneCelebration && <div className="tdv-marco-celebration__stage">
                <div className="tdv-marco-celebration__seal" aria-hidden="true"><FioIcon name={milestoneCelebration.number % 4 === 0 ? "Patamar" : "Marco"} /></div>
                <strong>Marco {milestoneCelebration.number}</strong>
                <span>{milestoneCelebration.number * 5}% de Desenvolvimento</span>
                <div className="tdv-marco-celebration__reward"><b>+{milestoneCelebration.gained} PU</b>{consolidated && milestoneCelebration.number % 4 === 0 && <small>Patamar {milestoneCelebration.number / 4} alcançado</small>}</div>
              </div>}
              <DialogClose asChild><Button>Continuar trajetória</Button></DialogClose>
            </DialogContent>
          </Dialog>
          <Dialog open={developmentOpen} onOpenChange={setDevelopmentOpen}>
            <DialogContent className="tdv-development-dialog tdv-investment-dialog">
              <DialogHeader>
                <DialogTitle>Dar corpo à experiência</DialogTitle>
                <DialogDescription>
                  Escolha uma mudança; confira o custo e o saldo antes de investir.
                </DialogDescription>
              </DialogHeader>
              <div className="tdv-investment-budget" role="status">
                <div><small>Disponíveis</small><strong>{stats.pu} <span>PU</span></strong></div>
                <div><small>Investidos</small><strong>{stats.spent} <span>PU</span></strong></div>
                <div><small>Após a mudança</small><strong>{investmentAtLimit || stats.pu < investmentCost ? "…" : stats.pu - investmentCost} <span>PU</span></strong></div>
              </div>
              <div className="tdv-grid">
                <TdvChoices
                  label="Tipo de investimento"
                  value={kind}
                  options={consolidated ? ["Matriz", "Alinhavo"] : ["Matriz", "Alinhavo", "Lavor", "Ampliação"]}
                  onChange={(v) => {
                    setKind(v);
                    setTarget(v === "Matriz" ? MATRICES[0] : v === "Alinhavo" ? ALINHAVOS[0] : "");
                  }}
                  disabled={disabled}
                />
                {kind === "Matriz" || kind === "Alinhavo" ? (
                  <TdvSelect
                    label="Capacidade a desenvolver"
                    value={target}
                    options={kind === "Matriz" ? MATRICES : ALINHAVOS}
                    onChange={setTarget}
                    disabled={disabled}
                  />
                ) : (
                  <TdvField
                    label="Estrutura que recebe a mudança"
                    value={target}
                    onChange={setTarget}
                    disabled={disabled}
                    short
                  />
                )}
                {(kind === "Lavor" || kind === "Ampliação") && (
                  <TdvSelect
                    label="Custo em PU"
                    value={String(cost)}
                    options={kind === "Lavor" ? ["4", "6"] : ["3", "4", "5", "6", "7"]}
                    onChange={(v) => setCost(Number(v))}
                    disabled={disabled}
                  />
                )}
                <TdvField
                  label="Como esta mudança foi incorporada?"
                  value={reason}
                  onChange={setReason}
                  disabled={disabled}
                />
              </div>
              {kind === "Matriz" && investmentGrade === 4 && (
                <TdvCheck
                  label="Marco transcendente e incorporação irreversível expressamente reconhecidos"
                  value={transcendent}
                  onChange={setTranscendent}
                  disabled={disabled}
                />
              )}
              <div className="tdv-investment-preview" role="status">
                <strong>
                  {investmentAtLimit
                    ? "Escala concluída"
                    : investmentGrade !== undefined
                      ? `d${DICE[investmentGrade]} → d${DICE[investmentGrade + 1]}`
                      : target || "Escolha uma incorporação"}
                </strong>
                <span>
                  {investmentAtLimit ? (
                    "Não há avanço ordinário seguinte"
                  ) : (
                    <>
                      {investmentCost} PU ·{" "}
                      {stats.pu >= investmentCost
                        ? `${stats.pu - investmentCost} PU após investir`
                        : `faltam ${investmentCost - stats.pu} PU`}
                    </>
                  )}
                </span>
              </div>
              <Button
                disabled={
                  disabled ||
                  !c.ready ||
                  investmentAtLimit ||
                  stats.pu < investmentCost ||
                  !reason.trim() ||
                  !target.trim()
                }
                onClick={() =>
                  run(() => {
                    const next = invest(c, {
                      kind: kind as TdvCharacter["investments"][number]["kind"],
                      target,
                      reason,
                      transcendent,
                      cost: investmentCost,
                    });
                    setDevelopmentOpen(false);
                    setReason("");
                    return next;
                  })
                }
              >
                Confirmar mudança
              </Button>
            </DialogContent>
          </Dialog>
          <Dialog
            open={expressionUse !== null}
            onOpenChange={(open) => {
              if (!open) setExpressionUse(null);
            }}
          >
            <DialogContent className="tdv-expression-dialog">
              <DialogHeader>
                <DialogTitle>
                  {c.records.find((record) => record.id === expressionUse)?.name ||
                    "Compor uma expressão"}
                </DialogTitle>
                <DialogDescription>Intenção, prática e preço no mesmo gesto.</DialogDescription>
              </DialogHeader>
              {expressionUse !== null && (
                <TdvExpressionUse
                  key={expressionUse}
                  character={c}
                  onChange={(value) => {
                    onChange(value);
                    setExpressionUse(null);
                  }}
                  canEdit={canEdit}
                  initialRecordId={expressionUse || undefined}
                />
              )}
            </DialogContent>
          </Dialog>
          <Dialog
            open={rollChoice !== null}
            onOpenChange={(open) => {
              if (!open) setRollChoice(null);
            }}
          >
            <DialogContent className="tdv-roll-dialog">
              <DialogHeader>
                <DialogTitle>Dois Fios · {rollChoice?.alinhavo ?? rollChoice?.matrix ?? "Teste livre"}</DialogTitle>
                <DialogDescription>
                  Escolha a Matriz pela abordagem e o Alinhavo pela prática. A ficha calcula os
                  dados e aplica apenas os efeitos mecânicos.
                </DialogDescription>
              </DialogHeader>
              {rollChoice && (
                <TdvTestPanel
                  key={`${rollChoice.matrix}/${rollChoice.alinhavo}`}
                  character={c}
                  onChange={onChange}
                  canEdit={canEdit}
                  quick
                  onRead={setLatestRoll}
                  initialPhysical={presentation === "game" && gameProfile !== "digital"}
                  initialMatrix={rollChoice.matrix}
                  initialAlinhavo={rollChoice.alinhavo}
                />
              )}
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </TdvSurfaceContext.Provider>
  );
}

