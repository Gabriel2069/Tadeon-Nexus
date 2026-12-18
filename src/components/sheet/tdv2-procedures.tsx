import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Shield } from "lucide-react";
import { compositionUsage, intensitySpaces } from "@/lib/tdv2-manual";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { BOND_GRADES, uid, constitution, type TdvCharacter, type TdvRecord } from "@/lib/tdv2";
import {
  configureGuard,
  activateLink,
  recordOutcome,
  incorporateLavor,
  lavorIncorporated,
  expressDirectly,
  resolveExpressionTest,
  sustainExpression,
  relaxExpression,
  applyReflux,
  triggerPreparation,
  repairEquipment,
  updateReputation,
  VERTENTES,
  REPUTATION_WEIGHT,
  type ExpressionUse,
} from "@/lib/tdv2-play";
import { TdvAction, TdvDisclosure, TdvField, TdvSelect, TdvNumber, TdvCheck } from "./tdv2-fields";
import { TdvTestPanel } from "./tdv2-test-panel";
type Props = { character: TdvCharacter; onChange: (c: TdvCharacter) => void; canEdit: boolean };
function commit(onChange: Props["onChange"], action: () => TdvCharacter) {
  try {
    onChange(action());
    toast.success("Registrado na continuidade da personagem.");
  } catch (e) {
    toast.error((e as Error).message);
  }
}
export function TdvGuard({ character: c, onChange, canEdit }: Props) {
  const [open, setOpen] = useState(false);
  const [g, setG] = useState({
    ...c.guard,
    protection: c.guard.protection ?? 0,
    protectionSource: c.guard.protectionSource ?? "",
    totalCover: c.guard.totalCover ?? "",
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (value)
          setG({
            ...c.guard,
            protection: c.guard.protection ?? 0,
            protectionSource: c.guard.protectionSource ?? "",
            totalCover: c.guard.totalCover ?? "",
          });
        setOpen(value);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="tdv-guard-command">
          Proteção e cobertura
        </Button>
      </DialogTrigger>
      <DialogContent className="tdv-operation-dialog tdv-protection-dialog">
        <DialogHeader>
          <DialogTitle>
            <Shield aria-hidden="true" />
            Proteção e cobertura
          </DialogTitle>
          <DialogDescription>Posição, escudo e abordagens impedidas.</DialogDescription>
        </DialogHeader>
        <div className="tdv-guard-preview" data-broken={g.broken} data-cover={Boolean(g.totalCover.trim())}>
          <Shield aria-hidden="true" />
          <div><small>Proteção contextual</small><strong>{g.broken ? "Guarda quebrada" : g.totalCover.trim() ? "Cobertura total" : "+" + g.protection}</strong><span>{g.modifier ? `Modificação extraordinária: ${g.modifier > 0 ? "+" : ""}${g.modifier}` : "Sem modificação extraordinária"}</span></div>
        </div>
        <fieldset className="tdv-guard-options" disabled={!canEdit}>
          <legend>Proteção ordinária combinada</legend>
          <div>{([["0","Sem proteção"],["1","Parcial / escudo"],["2","Dominante"]] as const).map(([value,label]) => <button key={value} type="button" aria-pressed={g.protection===Number(value)} onClick={()=>setG({...g,protection:Number(value)})}><Shield aria-hidden="true"/><strong>+{value}</strong><small>{label}</small></button>)}</div>
        </fieldset>
        <div className="tdv-grid">
          <TdvField
            label="Escudo ou cobertura efetivamente interposta"
            value={g.protectionSource}
            onChange={(protectionSource) => setG({ ...g, protectionSource })}
            disabled={!canEdit}
          />
          <TdvField
            label="Cobertura total e abordagens que impede"
            value={g.totalCover}
            onChange={(totalCover) => setG({ ...g, totalCover })}
            disabled={!canEdit}
          />
          <TdvNumber
            label="Modificação extraordinária expressa"
            value={g.modifier}
            min={-100}
            max={100}
            onChange={(modifier) => setG({ ...g, modifier })}
            disabled={!canEdit}
          />
          <TdvField
            label="Regra da modificação extraordinária"
            value={g.source}
            onChange={(source) => setG({ ...g, source })}
            disabled={!canEdit}
          />
        </div>
        <TdvCheck
          label="Guarda quebrada ou ausente"
          value={g.broken}
          onChange={(broken) => setG({ ...g, broken })}
          disabled={!canEdit}
        />
        <p className="tdv-note">
          Proteção parcial ou escudo: +1. Cobertura dominante estável: +2. A soma ordinária para em
          +2; cobertura total impede a abordagem incompatível. A proteção contextual não muda as
          demais Defesas.
        </p>
        <Button
          disabled={!canEdit}
          onClick={() => {
            try {
              onChange(
                configureGuard(
                  c,
                  g.protection,
                  g.protectionSource,
                  g.totalCover,
                  g.modifier,
                  g.source,
                  g.broken,
                ),
              );
              setOpen(false);
            } catch (e) {
              toast.error((e as Error).message);
            }
          }}
        >
          Aplicar proteção declarada
        </Button>
      </DialogContent>
    </Dialog>
  );
}
export function TdvLinkUse({
  character: c,
  linkId,
  onChange,
  canEdit,
}: Props & { linkId: string }) {
  const [mode, setMode] = useState("Abrir"),
    [effect, setEffect] = useState(""),
    [contribution, setContribution] = useState("");
  const [face, setFace] = useState<number | null>(null);
  if (c.foundation?.revision === "TDV-2026-11-23") {
    const link = c.face.links.find(item => item.id === linkId)!;
    const grade = link.grade ?? BOND_GRADES.findIndex(state => state === link.state);
    const die = grade > 0 ? 2 + grade * 2 : 0;
    const approach = mode === "Abrir" ? "Favorecer" : mode;
    const value = approach === "Exigir" ? die : face && face <= die ? face : null;
    const lowers = approach === "Exigir" || (approach === "Cobrar" && value !== null && value % 2 === 1);
    return <TdvDisclosure initiallyOpen={false}><summary>Mobilizar vínculo</summary>
      <p>Use um Vínculo por teste. Cada relação pode ser mobilizada uma vez por rodada.</p>
      <div className="tdv-bond-modes" role="group" aria-label="Modo de mobilização">
        {["Favorecer","Cobrar","Exigir"].map(m => <button type="button" aria-pressed={m === approach}
          key={m} onClick={() => { setMode(m); setFace(null); }}>{m}</button>)}
      </div>
      <p>{approach === "Favorecer" ? "Benefício direto ao relacionado. O grau se conserva." :
        approach === "Cobrar" ? "Benefício próprio. Uma face ímpar reduz o grau." : "Use a face máxima. O grau cai em um."}</p>
      {die > 0 && approach !== "Exigir" && <div className="tdv-bond-faces" role="group" aria-label="Face do dado de Vínculo">
        {Array.from({length:die}, (_,i) => i+1).map(n => <button type="button" key={n} aria-pressed={face === n}
          onClick={() => setFace(n)}>{n}</button>)}</div>}
      <output aria-live="polite">{die === 0 ? "Sem Dado de Vínculo" : value === null ? "Escolha a face obtida no dado." :
        `+${value} ao teste · ${lowers ? "perda de um grau" : "grau preservado"}`}</output>
      {die > 0 && lowers && <Button variant="outline" disabled={!canEdit || !c.ready}
        onClick={() => {
          onChange({...c, face: {...c.face, links: c.face.links.map(item => item.id === linkId
            ? {...item, grade: grade - 1, state: BOND_GRADES[grade - 1]} : item)}});
          setFace(null); setMode("Abrir");
        }}>Aplicar perda de um grau</Button>}
    </TdvDisclosure>;
  }
  return (
    <TdvAction title="Mobilizar vínculo">
      <TdvSelect
        label="Modo do Vínculo"
        value={mode}
        options={c.foundation ? ["Abrir", "Sustentar", "Exigir"] : ["Abrir", "Sustentar", "Cobrar"]}
        onChange={setMode}
        disabled={!canEdit}
      />
      <TdvField
        label="Mudança concreta permitida pela relação"
        value={effect}
        onChange={setEffect}
        disabled={!canEdit}
      />
      <TdvField
        label="Participação, risco e reciprocidade"
        value={contribution}
        onChange={setContribution}
        disabled={!canEdit}
      />
      <Button
        disabled={!canEdit || !c.ready}
        onClick={() =>
          commit(onChange, () =>
            activateLink(
              c,
              linkId,
              mode as "Abrir" | "Sustentar" | "Cobrar" | "Exigir",
              effect,
              contribution,
            ),
          )
        }
      >
        Registrar uso do Vínculo
      </Button>
    </TdvAction>
  );
}
export function TdvOutcome({ character: c, onChange, canEdit }: Props) {
  const [id, setId] = useState(""),
    [o, setO] = useState({
      principal: "",
      opening: "",
      trace: "",
      devolution: "",
      permanence: "",
      redobra: "",
      support: "",
    });
  const tests = c.scene.tests ?? [],
    test = tests.find((t) => t.id === id) ?? tests.at(-1);
  if (!test) return null;
  return (
    <TdvDisclosure initiallyOpen={false}>
      <summary>Da resolução ao Resto</summary>
      <div className="tdv-field">
        <label className="tadeon-dossier-label" htmlFor="tdv-outcome-test">
          Teste da cena
        </label>
        <select
          className="tadeon-dossier-field"
          id="tdv-outcome-test"
          value={test.id}
          onChange={(e) => setId(e.target.value)}
          data-view-control
        >
          {tests.map((t) => (
            <option key={t.id} value={t.id}>
              {t.intention} · {t.prumo}+{t.tento}/{t.dt}
            </option>
          ))}
        </select>
      </div>
      <div className="tdv-grid">
        {(
          [
            ["principal", "Consequência principal"],
            ["opening", "Abertura no êxito ou Fresta na falha"],
            ["trace", "Rastro"],
            ["devolution", "Devolução"],
            ["permanence", "Permanência ou incorporação"],
            ["redobra", "Redobra do Resto"],
            ["support", "Outra continuidade que sustenta a Redobra"],
          ] as const
        ).map(([key, label]) => (
          <TdvField
            key={key}
            label={label}
            value={o[key]}
            onChange={(v) => setO({ ...o, [key]: v })}
            disabled={!canEdit}
          />
        ))}
      </div>
      <p className="tdv-note">
        Redobra reorienta o que permanece. Não repete os dados, não devolve custos nem transforma a
        falha em êxito.
      </p>
      <Button
        disabled={!canEdit}
        onClick={() => commit(onChange, () => recordOutcome(c, test.id, o))}
      >
        Incorporar Resto do teste
      </Button>
    </TdvDisclosure>
  );
}
export function TdvRecordActions({
  character: c,
  record: r,
  onChange,
  canEdit,
}: Props & { record: TdvRecord }) {
  const [reason, setReason] = useState(""),
    [cost, setCost] = useState(4),
    [functionRestored, setFunction] = useState(""),
    [signature, setSignature] = useState(""),
    [weight, setWeight] = useState(0),
    [consumed, setConsumed] = useState(true);
  if (c.foundation?.revision === "TDV-2026-11-23" && (r.kind === "Lavor" || r.kind === "Fragmento")) return null;
  if (!["Lavor", "Preparo", "Arma", "Equipamento", "Fragmento", "Reputação"].includes(r.kind))
    return null;
  return (
    <TdvAction
      title={
        r.kind === "Lavor"
          ? "Incorporar prática com PU"
          : r.kind === "Reputação"
            ? "Reconhecimento nesta rede"
            : r.kind === "Preparo"
              ? "Acionar o Preparo"
              : "Integridade e reparo"
      }
    >
      {r.kind === "Lavor" ? (
        <>
          <p>
            {lavorIncorporated(c, r)
              ? "Prática incorporada no percurso."
              : "Rascunho: a aquisição precisa de incorporação e PU disponíveis."}
          </p>
          <TdvSelect
            label={`Custo do Lavor · ${constitution(c).pu} PU disponíveis`}
            value={String(cost)}
            options={["4", "6"]}
            onChange={(v) => setCost(Number(v))}
            disabled={!canEdit}
          />
        </>
      ) : null}
      <TdvField
        label={
          r.kind === "Lavor"
            ? "Incorporação ficcional da prática"
            : r.kind === "Preparo"
              ? "Gatilho ocorrido e mudança efetiva"
              : r.kind === "Reputação"
                ? "Acontecimento reconhecido pela rede"
                : "Reparo material realizado"
        }
        value={reason}
        onChange={setReason}
        disabled={!canEdit}
      />
      {r.kind === "Reputação" && (
        <TdvSelect
          label="Peso do reconhecimento"
          value={REPUTATION_WEIGHT[weight]}
          options={REPUTATION_WEIGHT}
          onChange={(v) =>
            setWeight(REPUTATION_WEIGHT.indexOf(v as (typeof REPUTATION_WEIGHT)[number]))
          }
          disabled={!canEdit}
        />
      )}
      {r.kind === "Preparo" && (
        <TdvCheck
          label="O uso consome este Preparo"
          value={consumed}
          onChange={setConsumed}
          disabled={!canEdit}
        />
      )}
      {["Arma", "Equipamento", "Fragmento"].includes(r.kind) && (
        <>
          <TdvField
            label="Função efetivamente reconstituída"
            value={functionRestored}
            onChange={setFunction}
            disabled={!canEdit}
          />
          <TdvField
            label="Assinatura após o reparo"
            value={signature}
            onChange={setSignature}
            disabled={!canEdit}
          />
          <p className="tdv-note">
            Recompor matéria não reconstitui automaticamente função ou Assinatura. Integridade é
            Apto, Danificado ou Inutilizado.
          </p>
        </>
      )}
      <Button
        disabled={
          !canEdit ||
          !c.ready ||
          (r.kind === "Lavor" && (lavorIncorporated(c, r) || constitution(c).pu < cost))
        }
        onClick={() =>
          commit(onChange, () =>
            r.kind === "Lavor"
              ? incorporateLavor(c, r.id, cost as 4 | 6, reason)
              : r.kind === "Preparo"
                ? triggerPreparation(c, r.id, reason, consumed)
                : r.kind === "Reputação"
                  ? updateReputation(c, r.id, weight, reason)
                  : repairEquipment(c, r.id, reason, functionRestored, signature),
          )
        }
      >
        Confirmar{" "}
        {r.kind === "Lavor"
          ? "incorporação"
          : r.kind === "Preparo"
            ? "acionamento"
            : r.kind === "Reputação"
              ? "reconhecimento"
              : "reparo"}
      </Button>
    </TdvAction>
  );
}
export function TdvExpressionUse({
  character: c,
  onChange,
  canEdit,
  initialRecordId,
}: Props & { initialRecordId?: string }) {
  const [s, setS] = useState<ExpressionUse>({
    eventId: uid(),
    recordIds: initialRecordId ? [initialRecordId] : [],
    intention: "",
    target: "",
    contributions: initialRecordId ? [""] : [],
    vertentes: initialRecordId
      ? [c.records.find((record) => record.id === initialRecordId)?.fields.Vertente ?? ""]
      : [],
    pe: 0,
    pi: 0,
    priceSource: initialRecordId
      ? (c.records.find((record) => record.id === initialRecordId)?.fields["Preço/limite"] ?? "")
      : "",
    limitsAcknowledged: false,
    sustain: false,
    sustainPE: 0,
    sustainPI: 0,
    exit: "",
  });
  const [risky, setRisky] = useState(false);
  const [moreChoices, setMoreChoices] = useState(!initialRecordId);
  const choices = c.records.filter((r) => ["Lavor", "Trama", "Fragmento", "Selo"].includes(r.kind));
  const next = (value: TdvCharacter) => {
    onChange(value);
    setS({ ...s, eventId: uid() });
  };
  return (
    <>
      {choices.length ? (
        <TdvDisclosure initiallyOpen={true}>
          <summary>Preparar uma expressão ou Costura</summary>
          {initialRecordId && (
            <div className="tdv-expression-reading">
              <small>Gatilho</small>
              <p>
                {c.records.find((record) => record.id === initialRecordId)?.fields.Gatilho ||
                  "Conforme a prática escolhida"}
              </p>
              <p>{c.records.find((record) => record.id === initialRecordId)?.fields.Expressão}</p>
              <Button variant="ghost" onClick={() => setMoreChoices((value) => !value)}>
                {moreChoices ? "Recolher práticas" : "Costurar com outra prática"}
              </Button>
            </div>
          )}
          {moreChoices && (
            <div className="tdv-expression-choices">
              {choices.map((r) => (
                <label
                  className="tdv-expression-choice"
                  key={r.id}
                  data-selected={s.recordIds.includes(r.id)}
                >
                  <input
                    type="checkbox"
                    aria-label={`${r.kind}: ${r.name || "Sem nome"}`}
                    checked={s.recordIds.includes(r.id)}
                    disabled={!canEdit}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      const ids = checked
                        ? [...s.recordIds, r.id]
                        : s.recordIds.filter((id) => id !== r.id);
                      setS({
                        ...s,
                        recordIds: ids,
                        contributions: ids.map(
                          (id) => s.contributions[s.recordIds.indexOf(id)] ?? "",
                        ),
                        vertentes: ids.map(
                          (id) =>
                            s.vertentes[s.recordIds.indexOf(id)] ??
                            c.records.find((x) => x.id === id)?.fields.Vertente ??
                            "",
                        ),
                      });
                    }}
                  />
                  <strong>{r.name || r.kind}</strong>
                  <small>
                    {r.kind} ·{" "}
                    {r.fields["Preço/limite"] || r.fields["Custo PE"] || r.fields.Gatilho}
                  </small>
                  <span aria-hidden="true">{s.recordIds.includes(r.id) ? "✓" : "+"}</span>
                </label>
              ))}
            </div>
          )}
          <div className="tdv-expression-operation">
            <TdvField
              label="Intenção única da expressão"
              short
              value={s.intention}
              onChange={(intention) => setS({ ...s, intention })}
              disabled={!canEdit}
            />
            <TdvField
              label="Alvo e acesso concreto"
              short
              value={s.target}
              onChange={(target) => setS({ ...s, target })}
              disabled={!canEdit}
            />
            <TdvField
              label="Preços, gatilhos, Puxagem e limites declarados"
              value={s.priceSource}
              onChange={(priceSource) => setS({ ...s, priceSource })}
              disabled={!canEdit}
            />
            <TdvNumber
              label="Custo declarado em PE"
              value={s.pe}
              onChange={(pe) => setS({ ...s, pe })}
              disabled={!canEdit}
            />
            <TdvNumber
              label="Custo declarado em PI"
              value={s.pi}
              onChange={(pi) => setS({ ...s, pi })}
              disabled={!canEdit}
            />
          </div>
          {s.recordIds.length > 1 &&
            s.recordIds.map((id, index) => (
              <div className="tdv-grid" key={id}>
                <TdvField
                  label={`Contribuição de ${choices.find((r) => r.id === id)?.name}`}
                  value={s.contributions[index] ?? ""}
                  onChange={(v) =>
                    setS({
                      ...s,
                      contributions: s.recordIds.map((_, i) =>
                        i === index ? v : (s.contributions[i] ?? ""),
                      ),
                    })
                  }
                  disabled={!canEdit}
                />
                <TdvSelect
                  label={`Vertente da contribuição ${index + 1}`}
                  value={s.vertentes[index] ?? ""}
                  options={["", ...VERTENTES]}
                  onChange={(v) =>
                    setS({
                      ...s,
                      vertentes: s.recordIds.map((_, i) =>
                        i === index ? v : (s.vertentes[i] ?? ""),
                      ),
                    })
                  }
                  disabled={!canEdit}
                />
              </div>
            ))}
          <div className="tdv-expression-budget" aria-live="polite">
            <span>
              Após o preço: <strong>{c.resources.pe - s.pe}</strong> PE
            </span>
            <span>
              <strong>{c.resources.pi - s.pi}</strong> PI
            </span>
          </div>
          <details className="tdv-disclosure">
            <summary>Relacionar Puxagem anterior, se houver</summary>{" "}
            <TdvField
              label="Identificador da Puxagem original, se houver"
              value={s.pullEventId ?? ""}
              onChange={(pullEventId) =>
                setS({ ...s, pullEventId: pullEventId.trim() || undefined })
              }
              disabled={!canEdit}
              short
            />
          </details>
          <TdvCheck
            label="Gatilhos válidos e preços de todas as práticas conferidos"
            value={s.limitsAcknowledged}
            onChange={(limitsAcknowledged) => setS({ ...s, limitsAcknowledged })}
            disabled={!canEdit}
          />
          <TdvCheck
            label="A expressão permanece sustentada"
            value={s.sustain}
            onChange={(sustain) => setS({ ...s, sustain })}
            disabled={!canEdit}
          />
          {s.sustain && (
            <div className="tdv-grid">
              <TdvNumber
                label="PE por janela de sustentação"
                value={s.sustainPE}
                onChange={(sustainPE) => setS({ ...s, sustainPE })}
                disabled={!canEdit}
              />
              <TdvNumber
                label="PI por janela de sustentação"
                value={s.sustainPI}
                onChange={(sustainPI) => setS({ ...s, sustainPI })}
                disabled={!canEdit}
              />
              <TdvField
                label="Condição de término, Fixação ou Relaxamento"
                value={s.exit}
                onChange={(exit) => setS({ ...s, exit })}
                disabled={!canEdit}
              />
            </div>
          )}
          <TdvCheck
            label="Há risco ou oposição: usar o Motor de dois Fios"
            value={risky}
            onChange={setRisky}
            disabled={!canEdit}
          />
          {risky ? (
            <TdvTestPanel
              character={c}
              onChange={next}
              canEdit={canEdit && c.ready}
              intention={s.intention}
              declaredCosts={{ eventId: s.eventId, source: s.priceSource, pe: s.pe, pi: s.pi }}
              resolver={(request) =>
                resolveExpressionTest(c, s, {
                  ...request,
                  context: { ...request.context!, intention: s.intention },
                })
              }
            />
          ) : (
            <Button
              disabled={
                !canEdit ||
                !c.ready ||
                !s.recordIds.length ||
                !s.intention.trim() ||
                !s.target.trim() ||
                !s.priceSource.trim() ||
                !s.limitsAcknowledged ||
                s.pe > c.resources.pe ||
                s.pi > c.resources.pi
              }
              onClick={() => commit(next, () => expressDirectly(c, s))}
            >
              Expressar pela ficção e pagar custos
            </Button>
          )}
          <details className="tdv-disclosure">
            <summary>Consultar limites da expressão</summary>{" "}
            <p className="tdv-note">
              Aproximação, Tração, Tecitura, Expressão e Relaxamento são movimentos conceituais. Não
              exigem cinco ações ou cinco rolagens. Puxagem e Tecitura permanecem distintas; a mesma
              consequência não deve ser cobrada novamente como Refluxo.
            </p>
          </details>
        </TdvDisclosure>
      ) : (
        <p className="tdv-note">
          Adicione Lavores, Tramas, Fragmentos ou Selos ao repertório para usar expressões. Lavores
          precisam de incorporação em PU antes do uso.
        </p>
      )}
    </>
  );
}
export function TdvActiveExpressions({ character: c, onChange, canEdit }: Props) {
  const current = (c.activeExpressions ?? []).filter((a) =>
      ["Sustentada", "Em curso"].includes(a.state),
    ),
    ended = (c.activeExpressions ?? []).filter(
      (a) => !["Sustentada", "Em curso"].includes(a.state),
    );
  if (!current.length && !ended.length) return null;
  const view = (a: NonNullable<TdvCharacter["activeExpressions"]>[number]) => (
    <TdvActiveUse key={a.id} character={c} id={a.id} onChange={onChange} canEdit={canEdit} />
  );
  return (
    <div className="tdv-active-expressions">
      {current.length > 0 && (
        <>
          <h3>Em curso</h3>
          {current.map(view)}
        </>
      )}
      {ended.length > 0 && (
        <details className="tdv-disclosure">
          <summary>Expressões encerradas · {ended.length}</summary>
          {ended.map(view)}
        </details>
      )}
    </div>
  );
}
function TdvActiveUse({ character: c, id, onChange, canEdit }: Props & { id: string }) {
  const a = c.activeExpressions!.find((e) => e.id === id)!,
    [window, setWindow] = useState(""),
    [reason, setReason] = useState(""),
    [pe, setPe] = useState(0),
    [pi, setPi] = useState(0),
    [effect, setEffect] = useState(""),
    [event, setEvent] = useState(""),
    [composition, setComposition] = useState(a.composition ?? compositionUsage({ ...c, activeExpressions: [a] }).used);
  const minimumComposition = a.recordIds.reduce((sum, recordId) => {
    const record = c.records.find(r => r.id === recordId);
    return sum + (record ? intensitySpaces(record) ?? 0 : 0);
  }, 0);
  const active = ["Sustentada", "Em curso"].includes(a.state);
  return (
    <TdvDisclosure initiallyOpen={false}>
      <summary>
        {a.name} · {a.state}
      </summary>
      <p>
        {a.target} · sustentação {a.sustainPE} PE / {a.sustainPI} PI · {a.exit}
      </p>
      {c.foundation?.revision === "TDV-2026-11-23" && active && a.recordIds.some(recordId => c.records.some(r => r.id === recordId && ["Trama", "Fragmento", "Selo"].includes(r.kind))) && <div className="tdv-actions">
        <TdvNumber label="Ocupação de Composição reconhecida" value={composition} min={0} max={6} onChange={setComposition} disabled={!canEdit} />
        <Button variant="outline" disabled={!canEdit} onClick={() => {
          const without = { ...c, activeExpressions: c.activeExpressions?.filter(e => e.id !== id) };
          if (composition < minimumComposition) {
            toast.error("Respeite a Intensidade das Tramas mantidas pessoalmente."); return;
          }
          if (compositionUsage(without).used + composition > constitution(c).matrices.Nexo + 1) {
            toast.error("Ocupação excede a capacidade permanente."); return;
          }
          onChange({ ...c, activeExpressions: c.activeExpressions?.map(e => e.id === id ? { ...e, composition } : e) });
        }}>Confirmar ocupação</Button>
      </div>}
      <TdvField
        label="Nova janela de sustentação"
        value={window}
        onChange={setWindow}
        disabled={!canEdit}
      />
      <TdvField
        label="Continuidade que sustenta ou encerra a expressão"
        value={reason}
        onChange={setReason}
        disabled={!canEdit}
      />
      <div className="tdv-actions">
        <Button
          disabled={!canEdit || !active}
          onClick={() => commit(onChange, () => sustainExpression(c, id, window, reason))}
        >
          Sustentar nesta janela
        </Button>
        <Button
          variant="outline"
          disabled={!canEdit || !active}
          onClick={() => commit(onChange, () => relaxExpression(c, id, reason))}
        >
          Relaxar
        </Button>
        <Button
          variant="outline"
          disabled={!canEdit || !active}
          onClick={() => commit(onChange, () => relaxExpression(c, id, reason, true))}
        >
          Interromper
        </Button>
      </div>
      <TdvDisclosure initiallyOpen={false}>
        <summary>Refluxo concreto</summary>
        <TdvField
          label="Identificador do acontecimento de Refluxo"
          value={event}
          onChange={setEvent}
          disabled={!canEdit}
        />
        <TdvField
          label="Consequência específica do Refluxo"
          value={effect}
          onChange={setEffect}
          disabled={!canEdit}
        />
        <div className="tdv-grid">
          <TdvNumber
            label="PE do Refluxo expresso"
            value={pe}
            onChange={setPe}
            disabled={!canEdit}
          />
          <TdvNumber
            label="PI do Refluxo expresso"
            value={pi}
            onChange={setPi}
            disabled={!canEdit}
          />
        </div>
        <Button
          disabled={!canEdit}
          onClick={() =>
            commit(onChange, () =>
              applyReflux(c, id, { id: event, source: reason, pe, pi }, effect),
            )
          }
        >
          Registrar Refluxo sem cobrança repetida
        </Button>
      </TdvDisclosure>
    </TdvDisclosure>
  );
}

