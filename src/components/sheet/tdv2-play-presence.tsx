import { axialReference } from "@/lib/tdv2-manual";
import { FioIcon } from "./fio-icon";
import { TdvCrisisTrackers } from "./tdv2-crisis-trackers";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TdvResourceActions } from "./tdv2-competencies";
import { TdvConditions } from "./tdv2-conditions";
import {
  constitution,
  setResource,
  setResourceModifier,
  addTension,
  equilibriumBand,
  type TdvCharacter,
} from "@/lib/tdv2";
import { toast } from "sonner";
const reserveNames = {pv: "Vitalidade", pi: "Inteireza", pe: "Esforço"} as const;

export function TdvPlayPresence({
  name,
  character: c,
  onChange,
  canEdit,
  canAdjudicate = false,
  physical = false,
  onInspectState,
  onInspectAnchor,
}: {
  name: string;
  character: TdvCharacter;
  onChange: (c: TdvCharacter) => void;
  canEdit: boolean;
  canAdjudicate?: boolean;
  physical?: boolean;
  onInspectState?: () => void;
  onInspectAnchor?: () => void;
}) {
  const stats = constitution(c),
    id = useId();
  const run = (operation: () => TdvCharacter) => {
    try {
      onChange(operation());
    } catch (error) {
      toast.error((error as Error).message);
    }
  };
  const [reservesOpen, setReservesOpen] = useState(false);
  const cockpitId = useId();
  return (
    <section className="tdv-play-presence" aria-label={`Recursos de ${name}`}>
      {physical && (
        <p className="tdv-physical-notice">
          Valores da ficha digital · alterações no tabuleiro físico precisam ser atualizadas aqui.
        </p>
      )}
      {c.foundation?.revision === "TDV-2026-11-23" && (
        <button type="button" className="tdv-pocket-reserves"
          aria-expanded={reservesOpen} aria-controls={cockpitId}
          onClick={() => setReservesOpen(open => !open)}>
          {(["pv", "pi", "pe"] as const).map(key => (
            <span key={key} data-reserve={key}>
              <small><FioIcon name={reserveNames[key]} />{key.toUpperCase()}</small>
              <b>{c.resources[key]}</b><span>/{stats.maximums[key]}</span><i className="tdv-pocket-meter" aria-hidden="true"><i style={{width:`${Math.max(0,Math.min(100,c.resources[key]/Math.max(1,stats.maximums[key])*100))}%`}} /></i>
            </span>
          ))}
          <span className="tdv-pocket-toggle">{reservesOpen ? "Recolher" : "Ajustar"}</span>
        </button>
      )}
      <div id={cockpitId} className="tdv-cockpit">
        <div id="tdv-recursos" className="tdv-play-resources">
          {(["pv", "pi", "pe"] as const).map((key) => (
            <div className="tdv-resource" data-resource={key} key={key}>
              <h2>
                <span><FioIcon name={reserveNames[key]} />{reserveNames[key]}</span>
                <small>{key.toUpperCase()}</small>
              </h2>
              <TdvResourceActions
                name={key.toUpperCase()}
                value={c.resources[key]}
                maximum={stats.maximums[key]}
                base={stats.baseMaximums[key]}
                modifier={c.resourceModifiers?.[key] ?? 0}
                onApply={(current, modifier) =>
                  run(() => setResourceModifier(c, key, modifier, current))
                }
                disabled={!canEdit}
                onChange={(value) => run(() => setResource(c, key, value))}
              />
            </div>
          ))}
        </div>
        <div id="tdv-equilibrio" className="tdv-domain-instrument">
          <header>
            <h2>Equilíbrio</h2>
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="tdv-domain-reading"
                  aria-label={`Consultar Equilíbrio ${c.equilibrium}`}
                >
                  {c.equilibrium > 0 ? "+" : ""}
                  {c.equilibrium}
                </button>
              </PopoverTrigger>
              <PopoverContent className="tdv-domain-popup" aria-label="Domínios do Equilíbrio">
                <header className="tdv-domain-popup-heading">
                  <small>Medo ↔ Conhecimento</small>
                  <h3>{equilibriumBand(c.equilibrium)}</h3>
                  <strong>
                    {c.equilibrium > 0 ? "+" : ""}
                    {c.equilibrium}
                  </strong>
                </header>
                <div className="tdv-domain-axis" aria-hidden="true">
                  <span style={{ left: `${5 + (c.equilibrium + 10) * 4.5}%` }} />
                </div>
                <p>
                  Medo −10 ↔ Conhecimento +10. A faixa contextualiza a personagem, sem bônus
                  universal.
                </p>
                <p>A Tensão em ±4 move o Equilíbrio em 1 e volta a zero, sem excedente.</p>
                {c.foundation?.revision === "TDV-2026-11-23" && <>
                  <h4>Influências vigentes</h4>
                  {axialReference(c.equilibrium).length ? <ul>{axialReference(c.equilibrium).map(note => <li key={note}>{note}</li>)}</ul> : <p>Sem influência axial automática.</p>}
                  <p>Fluxo não recebe influência por presunção. Confira permissões e custos com a mesa; a ficha não aplica bônus de rolagem.</p>
                </>}
                <label htmlFor={id}>Ajustar Equilíbrio</label>
                <input
                  id={id}
                  className="tdv-range"
                  type="range"
                  aria-label="Equilíbrio TdV II"
                  min={-10}
                  max={10}
                  value={c.equilibrium}
                  disabled={!canEdit}
                  onChange={(e) => onChange({ ...c, equilibrium: Number(e.target.value) })}
                />
              </PopoverContent>
            </Popover>
          </header>
          <div
            className="tdv-domain-axis"
            role="img"
            aria-label={`${equilibriumBand(c.equilibrium)}: ${c.equilibrium}`}
          >
            <span style={{ left: `${5 + (c.equilibrium + 10) * 4.5}%` }} />
          </div>
          <div className="tdv-domain-poles">
            <span>Medo</span>
            <span>Conhecimento</span>
          </div>
          <div className="tdv-domain-tension">
            <Button
              variant="ghost"
              disabled={!canEdit}
              aria-label="Tensão −1"
              onClick={() => run(() => addTension(c, -1))}
            >
              −
            </Button>
            <div>
              <small>Tensão</small>
              <output aria-label="Tensão TdV II">
                {c.tension > 0 ? "+" : ""}
                {c.tension}
              </output>
              <span className="tdv-domain-marks" aria-hidden="true">
                {[-3, -2, -1, 0, 1, 2, 3].map((n) => (
                  <i
                    key={n}
                    data-lit={n === c.tension}
                    data-side={n < 0 ? "medo" : "conhecimento"}
                  />
                ))}
              </span>
            </div>
            <Button
              variant="ghost"
              disabled={!canEdit}
              aria-label="Tensão +1"
              onClick={() => run(() => addTension(c, 1))}
            >
              +
            </Button>
          </div>
        </div>
      </div>
      {(c.critical !== "Ativa" ||
        c.resources.pi === 0 ||
        c.resources.pe === 0 ||
        c.face.anchor.shaken) && (
        <div className="tdv-resource-alert" role="status">
          <span>
            {[
              c.critical !== "Ativa" ? c.critical : "",
              c.resources.pi === 0 ? "PI · Colapso" : "",
              c.resources.pe === 0 ? "PE · sem saldo para custos" : "",
              c.face.anchor.shaken ? "Âncora Abalada" : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <Button variant="ghost" onClick={onInspectState}>
            Ver limites e continuidade
          </Button>
        </div>
      )}
      <TdvCrisisTrackers
        character={c}
        onChange={onChange}
        canEdit={canEdit && (!c.foundation || canAdjudicate)}
      />
      <div className="tdv-presence-state">
        <TdvConditions character={c} onChange={onChange} canEdit={canEdit} />
        {onInspectAnchor && <button type="button" className="tdv-anchor-shortcut" aria-label="Consultar Âncora" onClick={onInspectAnchor}>
          <span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/ancora.svg)"}} aria-hidden="true" />
          <span>Âncora</span><strong>{c.foundation?.revision === "TDV-2026-11-23" ? c.face.anchor.element || "Por definir" : c.face.anchor.shaken ? "Abalada" : "Assentada"}</strong>
        </button>}
      </div>
      {!c.ready && (
        <p className="tdv-note">
          Personagem em criação · distribua as capacidades e confira os oito passos.
        </p>
      )}
    </section>
  );
}

