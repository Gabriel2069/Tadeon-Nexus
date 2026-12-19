import { changeCrisis, conditionExtremeState, enterConditionExtreme, exitConditionExtreme, NOVEMBER_REVISION, CONDITION_BRANCHES, CONDITION_EXTREMES, type GradedConditionBranch, type TdvCharacter } from "@/lib/tdv2";
import { toast } from "sonner";
const GRADED_BRANCHES = Object.keys(CONDITION_EXTREMES) as GradedConditionBranch[];

/** Same explicit controls in the risk panel and the condition popup. */
export function TdvExtremeControls({ character: c, branch, canEdit, canMark, onChange }: {
  character: TdvCharacter; branch: GradedConditionBranch; canEdit: boolean; canMark: boolean;
  onChange: (c: TdvCharacter) => void;
}) {
  const state = conditionExtremeState(c, branch);
  const { spec, entered, recovered, marks, terminal } = state;
  const run = (operation: () => TdvCharacter) => {
    try { onChange(operation()); } catch (e) { toast.error((e as Error).message); }
  };
  if (state.extreme && recovered && !terminal) return (
    <div className="tdv-extreme-action">
      <button type="button" disabled={!canEdit} onClick={() => run(() => exitConditionExtreme(c, branch))}>Sair do extremo</button>
      <small>Retorna ao grau III · Marcas preservadas</small>
    </div>
  );
  if (!entered) return (
    <div className="tdv-extreme-action">
      <button type="button" disabled={!canEdit || !state.canEnter}
        onClick={() => run(() => enterConditionExtreme(c, branch))}>Entrar no extremo</button>
      <small>{terminal ? "Desfecho extraordinário" : recovered ? "Disponível com a reserva zerada" : branch === "Corporal" ? "Reconhecer ameaça real à vida" : "Reconhecer a ruptura do funcionamento"}</small>
    </div>
  );
  return (
    <div className="tdv-extreme-marks" role="group" aria-label={"Marcas de " + spec.name}>
      {[1,2,3].map(value => <button type="button" key={value} aria-label={spec.name + ": " + value + " de 3"}
        disabled={!canMark || terminal || value > marks + 1} aria-pressed={marks >= value}
        title="Agravamento real reconhecido; no Colapso, exige sua consumação."
        onClick={() => run(() => changeCrisis(c, spec.kind, marks === value ? value - 1 : value))}>
        <i aria-hidden="true" />
      </button>)}
    </div>
  );
}
export function TdvCrisisTrackers({
  character: c,
  onChange,
  canEdit,
  canMark = canEdit,
}: {
  character: TdvCharacter;
  onChange: (c: TdvCharacter) => void;
  canEdit: boolean;
  canMark?: boolean;
}) {
  if (c.foundation?.revision === NOVEMBER_REVISION) {
    const entries = GRADED_BRANCHES.map(branch => ({ branch, state: conditionExtremeState(c, branch) }))
      .filter(({ state }) => !!state.extreme || state.canEnter || (!!state.candidate && (state.candidate.grade === 3 || !state.recovered)) || state.marks > 0);
    if (!entries.length) return null;
    return <div className="tdv-crisis-trackers" aria-label="Acompanhamento de risco">
      {entries.map(({ branch, state }) => <div key={branch} data-crisis={state.spec.resource} data-stage={state.marks}>
        <span>{state.entered ? state.spec.name : state.candidate ? CONDITION_BRANCHES[branch][2] : state.spec.name}
          <em>{state.marks} / 3 Marcas</em>
          <small>{state.terminal ? "Desfecho extraordinário" : state.extreme && state.recovered ? "Reserva recuperada" : state.entered ? "Extremo reconhecido" : state.candidate ? "Grau III · entrada no extremo" : "Marcas anteriores"}</small>
        </span>
        {state.candidate && <TdvExtremeControls character={c} branch={branch} canEdit={canEdit} canMark={canMark} onChange={onChange} />}
      </div>)}
    </div>;
  }
  const entries = (
    [
      ["dying", "Morrendo", "pv"],
      ["collapse", "Colapsando", "pi"],
      ...(c.foundation ? ([["surrender", "Sucumbindo", "pe"]] as const) : []),
    ] as const
  ).filter(
    ([kind, , key]) =>
      (c.resources[key] === 0 && (key !== "pv" || c.foundation?.revision !== "TDV-2026-11-23" || c.conditions.some(i => i.name === "Morrendo"))) ||
      (c.crisisMarks?.[kind] ?? 0) > 0 ||
      (key === "pv" && c.critical !== "Ativa" && c.foundation?.revision !== "TDV-2026-11-23") ||
      (key === "pi" && c.conditions.some((item) => item.id === "tdv-zero-pi")),
  );
  if (!entries.length) return null;
  return (
    <div className="tdv-crisis-trackers" aria-label="Acompanhamento de risco">
      {entries.map(([kind, label, key]) => (
        <div key={kind} data-crisis={key} data-stage={c.crisisMarks?.[kind] ?? 0}>
          <span>
            {c.foundation && kind === "dying" && !c.conditions.some((i) => i.name === "Morrendo")
              ? "Vitalidade zerada"
              : label}
            <em>{c.crisisMarks?.[kind] ?? 0} / 3</em>
            <small>
              {key === "pv"
                ? c.conditions.some((i) => i.name === "Morrendo")
                  ? "Ameaça real à vida"
                  : c.foundation
                    ? "Sem ameaça à vida reconhecida"
                    : c.critical
                : key === "pi"
                  ? "Marcas de Colapso"
                  : "Vestígio · Ruptura · Cessação"}
            </small>
          </span>
          <div>
            {[1, 2, 3].map((value) => (
              <button
                type="button"
                key={value}
                disabled={
                  !canEdit ||
                  Boolean(
                    c.foundation &&
                    (value > (c.crisisMarks?.[kind] ?? 0) + 1 ||
                      (kind === "dying" && !c.conditions.some((i) => i.name === "Morrendo"))),
                  )
                }
                aria-label={`${label}: ${value} de 3`}
                aria-pressed={(c.crisisMarks?.[kind] ?? 0) >= value}
                title={
                  c.foundation
                    ? "Avançar exige agravamento real reconhecido pelo Mestre; no Colapso, a Marca exige sua consumação. Nenhuma Marca é automática por rodada."
                    : "Marcador manual de risco; a consequência é definida pela situação."
                }
                onClick={() => {
                  try {
                    onChange(
                      changeCrisis(
                        c,
                        kind,
                        (c.crisisMarks?.[kind] ?? 0) === value ? value - 1 : value,
                      ),
                    );
                  } catch (e) {
                    toast.error((e as Error).message);
                  }
                }}
              >
                <i aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
