import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TdvAction, TdvField, TdvNumber } from "./tdv2-fields";
import { constitution, uid, type TdvCharacter } from "@/lib/tdv2";
import { compositionUsage, intensitySpaces, fragmentIntegrity, hasRegisteredContinuity, INTENSITIES } from "@/lib/tdv2-manual";

export function TdvManualComposition({ character: c, onChange, canEdit }: {
  character: TdvCharacter; onChange: (next: TdvCharacter) => void; canEdit: boolean;
}) {
  const capacity = constitution(c).matrices.Nexo + 1;
  const { used, unknown } = compositionUsage(c);
  const [intensity, setIntensity] = useState(1);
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
    setTarget("");
  }
  return <>
    <div className="tdv-compose" data-overflow={used + intensity > capacity}>
      <div role="group" aria-label="Prévia de Intensidade">
        {INTENSITIES.map((label, i) => <button type="button" key={label} aria-label={label}
          aria-pressed={intensity === i+1} data-exceeds={used+i+1 > capacity} onClick={() => setIntensity(i+1)}>
          <span className="tdv-compose-knot" aria-hidden="true"><i className="tdv-official-sign" style={{maskImage:`url(/icons/fio-mestre/${["fio","malha","dobra"][i]}.svg)`}} /></span>
          <strong>{label}</strong><span className="tdv-compose-cost">{i+1} {i === 0 ? "espaço" : "espaços"}</span>
        </button>)}
      </div>
      <output aria-live="polite">
        <strong className="tdv-compose-capacity-label">Ocupação atual de Nexo</strong>
        <span className="tdv-compose-reading"><b>{used}</b><span> / {capacity} espaços</span></span>
        <span className="tdv-compose-weave" aria-hidden="true">{Array.from({length:capacity},(_,i) => <i key={i} data-used={i<used} />)}</span>
        <small>{unknown ? `${unknown} ocupações antigas a revisar.` : used > capacity ? "Libere ocupações excedentes." : `${capacity-used} livres · prévia: ${used+intensity}/${capacity}`}</small>
      </output>
    </div>
    <p className="tdv-note">A prévia não ocupa espaços. Registre apenas padrões realmente em curso na mesa. Relaxar, interromper ou fixar externamente libera a ocupação.</p>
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
