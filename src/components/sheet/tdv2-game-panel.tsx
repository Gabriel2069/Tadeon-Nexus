import type { TdvRollReading } from "./tdv2-test-panel";
import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  ALINHAVOS,
  MATRICES,
  constitution,
  cargoProfile,
  type TdvRecord,
  capabilityCost,
  capabilityCeiling,
  spendNexoStep,
  type Matrix,
  advanceCapability,
  reverseCapability,
  allocateCreation,
  capabilityConditions,
  conditionImpact,
  capabilityEffects,
  addCapabilityEffect,
  type TdvCharacter,
} from "@/lib/tdv2";
import { TdvEmblem } from "./tdv2-emblem";
import { TdvCompetency } from "./tdv2-competencies";
import { TdvProtection } from "./tdv2-protection";
import { TdvGuard } from "./tdv2-procedures";
import { toast } from "sonner";
import { FioIcon } from "./fio-icon";
import { compositionUsage } from "@/lib/tdv2-manual";

export function TdvGamePanel({
  character: c,
  onChange,
  canEdit,
  isMaster,
  onOpen,
  onUse,
  onTranscend,
  onRoll,
  latestRoll,
  presence,
  friction,
  sceneActions,
  inventoryOrganizer,
}: {
  character: TdvCharacter;
  onChange: (c: TdvCharacter) => void;
  canEdit: boolean;
  isMaster: boolean;
  onOpen: (tab: string, destination?: string) => void;
  presence: ReactNode;
  friction?: ReactNode;
  sceneActions: ReactNode;
  inventoryOrganizer?: ReactNode;
  onUse: (id: string) => void;
  onTranscend: (name: string, matrix: boolean) => void;
  latestRoll: TdvRollReading | null;
  onRoll: (choice: { matrix?: Matrix; alinhavo?: string }) => void;
}) {
  const [allSkills, setAllSkills] = useState(true);
  const [query, setQuery] = useState("");
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR");
  const s = constitution(c);
  const commit = (fn: () => TdvCharacter) => {
    try {
      onChange(fn());
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const capacity = (name: string, matrix = false) => {
    const grade = matrix ? s.matrices[name as (typeof MATRICES)[number]] : (s.alinhavos[name] ?? 0);
    return (
      <TdvCompetency
        key={name}
        name={name}
        matrix={matrix}
        grade={grade}
        creation={!c.ready}
        familiar={!matrix && c.foundation?.revision !== "TDV-2026-11-23" && c.creation?.familiarities.includes(name as (typeof ALINHAVOS)[number])}
        incidence={!matrix && c.foundation?.revision === "TDV-2026-11-23" && Boolean(c.face.incidences?.includes(name as (typeof ALINHAVOS)[number]))}
        temporaryEffects={capabilityEffects(c, name)}
        onAddEffect={(kind, value, note) =>
          commit(() => addCapabilityEffect(c, name, kind, value, note))
        }
        onRemoveEffect={(id) =>
          onChange({
            ...c,
            temporaryEffects: (c.temporaryEffects ?? []).filter((effect) => effect.id !== id),
          })
        }
        disabled={!canEdit}
        advanceCost={capabilityCost(c, grade, matrix)}
        ceiling={capabilityCeiling(c, matrix)}
        nexoSteps={matrix ? 0 : s.nexoSteps}
        onNexo={() => commit(() => spendNexoStep(c, name))}
        onRoll={() => onRoll(matrix ? { matrix: name as Matrix } : { alinhavo: name })}
        availablePU={s.pu}
        allocationHint="Distribuição inicial"
        choiceAllowed={(value) => {
          try {
            allocateCreation(c, name, value, matrix);
            return true;
          } catch {
            return false;
          }
        }}
        canReverse={
          (isMaster || !c.ready) &&
          (c.ready
            ? c.investments.some(
                (i) =>
                  i.target === name &&
                  (matrix ? i.kind === "Matriz" : i.kind === "Alinhavo" || i.kind === "Nexo"),
              )
            : grade > (matrix && !c.foundation ? 1 : 0))
        }
        onAdvance={() => commit(() => advanceCapability(c, name, matrix))}
        onReverse={() => commit(() => reverseCapability(c, name, matrix))}
        onDevelop={() => onTranscend(name, matrix)}
        effects={capabilityConditions(c, name).map((item) => ({
          name: item.name || "Condição",
          kind: conditionImpact(item.effect)!.kind,
        }))}
        shaken={matrix && c.scene.shaken.includes(name as (typeof MATRICES)[number])}
      />
    );
  };
  const consolidated = c.foundation?.revision === "TDV-2026-11-23";
  const cargo = cargoProfile(c);
  const composition = compositionUsage(c);
  const visibleSkills = ALINHAVOS.filter(
    (name) =>
      (allSkills || query.trim() || (s.alinhavos[name] ?? 0) > 0) &&
      normalize(name).includes(normalize(query.trim())),
  );
  const latest = c.scene.tests?.at(-1);
  const lastPair = latestRoll ?? latest;
  const links = c.face.links.filter((link) => link.node.trim());
  const ongoing = (c.activeExpressions ?? []).filter(e => e.state === "Em curso" || e.state === "Sustentada");
  const recordGroup = (kind: TdvRecord["kind"], title: string, sign: string, destination: string, expression = true) => {
    const records = c.records.filter(record => record.kind === kind);
    return (
      <section className="tdv-game-record-group" data-kind={kind} aria-label={title}>
        <button type="button" className="tdv-game-group-heading" onClick={() => onOpen("expressao", destination)}>
          <span className="tdv-official-sign" style={{maskImage:`url(/icons/fio-mestre/${sign}.svg)`}} aria-hidden="true" />
          <strong>{title}</strong><span>{records.length}</span>
        </button>
        <div className="tdv-game-record-rows">
          {records.slice(0, 2).map(r => (
            <button type="button" key={r.id} onClick={() => expression && canEdit && c.ready ? onUse(r.id) : onOpen("expressao", destination)}>
              <span>{r.name || r.kind}</span>
              <small>{expression
                ? r.fields["Intensidade"] ? `Int. ${r.fields["Intensidade"]}` : r.fields["Custo"] || ""
                : r.fields["Dano-base"] ? `Dano ${r.fields["Dano-base"]}` : r.fields["Quantidade"] ? `×${r.fields["Quantidade"]}` : r.fields["Porte e acesso"] || ""}</small>
            </button>
          ))}
          {records.length === 0 && <small className="tdv-game-no-records">Nenhum registro</small>}
          {records.length > 2 && <button className="tdv-game-more" type="button" onClick={() => onOpen("expressao", destination)}>Ver todos (+{records.length - 2})</button>}
        </div>
      </section>
    );
  };
  return (
    <section className="tdv-game-panel" aria-label="Painel de jogo">
      <div className="tdv-game-lane tdv-game-presence">
        <h2 className="tdv-game-lane-title">Presença</h2>
        {presence}
        {friction && <section className="tdv-game-friction"><h3>Atrito</h3>{friction}
          <button className="tdv-game-text-link" type="button" onClick={() => onOpen("pessoa", "tdv-atrito")}>{c.scene.frictionEarned ? "Ganho desta cena registrado" : "Consultar regra de Atrito"}</button>
        </section>}
        <div className="tdv-game-identity-shortcuts">
          <button type="button" className="tdv-anchor-shortcut" aria-label="Consultar Âncora" data-shaken={!consolidated && c.face.anchor.shaken} onClick={() => onOpen("pessoa", "tdv-ancora")}>
            <span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/ancora.svg)"}} aria-hidden="true" /><span>Âncora</span><strong>{consolidated ? c.face.anchor.element || "Por definir" : c.face.anchor.shaken ? "Abalada" : c.face.anchor.pillar}</strong>
          </button>
          <button type="button" className="tdv-game-link-shortcut" onClick={() => onOpen("pessoa", "tdv-vinculos")}><span>Vínculos</span><strong>{links.length}</strong></button>
        </div>
        <div className="tdv-scene-actions">{sceneActions}</div>
      </div>

      <div className="tdv-game-lane tdv-game-capacities">
        <h2 className="tdv-game-lane-title">Ação</h2>
        <div className="tdv-game-matrices">{MATRICES.map(name => capacity(name, true))}</div>
        <div className="tdv-game-skill-heading">
          <h3>Alinhavos <small>{visibleSkills.length}/{ALINHAVOS.length}</small></h3>
          <label className="tdv-game-search tadeon-dossier-label">
            <Search aria-hidden="true" />
            <Input className="tadeon-dossier-field" type="search" aria-label="Buscar Alinhavo no modo de jogo" placeholder="Buscar…" value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          <Button variant="ghost" className="tdv-game-skills-toggle" aria-expanded={allSkills} onClick={() => setAllSkills(!allSkills)}>{allSkills ? "Só treinados" : "Todos os Alinhavos"}</Button>
        </div>
        <div className="tdv-game-skills">{visibleSkills.map(name => capacity(name))}</div>
        {!visibleSkills.length && <p className="tdv-game-empty" role="status">Nenhum Alinhavo encontrado.</p>}
        <section className="tdv-test-entry" aria-label="Teste da personagem">
          <TdvEmblem kind="motor" />
          <div><h3>Dois Fios</h3><p>{latest ? `Último registro · ${latest.matrix} ${latest.prumo} · ${latest.alinhavo} ${latest.tento}` : "Prumo da Matriz · Tento do Alinhavo"}</p></div>
          <Button variant="outline" disabled={!canEdit || !c.ready} onClick={() => onRoll(lastPair ? { matrix: lastPair.matrix, alinhavo: lastPair.alinhavo } : {})}>Preparar teste</Button>
          {latestRoll && <output className="tdv-last-reading" aria-label="Última rolagem nesta ficha">
            <span>{latestRoll.physical ? "Dados físicos" : "Dados digitais"} · {latestRoll.result.reading}</span><strong>{latestRoll.result.quality}</strong>
            <span>{latestRoll.matrix} <b>{latestRoll.result.prumo}</b> · {latestRoll.alinhavo} <b>{latestRoll.result.tento}</b> · DT {latestRoll.result.dt}</span>
          </output>}
        </section>
        <section className="tdv-game-defense" aria-label="Defesas">
          <TdvProtection character={c} />
          <TdvGuard character={c} canEdit={canEdit} onChange={onChange} />
        </section>
      </div>

      <div className="tdv-game-lane tdv-game-ready">
        <h2 className="tdv-game-lane-title">Expressão</h2>
        <div className="tdv-game-repertoire">
          {recordGroup("Lavor", "Lavores", "dobra", "tdv-lavores")}
          {recordGroup("Trama", "Tramas", "malha", "tramas-fragmentos")}
          {recordGroup("Fragmento", "Fragmentos", "ruptura", "tramas-fragmentos")}
          {recordGroup("Selo", "Selos", "ancora", "tramas-fragmentos")}
        </div>
        {consolidated && <button type="button" className="tdv-game-composition" onClick={() => onOpen("expressao", "tdv-composicao")}>
          <span>Composição de Nexo</span><strong>{composition.used} / {s.matrices.Nexo + 1}</strong>
          <span className="tdv-compose-weave" aria-hidden="true">{Array.from({length:s.matrices.Nexo + 1}, (_,i) => <i key={i} data-used={i < composition.used} />)}</span>
          {composition.unknown > 0 && <small>{composition.unknown} ocupações a revisar</small>}
        </button>}
        <section className="tdv-game-equipment" aria-label="Armas e inventário">
          <header><h3>Armas e inventário</h3>{inventoryOrganizer}</header>
          {recordGroup("Arma", "Armas", "ruptura", "sec-armas", false)}
          {recordGroup("Equipamento", "Inventário", "folga", "sec-inv", false)}
          {(!inventoryOrganizer) && <Button variant="ghost" onClick={() => onOpen("equipamento", "sec-inv")}>Organizar equipamento</Button>}
          <button type="button" className="tdv-game-cargo" onClick={() => onOpen("equipamento", "sec-inv")} data-overload={cargo.overloaded}>
            <span>Carga</span><strong>{cargo.used}{cargo.capacity !== null ? ` / ${cargo.capacity}` : ""}</strong>
            {cargo.unclassified > 0 && <small>{cargo.unclassified} sem classificação</small>}
          </button>
        </section>
        <section className="tdv-game-continuity">
          <button type="button" className="tdv-game-group-heading" onClick={() => onOpen("expressao", "tdv-permanencias")}><span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/malha.svg)"}} aria-hidden="true" /><strong>Continuidade</strong><span>{ongoing.length}</span></button>
          {ongoing.slice(0, 2).map(e => <button type="button" className="tdv-game-continuity-row" key={e.id} onClick={() => onOpen("expressao", "tdv-permanencias")}>{e.name || c.records.find(r => r.id === e.recordIds[0])?.name || e.target || "Expressão"}<small>{e.state}</small></button>)}
          {ongoing.length > 2 && <button type="button" className="tdv-game-more" onClick={() => onOpen("expressao", "tdv-permanencias")}>Ver todas (+{ongoing.length-2})</button>}
        </section>
        <button type="button" className="tdv-game-story" onClick={() => onOpen("pessoa", "tdv-historia")}>História, anotações e memórias <span>↗</span></button>
      </div>

      <nav className="tdv-game-toolbelt" aria-label="Ferramentas da personagem">
        {([
          ["pessoa", "Feição", "fio", "tdv-feicao"],
          ["constituicao", "Ação", "ruptura", "tdv-constituicao"],
          ["expressao", "Expressão", "malha", "tdv-lavores"],
          ["equipamento", "Equipamento", "folga", "sec-armas"],
          ["percurso", "Transformação", "dobra", "tdv-desenvolvimento"],
        ] as const).map(([tab, label, sign, destination]) => (
          <Button key={tab} aria-label={label} title={label} variant="ghost" onClick={() => onOpen(tab, destination)}>
            <span className="tdv-official-sign tdv-game-sign" style={{maskImage:`url(/icons/fio-mestre/${sign}.svg)`}} aria-hidden="true" /><span>{label}</span>
          </Button>
        ))}
        <Button variant="ghost" onClick={() => onOpen("percurso", "tdv-trajetoria")}><FioIcon name="Marco" /><span>Marco {c.milestones.length}{consolidated && ` · Patamar ${Math.floor(c.milestones.length / 4)}`}</span></Button>
        <Button variant="ghost" aria-label={`${s.pu} PU · ${s.development}%`} onClick={() => onOpen("percurso", "tdv-desenvolvimento")}><span className="tdv-official-sign tdv-game-sign" style={{maskImage:"url(/icons/fio-mestre/dobra.svg)"}} aria-hidden="true" /><span>{s.pu} PU · {s.development}%</span></Button>
      </nav>
    </section>
  );
}
