import { useRef, useState } from "react";
import { Plus, Check } from "lucide-react";
import { FioIcon } from "./fio-icon";
import { TdvExtremeControls } from "./tdv2-crisis-trackers";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TdvField, TdvChoices, TdvSelect } from "./tdv2-fields";
import {
  MATRICES,
  ALINHAVOS,
  CONDITION_BRANCHES,
  NOVEMBER_REVISION,
  conditionImpact,
  conditionExtremeState,
  ordinaryConditionGrade,
  declareConditionImpact,
  uid,
  type TdvCharacter,
} from "@/lib/tdv2";
type Condition = TdvCharacter["conditions"][number];
type Branch = NonNullable<Condition["branch"]>;
const BRANCHES = ["Corporal", "Mental", "Volicional", "Situacional"] as const;
const ORDINARY = ["Corporal", "Mental", "Volicional"] as const;
const EXTREMES = { Corporal: "Morrendo", Mental: "Colapsando", Volicional: "Sucumbindo" } as const;
const GRADE_LABELS = ["I", "II", "III"] as const;
const BRANCH_RESOURCE = { Corporal: "Vitalidade", Mental: "Inteireza", Volicional: "Esforço", Situacional: "Situação concreta" } as const;
const BRANCH_NOTE = ["Interferência", "Restrição", "Comprometimento severo"] as const;
const EXTREME_REFERENCE = {
  Corporal: "Morrendo exige ameaça real à vida. Estabilize ou interrompa a fonte perigosa; não gere Marcas pelo simples decorrer de rodadas.",
  Mental: "Colapsando compromete a continuidade pessoal. A Marca depende da consumação do Colapso, não apenas de PI zerada.",
  Volicional: "Sucumbindo limita o funcionamento ordinário a um Impulso, sem Resposta comum independente ou custos ordinários de PE. Marcas exigem agravamento real.",
} as const;
function reading(item: Condition): { branch: Branch; level: string; grade?: number; extreme: boolean } {
  for (const branch of ORDINARY) {
    if (item.name === EXTREMES[branch]) return { branch, level: "Extremo", extreme: true };
    const index = (CONDITION_BRANCHES[branch] as readonly string[]).indexOf(item.name);
    if (index >= 0) return { branch, level: `Grau ${GRADE_LABELS[index]}`, grade: index + 1, extreme: false };
  }
  // A reserva zerada não equivale automaticamente a Morrendo.
  if (item.name === "Incapacitada" && item.id === "tdv-zero-pv")
    return { branch: "Corporal", level: "Reserva zerada", extreme: false };
  const branch = item.branch ?? "Situacional";
  const grade = branch !== "Situacional" ? item.grade : undefined;
  return { branch, level: grade ? `Grau ${GRADE_LABELS[grade - 1]}` : branch === "Situacional" ? "Sem grau universal" : "Grau a definir", grade, extreme: false };
}
function BranchSign({ branch }: { branch: Branch }) {
  return branch === "Situacional" ? <span className="tdv-official-sign tdv-condition-situation-sign" style={{maskImage:"url(/icons/fio-mestre/malha.svg)"}} aria-hidden="true" /> : <FioIcon name={BRANCH_RESOURCE[branch]} />;
}

