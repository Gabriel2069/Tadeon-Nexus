import type { TdvRollReading } from "./tdv2-test-panel";
import { useState } from "react";
import { Backpack, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  ALINHAVOS,
  MATRICES,
  constitution,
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
}: {
  character: TdvCharacter;
  onChange: (c: TdvCharacter) => void;
  canEdit: boolean;
  isMaster: boolean;
  onOpen: (tab: string) => void;
  onUse: (id: string) => void;
  onTranscend: (name: string, matrix: boolean) => void;
  latestRoll: TdvRollReading | null;
  onRoll: (choice: { matrix?: Matrix; alinhavo?: string }) => void;
}) {
  const [allSkills, setAllSkills] = useState(false);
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
  const equipped = c.records.filter((r) => r.kind === "Arma" || r.kind === "Equipamento");
  const expressions = c.records.filter((r) =>
    ["Lavor", "Trama", "Fragmento", "Selo"].includes(r.kind),
  );
  const visibleSkills = ALINHAVOS.filter(
    (name) =>
      (allSkills || query.trim() || (s.alinhavos[name] ?? 0) > 0) &&
      normalize(name).includes(normalize(query.trim())),
  );
  const latest = c.scene.tests?.at(-1);
  const lastPair = latestRoll ?? latest;
  const links = c.face.links.filter((link) => link.node.trim());
  return (
    <section className="tdv-game-panel" aria-label="Painel de jogo">
      <section className="tdv-test-entry" aria-label="Teste da personagem">
        <TdvEmblem kind="motor" />
        <div>
          <h2>Dois Fios</h2>
          <p>
            {latest
              ? `Último registro · ${latest.matrix} ${latest.prumo} · ${latest.alinhavo} ${latest.tento}`
              : "Prumo da Matriz · Tento do Alinhavo"}
          </p>
        </div>
        <Button
          variant="outline"
          disabled={!canEdit || !c.ready}
          onClick={() => onRoll(lastPair ? { matrix: lastPair.matrix, alinhavo: lastPair.alinhavo } : {})}
        >
          Preparar teste
        </Button>
        {latestRoll && <output className="tdv-last-reading" aria-label="Última rolagem nesta ficha">
          <span>{latestRoll.physical ? "Dados físicos" : "Dados digitais"} · {latestRoll.result.reading}</span>
          <strong>{latestRoll.result.quality}</strong>
          <span>{latestRoll.matrix} <b>{latestRoll.result.prumo}</b> · {latestRoll.alinhavo} <b>{latestRoll.result.tento}</b> · DT {latestRoll.result.dt}</span>
        </output>}
      </section>
      <nav className="tdv-game-toolbelt" aria-label="Ferramentas da personagem">
        {(
          [
            ["pessoa", "Feição", "fio"],
            ["equipamento", "Equipamento", "folga"],
            ["expressao", "Expressão", "malha"],
            ["constituicao", "Ação", "ruptura"],
            ["percurso", `${s.pu} PU · ${s.development}%`, "dobra"],
          ] as const
        ).map(([tab, label, sign]) => (
          <Button
            key={tab}
            aria-label={label}
            title={label}
            variant="ghost"
            onClick={() => onOpen(tab)}
          >
            <span className="tdv-official-sign tdv-game-sign" style={{maskImage:`url(/icons/fio-mestre/${sign}.svg)`}} aria-hidden="true" />
            <span>
              {tab === "equipamento" ? "Itens" : tab === "percurso" ? `${s.pu} PU` : label}
            </span>
          </Button>
        ))}
      </nav>
      <div className="tdv-game-capacities">
        <div className="tdv-game-matrices">{MATRICES.map((name) => capacity(name, true))}</div>
        <div className="tdv-game-skill-heading">
          <h2>
            Alinhavos <small>{visibleSkills.length}</small>
          </h2>
          <label className="tdv-game-search tadeon-dossier-label">
            <Search aria-hidden="true" />
            <Input
              className="tadeon-dossier-field"
              type="search"
              aria-label="Buscar Alinhavo no modo de jogo"
              placeholder="Buscar…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
        <div className="tdv-game-skills">{visibleSkills.map((name) => capacity(name))}</div>
        {!visibleSkills.length && (
          <p className="tdv-game-empty" role="status">
            Nenhum Alinhavo encontrado.
          </p>
        )}
        <Button
          variant="ghost"
          className="tdv-game-skills-toggle"
          aria-expanded={allSkills}
          onClick={() => setAllSkills(!allSkills)}
        >
          {allSkills ? "Só treinados" : "Todos os Alinhavos"}
        </Button>
      </div>
      <section className="tdv-game-defense" aria-label="Defesas">
        <TdvProtection character={c} />
        <TdvGuard character={c} canEdit={canEdit} onChange={onChange} />
      </section>
      <section className="tdv-game-ready" aria-label="À mão">
        <h2>
          <Backpack aria-hidden="true" />À mão{" "}
          <small>
            {equipped.length} itens · {expressions.length} expressões
          </small>
        </h2>
        <div className="tdv-game-ready-list">
          {equipped.slice(0, 6).map((r) => (
            <button key={r.id} type="button" onClick={() => onOpen("equipamento")}>
              <strong>{r.name || r.kind}</strong>
              <span>
                {[
                  r.fields.Impacto && `Impacto ${r.fields.Impacto}`,
                  r.fields["Dano-base"] && `Dano ${r.fields["Dano-base"]}`,
                ]
                  .filter(Boolean)
                  .join(" · ") ||
                  r.fields["Porte e acesso"] ||
                  r.kind}
              </span>
            </button>
          ))}
        </div>
        {equipped.length > 6 && (
          <Button variant="ghost" onClick={() => onOpen("equipamento")}>
            Ver todos os {equipped.length} itens
          </Button>
        )}
        {!equipped.length && (
          <Button variant="ghost" onClick={() => onOpen("equipamento")}>
            Organizar equipamento
          </Button>
        )}
        <div className="tdv-game-expression-list">
          {expressions.slice(0, 8).map((r) => (
            <Button
              key={r.id}
              variant="outline"
              disabled={!canEdit || !c.ready}
              onClick={() => onUse(r.id)}
            >
              {r.name || r.kind}
              <small>{r.kind}</small>
            </Button>
          ))}
        </div>
        {expressions.length > 8 && (
          <Button variant="ghost" onClick={() => onOpen("expressao")}>
            Ver todas as {expressions.length} expressões
          </Button>
        )}
        <div className="tdv-game-identity-shortcuts">
          <Button
            variant="ghost"
            data-shaken={c.face.anchor.shaken}
            onClick={() => onOpen("pessoa")}
          >
            Âncora · {c.foundation?.revision === "TDV-2026-11-23" ? c.face.anchor.element || "Definir elemento" : c.face.anchor.shaken ? "Abalada" : c.face.anchor.pillar}
          </Button>
          {links.length > 0 && (
            <Button variant="ghost" onClick={() => onOpen("pessoa")}>
              Vínculos · {links.length}
            </Button>
          )}
        </div>
      </section>
    </section>
  );
}
