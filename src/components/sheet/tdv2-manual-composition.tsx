import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TdvAction, TdvField, TdvNumber } from "./tdv2-fields";
import { constitution, uid, type TdvCharacter } from "@/lib/tdv2";
import { compositionUsage, intensitySpaces, fragmentIntegrity, hasRegisteredContinuity, INTENSITIES, compositionPlanSpaces, changeCompositionPlan, type CompositionPlan } from "@/lib/tdv2-manual";

export function TdvManualComposition({ character: c, onChange, canEdit }: {
  character: TdvCharacter; onChange: (next: TdvCharacter) => void; canEdit: boolean;
}) {
  const capacity = constitution(c).matrices.Nexo + 1;
  const { used, unknown } = compositionUsage(c);
  const [plan, setPlan] = useState<CompositionPlan>([0, 0, 0]);
  const planned = compositionPlanSpaces(plan);
  const total = used + planned;
  const free = capacity - total;
  const available = unknown === 0 ? capacity - used : 0;
  const symbols = ["fio", "malha", "dobra"] as const;
  const slots = INTENSITIES.flatMap((label, index) =>
    Array.from({ length: plan[index] }, (_, item) =>
      Array.from({ length: index + 1 }, (_, unit) => ({ key: label + item + "-" + unit, kind: index + 1, first: unit === 0, last: unit === index })),
    ).flat(),
  );
  const [recordId, setRecordId] = useState("");
  const [target, setTarget] = useState("");
  const [extra, setExtra] = useState(0);
  const candidates = c.records.filter(r => r.kind === "Trama" || r.kind === "Fragmento" || r.kind === "Selo");
  const selected = candidates.find(r => r.id === recordId);
  const spaces = selected?.kind === "Trama" ? intensitySpaces(selected) : extra;
  const duplicated = selected ? hasRegisteredContinuity(c, selected.id, target) : false;
  const dispersed = selected && fragmentIntegrity(selected)?.current === 0;
  const instantaneous = selected?.kind === "Trama" && selected.fields.Duração?.startsWith("Instantânea");
  const canRegister = canEdit && c.ready && selected && target.trim() && !duplicated && !dispersed && spaces !== null && spaces !== undefined &&
    used + spaces <= capacity && unknown === 0 && (c.activeExpressions?.length ?? 0) < 100 &&
    !instantaneous;
  function register() {
    if (!canRegister || !selected || spaces === null || spaces === undefined) return;
    const rawSustain = selected.fields.Sustentação;
    const sustainPE = selected.kind === "Trama" && /^\d+$/.test(rawSustain ?? "") ? Number(rawSustain) : 0;
    onChange({ ...c, activeExpressions: [...(c.activeExpressions ?? []), {
      id: uid(), recordIds: [selected.id], name: selected.name, target: target.trim(),
      state: "Em curso", composition: spaces, sustainPE, sustainPI: 0,
      lastWindow: "", signature: selected.fields.Assinatura ?? "", reflux: selected.fields.Refluxo ?? "",
      exit: selected.fields.Relaxamento || "Liberar quando a continuidade terminar, for interrompida ou fixada externamente.",
      paidConsequences: [],
    }] });
    if (spaces >= 1 && spaces <= 3) {
      setPlan(previous => changeCompositionPlan(previous, (spaces - 1) as 0 | 1 | 2, -1, available));
    }
    setTarget("");
  }
  return <>
    <div className="tdv-compose" data-overflow={total > capacity}>
      <div className="tdv-compose-options" role="group" aria-label="Combinar intensidades">
        {INTENSITIES.map((label, i) => {
          const cost = i + 1, index = i as 0 | 1 | 2;
          return <div className="tdv-compose-card" key={label} data-intensity={cost} data-selected={plan[index] > 0}>
            <div className="tdv-compose-choice">
              <span className="tdv-compose-knot" aria-hidden="true"><i className="tdv-official-sign" style={{maskImage:`url(/icons/fio-mestre/${symbols[index]}.svg)`}} /></span>
              <div><strong>{label}</strong><span className="tdv-compose-cost">{cost} {cost === 1 ? "espaço" : "espaços"} por unidade</span></div>
            </div>
            <div className="tdv-compose-stepper">
              <button type="button" aria-label={`Remover ${label}`} disabled={plan[index] === 0}
                onClick={() => setPlan(previous => changeCompositionPlan(previous, index, -1, available))}>−</button>
              <span className="tdv-compose-count" aria-label={`Quantidade de ${label}`}>{plan[index]}</span>
              <button type="button" aria-label={`Adicionar ${label}`} disabled={unknown > 0 || free < cost}
                onClick={() => setPlan(previous => changeCompositionPlan(previous, index, 1, available))}>+</button>
            </div>
            <small className="tdv-compose-subtotal">{plan[index] * cost} {plan[index] * cost === 1 ? "espaço" : "espaços"}</small>
          </div>;
        })}
      </div>
      <div className="tdv-compose-summary">
        <output aria-live="polite">
          <strong className="tdv-compose-capacity-label">Composição de Nexo</strong>
          <span className="tdv-compose-reading"><b>{total}</b><span> / {capacity} espaços</span></span>
          <span className="tdv-compose-weave" aria-hidden="true">
            {Array.from({length:capacity}, (_, i) => {
              const slot = slots[i - used];
              return <i key={i} data-used={i < used} data-intensity={slot?.kind} data-start={slot?.first} data-end={slot?.last} />;
            })}
          </span>
          <span className="tdv-compose-breakdown"><span><b data-occupied>{used}</b> em curso</span><span><b data-planned>{planned}</b> planejados</span></span>
          <small>{unknown ? `${unknown} ocupações antigas a revisar.` : free < 0 ? `${-free} acima da capacidade · remova uma unidade.` : free === 0 ? "Composição completa" : `${free} ${free === 1 ? "espaço livre" : "espaços livres"}`}</small>
        </output>
        <button type="button" className="tdv-compose-clear" disabled={planned === 0} onClick={() => setPlan([0,0,0])}>Limpar combinação</button>
      </div>
    </div>
    <p className="tdv-note">Combine intensidades livremente. A seleção é um planejamento, não uma ativação. As continuidades reconhecidas na mesa ocupam espaço até serem encerradas ou fixadas externamente.</p>
    <TdvAction title="Registrar continuidade" disabled={!canEdit || !c.ready || !candidates.length}>
      <label className="tdv-field">Escolher pelo nome<select className="tadeon-dossier-field" value={recordId} onChange={e=>{setRecordId(e.target.value);setExtra(0);}}>
        <option value="">Selecione</option>{candidates.map(r=><option key={r.id} value={r.id}>{r.name} · {r.kind}</option>)}
      </select></label>
      <TdvField label="Alvo e continuidade reconhecidos pela mesa" value={target} onChange={setTarget} />
      {selected?.kind !== "Trama" && <TdvNumber label="Espaços ocupados pela propriedade independente (0 se apenas condutor ou autônomo)" value={extra} min={0} max={3} onChange={setExtra} />}
      <p role="status">{spaces === null ? "Defina a Intensidade no registro da Trama." : `Ocupação após registro: ${used+(spaces??0)}/${capacity}.`}</p>
      {instantaneous && <p>Uma Trama instantânea não permanece em curso.</p>}
      {duplicated && <p role="status">Este padrão já está em curso sobre o mesmo alvo.</p>}
      {dispersed && <p role="status">O padrão deste Fragmento está disperso.</p>}
      {unknown > 0 && <p>Revise a ocupação dos registros antigos em Continuidade antes de adicionar outro.</p>}
      {selected?.kind === "Trama" && <p>Registre aqui apenas padrões sob controle pessoal. Tramas autônomas ou já Fixadas não ocupam Composição pessoal.</p>}
      <p className="tdv-note">Somente registra a continuidade já estabelecida. Não rola dados, paga ativação ou resolve efeitos.</p>
      <Button disabled={!canRegister} onClick={register}>Confirmar ocupação</Button>
    </TdvAction>
  </>;
}
