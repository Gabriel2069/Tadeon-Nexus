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

const axialNames = [
  "Inverso Puro", "Dissolução Instintiva", "Visceral Profundo", "Corpo Dominante",
  "Instinto Sobreposto", "Ponto de Inflexão", "Inclinação ao Medo", "Levemente Visceral",
  "Sensação Leve", "Toque de Instinto", "Humano Pleno", "Toque de Razão", "Clareza Leve",
  "Levemente Racional", "Inclinação Racional", "Ponto de Inflexão", "Razão Sobreposta",
  "Mente Dominante", "Abstração Profunda", "Dissolução Racional", "Chama Pura",
] as const;
const signed = (value: number) => value > 0 ? `+${value}` : String(value);
const pole = (value: number) => value < -2 ? "medo" : value > 2 ? "conhecimento" : "centro";
function EquilibriumAxis({ value, expanded = false }: { value: number; expanded?: boolean }) {
  return <div className="tdv-domain-axis" data-expanded={expanded || undefined} role="img"
    aria-label={`${equilibriumBand(value)}: ${signed(value)} de −10 a +10`}>
    <div className="tdv-domain-axis-track" aria-hidden="true">
      {Array.from({ length: 21 }, (_, index) => index - 10).map(n => (
        <i key={n} data-pole={pole(n)} data-prevalent={Math.abs(n) >= 7}
          data-current={n === value} data-milestone={n === 0 || Math.abs(n) === 5 || Math.abs(n) === 10} />
      ))}
      <span className="tdv-domain-pin" style={{left:`${(value + 10.5) / 21 * 100}%`}} />
    </div>
    {expanded && <div className="tdv-domain-axis-numbers" aria-hidden="true"><span>−10</span><span>−5</span><span>0</span><span>+5</span><span>+10</span></div>}
  </div>;
}
function TensionMarks({ value }: { value: number }) {
  return <span className="tdv-domain-marks" aria-hidden="true">
    {[-4,-3,-2,-1,0,1,2,3,4].map(n => <i key={n}
      data-threshold={Math.abs(n) === 4} data-center={n === 0}
      data-lit={n === 0 ? value === 0 : Math.abs(n) !== 4 && Math.sign(n) === Math.sign(value) && Math.abs(n) <= Math.abs(value)}
      data-side={n < 0 ? "medo" : n > 0 ? "conhecimento" : "centro"} />)}
  </span>;
}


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
        <div id="tdv-equilibrio" className="tdv-domain-instrument" data-pole={pole(c.equilibrium)}>
          <header>
            <div className="tdv-domain-title">
              <h2>Equilíbrio</h2>
              <small>{c.equilibrium === 0 ? "Humano Pleno" : equilibriumBand(c.equilibrium)}</small>
            </div>
            <Popover>
              <PopoverTrigger asChild>
                <button type="button" className="tdv-domain-reading" aria-label={`Consultar Equilíbrio ${c.equilibrium}`}>
                  <span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/reverbero.svg)"}} aria-hidden="true" />
                  <span>{signed(c.equilibrium)}</span>
                </button>
              </PopoverTrigger>
              <PopoverContent className="tdv-domain-popup" data-pole={pole(c.equilibrium)} aria-label="Domínios do Equilíbrio">
                <header className="tdv-domain-popup-heading">
                  <small>{equilibriumBand(c.equilibrium)}</small>
                  <h3>{c.foundation?.revision === "TDV-2026-11-23" ? axialNames[c.equilibrium + 10] : equilibriumBand(c.equilibrium)}</h3>
                  <strong>{signed(c.equilibrium)}</strong>
                </header>
                <div className="tdv-domain-poles"><span>Medo</span><span>Conhecimento</span></div>
                <EquilibriumAxis value={c.equilibrium} expanded />
                <div className="tdv-domain-adjust">
                  <label htmlFor={id}>Ajustar Equilíbrio</label>
                  <div>
                    <Button variant="outline" aria-label="Equilíbrio −1" disabled={!canEdit || c.equilibrium <= -10}
                      onClick={() => onChange({...c,equilibrium:c.equilibrium-1})}>−</Button>
                    <input id={id} className="tdv-range" type="range" aria-label="Equilíbrio TdV II"
                      min={-10} max={10} value={c.equilibrium} disabled={!canEdit}
                      onChange={e => onChange({...c,equilibrium:Number(e.target.value)})}/>
                    <Button variant="outline" aria-label="Equilíbrio +1" disabled={!canEdit || c.equilibrium >= 10}
                      onClick={() => onChange({...c,equilibrium:c.equilibrium+1})}>+</Button>
                  </div>
                </div>
                <div className="tdv-domain-popup-tension">
                  <div><small>Tensão acumulada</small><strong>{signed(c.tension)} / ±4</strong></div>
                  <TensionMarks value={c.tension} />
                  <p>Em ±4, o Equilíbrio desloca um ponto e a Tensão retorna a zero.</p>
                </div>
                {c.foundation?.revision === "TDV-2026-11-23" ? (
                  <div className="tdv-domain-influences">
                    <h4>Influências vigentes</h4>
                    {axialReference(c.equilibrium).length ? <ul>{axialReference(c.equilibrium).map(note => <li key={note}>{note}</li>)}</ul> : <p>Sem influência axial automática.</p>}
                    <p className="tdv-note">Fluxo não recebe influência por presunção. O eixo não mede moralidade nem aplica bônus de rolagem automaticamente.</p>
                  </div>
                ) : <p>O eixo contextualiza a personagem, sem bônus universal.</p>}
              </PopoverContent>
            </Popover>
          </header>
          <EquilibriumAxis value={c.equilibrium} />
          <div className="tdv-domain-poles">
            <span>Medo <small>−10</small></span>
            <span><small>+10</small> Conhecimento</span>
          </div>
          <div className="tdv-domain-tension">
            <Button variant="ghost" disabled={!canEdit} aria-label="Tensão −1"
              onClick={() => run(() => addTension(c, -1))}>−</Button>
            <div>
              <small>Tensão</small>
              <output aria-label="Tensão TdV II">{signed(c.tension)}</output>
              <TensionMarks value={c.tension} />
            </div>
            <Button variant="ghost" disabled={!canEdit} aria-label="Tensão +1"
              onClick={() => run(() => addTension(c, 1))}>+</Button>
          </div>
        </div>
      </div>
      {(c.critical !== "Ativa" ||
        c.resources.pi === 0 ||
        c.resources.pe === 0 ||
        (c.foundation?.revision !== "TDV-2026-11-23" && c.face.anchor.shaken) || (c.foundation?.revision === "TDV-2026-11-23" && c.resources.pv === 0)) && (
        <div className="tdv-resource-alert" role="status">
          <span>
            {[
              c.critical !== "Ativa" ? c.critical : "",
              c.resources.pv === 0 && c.foundation?.revision === "TDV-2026-11-23" ? "PV · sem intervenções corporais exigentes" : "",
              c.resources.pi === 0 ? c.foundation?.revision === "TDV-2026-11-23" ? "PI · Colapsando" : "PI · Colapso" : "",
              c.resources.pe === 0 ? c.foundation?.revision === "TDV-2026-11-23" ? "PE · Sucumbindo" : "PE · sem saldo para custos" : "",
              c.foundation?.revision !== "TDV-2026-11-23" && c.face.anchor.shaken ? "Âncora Abalada" : "",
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
        canEdit={c.foundation?.revision === "TDV-2026-11-23" ? canEdit : canEdit && (!c.foundation || canAdjudicate)}
        canMark={canEdit && (!c.foundation || canAdjudicate)}
      />
      <div className="tdv-presence-state">
        <TdvConditions character={c} onChange={onChange} canEdit={canEdit} canMark={canEdit && (!c.foundation || canAdjudicate)} />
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