export function TdvConditions({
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
  const [open, setOpen] = useState<string | null>(null),
    [editing, setEditing] = useState(false),
    [draft, setDraft] = useState<Condition | null>(null),
    [branchPreview, setBranchPreview] = useState<Branch | null>(null);
  const structured = c.foundation?.revision === NOVEMBER_REVISION;
  const [pending, setPending] = useState<Partial<Record<string, "Desproveito" | "Impedimento">>>(
    {},
  );
  const addRef = useRef<HTMLButtonElement>(null);
  const update = (id: string, patch: Partial<Condition>) => {
    if (draft?.id === id) setDraft({ ...draft, ...patch });
    else
      onChange({
        ...c,
        conditions: c.conditions.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      });
  };
  return (
    <div id="tdv-condicoes" className="tdv-condition-ribbon" aria-label="Condições ativas">
      {!c.conditions.length && !draft && (
        <span className="tdv-condition-clear">
          <Check aria-hidden="true" />
          Sem condições ativas
        </span>
      )}
      {[...c.conditions, ...(draft ? [draft] : [])].map((item, index) => {
        const impact = conditionImpact(item.effect),
          application = pending[item.id] ?? impact?.kind ?? "Descrição apenas",
          isDraft = draft?.id === item.id;
        const profile = reading(item);
        const branch = branchPreview ?? (item.name ? profile.branch : null);
        const extremeState = structured && profile.branch !== "Situacional" ? conditionExtremeState(c, profile.branch) : null;
        const locked = structured && (profile.extreme || item.id === "tdv-zero-pv" && c.resources.pv === 0);
        const entered = profile.extreme && extremeState?.entered;
        const progressGrade = profile.extreme || item.id === "tdv-zero-pv" && c.resources.pv === 0 ? 3 : profile.grade;
        const degreeLabel = profile.extreme && !entered ? "Grau III · entrada pendente" : profile.level;
        return (
          <Popover
            key={item.id}
            open={open === item.id}
            onOpenChange={(value) => {
              setOpen(value ? item.id : null);
              setEditing(!item.name);
              setBranchPreview(null);
              setPending((previous) => {
                const next = { ...previous };
                delete next[item.id];
                return next;
              });
              if (!value && isDraft) setDraft(null);
            }}
          >
            <PopoverTrigger asChild>
              <button type="button" className="tdv-condition-chip" data-intensity={item.intensity}
                data-branch={structured ? profile.branch : undefined} data-extreme={entered ? true : undefined}>
                {structured ? <span className="tdv-condition-chip-sign"><BranchSign branch={profile.branch} /></span> : <i aria-hidden="true" />}
                <strong>{item.name || "Nova condição"}</strong>
                <small>{structured ? `${profile.branch} · ${degreeLabel}` : impact ? `${impact.kind} · ${impact.target}` : item.intensity}</small>
              </button>
            </PopoverTrigger>
            <PopoverContent
              className="tdv-condition-popup"
              data-structured={structured || undefined} data-branch={structured ? profile.branch : undefined}
              aria-label={`Condição ${item.name || index + 1}`}
              onCloseAutoFocus={(event) => {
                if (isDraft) {
                  event.preventDefault();
                  addRef.current?.focus();
                }
              }}
            >
              <header>
                <small>{structured ? item.name ? `${profile.branch} · ${degreeLabel}` : "Caderno de Condições" : `${item.intensity} · condição ativa`}</small>
                <h3>{item.name || "O que mudou?"}</h3>
              </header>
              {structured && !editing && profile.branch !== "Situacional" && (progressGrade || item.id === "tdv-zero-pv") && (
                <>
                  <div className="tdv-condition-progress" role="group" aria-label={"Graus de " + profile.branch}>
                    {GRADE_LABELS.map((level, i) => <button type="button" key={level}
                      aria-label={"Grau " + level + " · " + CONDITION_BRANCHES[profile.branch as Exclude<Branch,"Situacional">][i]}
                      aria-pressed={!entered && i === (progressGrade ?? 0) - 1}
                      disabled={!canEdit || locked}
                      onClick={() => update(item.id, ordinaryConditionGrade(profile.branch as Exclude<Branch,"Situacional">, (i + 1) as 1|2|3))}>{level}</button>)}
                    <span data-current={!!entered} data-extreme="true">Extremo</span>
                  </div>
                  {(progressGrade === 3 || profile.extreme || item.id === "tdv-zero-pv" && c.resources.pv === 0) &&
                    <TdvExtremeControls character={c} branch={profile.branch} canEdit={canEdit} canMark={canMark} onChange={onChange} />}
                </>
              )}
              {structured && profile.extreme && profile.branch !== "Situacional" && <p className="tdv-condition-extreme-note">{EXTREME_REFERENCE[profile.branch]}</p>}
              {!editing ? (
                <>
                  {impact && (
                    <p className="tdv-condition-impact">
                      {impact.kind} em <strong>{impact.target}</strong>
                    </p>
                  )}
                  <p>
                    {impact?.description ||
                      item.effect ||
                      "Defina o efeito concreto desta condição."}
                  </p>
                  <dl>
                    <dt>Saída</dt>
                    <dd>{item.exit || "Ainda não estabelecida"}</dd>
                    {item.origin && (
                      <>
                        <dt>Origem</dt>
                        <dd>{item.origin}</dd>
                      </>
                    )}
                  </dl>
                  <div className="tdv-actions">
                    <Button
                      variant="ghost"
                      disabled={!canEdit}
                      onClick={() => setEditing(true)}
                    >
                      Ajustar condição
                    </Button>
                    {!(structured && profile.extreme) && <Button
                      disabled={
                        !canEdit ||
                        !item.exit.trim() ||
                        (item.id === "tdv-zero-pv" && c.resources.pv === 0) ||
                        (item.id === "tdv-zero-pi" && c.resources.pi === 0) ||
                        (item.id === "tdv-zero-pe" && c.resources.pe === 0)
                      }
                      onClick={() => {
                        onChange({
                          ...c,
                          ...(item.id === "tdv-zero-pv" &&
                          c.resources.pv > 0 &&
                          c.critical !== "Morta"
                            ? { critical: "Ativa" as const }
                            : {}),
                          conditions: c.conditions.filter((x) => x.id !== item.id),
                        });
                        setOpen(null);
                        addRef.current?.focus();
                      }}
                    >
                      Saída cumprida
                    </Button>}
                  </div>
                </>
              ) : (
                <div className="tdv-condition-editor">
                  {structured ? !locked && (
                    <div className="tdv-condition-picker">
                      <fieldset className="tdv-condition-branches">
                        <legend>Ramo da condição</legend>
                        {BRANCHES.map(value => <button type="button" key={value} data-branch={value}
                          aria-pressed={branch === value} disabled={!canEdit} onClick={() => setBranchPreview(value)}>
                          <BranchSign branch={value} />
                          <span><strong>{value}</strong><small>{BRANCH_RESOURCE[value]}</small></span>
                        </button>)}
                      </fieldset>
                      {branch && branch !== "Situacional" && (
                        <fieldset className="tdv-condition-ladder" data-branch={branch}>
                          <legend>Grau de {branch.toLocaleLowerCase("pt-BR")}</legend>
                          {CONDITION_BRANCHES[branch].map((name, i) => (
                            <button type="button" key={name} aria-pressed={item.name === name}
                              disabled={!canEdit} onClick={() => update(item.id, ordinaryConditionGrade(branch, (i + 1) as 1|2|3))}>
                              <span className="tdv-condition-degree">{GRADE_LABELS[i]}</span>
                              <span><strong>{name}</strong><small>{BRANCH_NOTE[i]}</small></span>
                              {item.name === name && <Check aria-hidden="true" />}
                            </button>
                          ))}
                        </fieldset>
                      )}
                      {branch === "Situacional" && (
                        <fieldset className="tdv-condition-situations" data-branch="Situacional">
                          <legend>Condição situacional</legend>
                          <div>{[...CONDITION_BRANCHES.Situacional.filter(name => name !== "Morrendo"), "Assombrado"].map(name => (
                            <button type="button" key={name} aria-pressed={item.name === name} disabled={!canEdit}
                              onClick={() => update(item.id, { name, branch: "Situacional", grade: undefined, ...(name === "Assombrado" ? { effect: "Interferência apenas nas intervenções que confrontam diretamente a Ameaça responsável. Registrar a presença e o Dado de Pavor na origem.", exit:"Ruptura do PC vinculado ou encerramento da confrontação com Amparo/recuperação pertinentes." } : {}) })}>{name}</button>
                          ))}</div>
                          <TdvField label={`Nome da condição ${index + 1}`} value={item.name} short disabled={!canEdit}
                            onChange={name => update(item.id, { name, branch: "Situacional", grade: undefined })} />
                        </fieldset>
                      )}
                      <p className="tdv-note">Graus não aplicam penalidades por si. Registre o efeito e a saída reconhecidos pela mesa.</p>
                    </div>
                  ) : c.foundation && (
                    <TdvSelect
                      label="Condição prevista"
                      value={item.name}
                      options={Object.values(CONDITION_BRANCHES).flat()}
                      disabled={!canEdit}
                      onChange={(name) => {
                        const branch = Object.keys(CONDITION_BRANCHES).find((k) =>
                          (
                            CONDITION_BRANCHES[
                              k as keyof typeof CONDITION_BRANCHES
                            ] as readonly string[]
                          ).includes(name),
                        ) as keyof typeof CONDITION_BRANCHES;
                        const index = (CONDITION_BRANCHES[branch] as readonly string[]).indexOf(
                          name,
                        );
                        update(item.id, {
                          name,
                          branch,
                          ...(branch !== "Situacional"
                            ? {
                                grade: index + 1,
                                intensity: (["Leve", "Grave", "Crítica"] as const)[index],
                              }
                            : { grade: undefined }),
                          ...(name === "Morrendo"
                            ? {
                                effect:
                                  "Ameaça real à vida; requer estabilização ou interrupção da fonte perigosa.",
                                exit: "Estabilização e cuidado pertinentes",
                              }
                            : {}),
                        });
                      }}
                    />
                  )}
                  {!structured && <><TdvField
                    label={`Nome da condição ${index + 1}`}
                    value={item.name}
                    short
                    disabled={!canEdit}
                    onChange={(name) => update(item.id, { name })}
                  />
                  <TdvChoices
                    label={`Intensidade da condição ${index + 1}`}
                    value={item.intensity}
                    options={["Leve", "Grave", "Crítica"]}
                    disabled={!canEdit}
                    onChange={(value) =>
                      update(item.id, { intensity: value as Condition["intensity"] })
                    }
                  />
                  </>}
                  <TdvField
                    label={`Efeito da condição ${index + 1}`}
                    value={impact?.description ?? item.effect}
                    disabled={!canEdit}
                    onChange={(effect) =>
                      update(item.id, {
                        effect: impact
                          ? declareConditionImpact(effect, impact.kind, impact.target)
                          : effect,
                      })
                    }
                  />
                  <TdvSelect
                    label="Aplicação na ficha"
                    value={application}
                    options={["Descrição apenas", "Desproveito", "Impedimento"]}
                    disabled={!canEdit}
                    onChange={(kind) => {
                      if (kind === "Descrição apenas") {
                        setPending((previous) => {
                          const next = { ...previous };
                          delete next[item.id];
                          return next;
                        });
                        update(item.id, {
                          effect: declareConditionImpact(item.effect, "Descrição apenas", ""),
                        });
                      } else {
                        const next = kind as "Desproveito" | "Impedimento";
                        setPending((previous) => ({ ...previous, [item.id]: next }));
                        if (impact)
                          update(item.id, {
                            effect: declareConditionImpact(item.effect, next, impact.target),
                          });
                      }
                    }}
                  />
                  {application !== "Descrição apenas" && (
                    <TdvSelect
                      label="Capacidade afetada"
                      value={impact?.target ?? "Escolha a capacidade"}
                      options={["Escolha a capacidade", ...MATRICES, ...ALINHAVOS]}
                      disabled={!canEdit}
                      onChange={(target) => {
                        if (target !== "Escolha a capacidade")
                          update(item.id, {
                            effect: declareConditionImpact(
                              item.effect,
                              application as "Desproveito" | "Impedimento",
                              target,
                            ),
                          });
                      }}
                    />
                  )}
                  <small className="tdv-note">
                    Vincule apenas efeitos que valem para todo uso da capacidade. Efeitos
                    situacionais ficam na descrição; gravidade não cria penalidade.
                  </small>
                  <TdvField
                    label={`Saída da condição ${index + 1}`}
                    value={item.exit}
                    disabled={!canEdit}
                    onChange={(exit) => update(item.id, { exit })}
                  />
                  <details className="tdv-disclosure">
                    <summary>Origem</summary>
                    <TdvField
                      label={`Origem da condição ${index + 1}`}
                      value={item.origin}
                      disabled={!canEdit}
                      onChange={(origin) => update(item.id, { origin })}
                    />
                  </details>
                  {isDraft ? (
                    <div className="tdv-actions">
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setDraft(null);
                          setOpen(null);
                          addRef.current?.focus();
                        }}
                      >
                        Cancelar
                      </Button>
                      <Button
                        disabled={!item.name.trim()}
                        onClick={() => {
                          onChange({ ...c, conditions: [...c.conditions, item] });
                          setDraft(null);
                          setEditing(false);
                          setOpen(null);
                        }}
                      >
                        Adicionar condição
                      </Button>
                    </div>
                  ) : (
                    <Button onClick={() => setEditing(false)}>Ver condição</Button>
                  )}
                </div>
              )}
            </PopoverContent>
          </Popover>
        );
      })}
      <Button
        ref={addRef}
        variant="ghost"
        className="tdv-condition-add"
        disabled={!canEdit || c.conditions.length >= 100}
        onClick={() => {
          const item: Condition = {
            id: uid(),
            name: "",
            origin: "",
            effect: "",
            exit: "",
            intensity: "Leve",
          };
          setBranchPreview(null);
          setDraft(item);
          setOpen(item.id);
          setEditing(true);
        }}
      >
        <Plus aria-hidden="true" />
        Condição
      </Button>
    </div>
  );
}
