import { FioIcon } from "./fio-icon";
import { Sparkles } from "lucide-react";
import { TdvEffectEditor, TdvEffectBadges, type TdvEffectControls } from "./tdv2-effects-menu";
import { TdvDie } from "./tdv2-emblem";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DICE } from "@/lib/tdv2";

// A departing selector must not return focus over a selector the player just opened.
function preserveNextPopupFocus(event: Event) {
  const next = document.activeElement?.closest(
    '[data-slot="popover-content"][data-state="open"], [data-slot="dialog-content"][data-state="open"], [data-trigger-slot="popover-trigger"][data-state="open"]',
  );
  if (
    next &&
    next !== event.target &&
    !(event.target instanceof Element && event.target.contains(next))
  )
    event.preventDefault();
}
export const ALINHAVO_STATES = [
  "Comum",
  "Iniciado",
  "Praticado",
  "Profissional",
  "Especialista",
] as const;
export const MATRIX_CATEGORIES = [
  "0 · Limitado",
  "I",
  "II",
  "III",
  "IV",
  "V · Transcendente",
] as const;

/** One flat competence scale; visual positions do not create skill families. */
export function TdvCompetency({
  name,
  grade,
  matrix = false,
  shaken = false,
  disabled = false,
  creation = false,
  onRoll,
  onDevelop,
  effects = [],
  choiceAllowed,
  allocationHint,
  onAdvance,
  onReverse,
  advanceCost,
  availablePU = 0,
  canReverse = false,
  familiar = false,
  incidence = false,
  ceiling,
  nexoSteps = 0,
  onNexo,
  temporaryEffects = [],
  onAddEffect,
  onRemoveEffect,
}: TdvEffectControls & {
  familiar?: boolean;
  incidence?: boolean;
  ceiling?: number;
  nexoSteps?: number;
  onNexo?: () => void;
  name: string;
  grade: number;
  matrix?: boolean;
  shaken?: boolean;
  disabled?: boolean;
  creation?: boolean;
  onChange?: (grade: number) => void;
  onRoll?: () => void;
  onDevelop?: () => void;
  effects?: { name: string; kind: string }[];
  choiceAllowed?: (grade: number) => boolean;
  allocationHint?: string;
  onAdvance?: () => void;
  onReverse?: () => void;
  advanceCost?: number;
  availablePU?: number;
  canReverse?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const state = matrix
    ? `Categoria ${MATRIX_CATEGORIES[grade]}`
    : `Grau ${grade} · ${ALINHAVO_STATES[grade]}`;
  const die = `d${DICE[grade]}`;
  const blocked = effects.some((effect) => effect.kind === "Impedimento");
  const face = (
    <span className="tdv-capability-die">
      <TdvDie sides={DICE[grade]} />
    </span>
  );
  return (
    <article
      className={`tdv-competency${matrix ? " tdv-matrix" : ""}`}
      data-capability={name}
      data-grade={grade}
      data-incidence={incidence || undefined}
      data-shaken={shaken || undefined}
      data-affected={effects.length > 0 || undefined}
    >
      <h3>
        {matrix && <FioIcon name={name} />}
        {name}
        {incidence && <span className="tdv-incidence-mark tdv-official-sign" role="img" aria-label="Incidência de Atrito" title="Incidência de Atrito" style={{maskImage:"url(/icons/fio-mestre/ruptura.svg)"}} />}
        {familiar && (
          <Sparkles className="tdv-familiarity-mark" role="img" aria-label="Familiaridade">
            <title>Familiaridade de formação, sem bônus mecânico</title>
          </Sparkles>
        )}
      </h3>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            className="tdv-competency__die"
            aria-label={`${creation ? "Distribuir" : "Consultar"} ${name} · ${state} · ${die}`}
          >
            {face}
            <TdvEffectBadges name={name} effects={temporaryEffects} />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          onCloseAutoFocus={preserveNextPopupFocus}
          className="tdv-capability-popup"
          aria-label={`Capacidade ${name}`}
          data-capability={name}
          data-kind={matrix ? "matrix" : "skill"}
        >
          <header>
            <small>{matrix ? "Matriz · Prumo" : "Alinhavo · Tento"}</small>
            <h3>{matrix && <FioIcon name={name} />}{name}</h3>
            <span className="tdv-popup-die">
              <TdvDie sides={DICE[grade]} />
            </span>
          </header>
          <div className="tdv-capability-status">
            <strong>{state}{shaken ? " · Abalada nesta cena" : ""}</strong>
            <div className="tdv-competency__scale" aria-hidden="true">{Array.from({length:matrix ? 6 : 5}, (_, n) => <i key={n} data-filled={n <= grade} data-current={n === grade} />)}</div>
            {incidence && <small>Incidência de Atrito</small>}
          </div>
          {effects.map((effect, i) => (
            <p className="tdv-capability-effect" key={i}>
              {effect.kind} · {effect.name}
            </p>
          ))}
          <TdvEffectEditor
            name={name}
            effects={temporaryEffects}
            disabled={disabled}
            onAdd={onAddEffect}
            onRemove={onRemoveEffect}
          />
          <div className="tdv-capability-advance">
            <Button
              variant="ghost"
              aria-label={`Reverter ${name}`}
              disabled={disabled || !canReverse}
              title={canReverse ? "Correção pelo mestre" : "Somente o mestre pode regredir"}
              onClick={() => {
                onReverse?.();
                setOpen(false);
              }}
            >
              −
            </Button>
            <div>
              <strong>
                {grade >= (ceiling ?? (matrix ? 5 : 4))
                  ? grade >= (matrix ? 5 : 4)
                    ? "Escala concluída"
                    : "Limite deste patamar"
                  : `d${DICE[grade]} → d${DICE[grade + 1]}`}
              </strong>
              <small>
                {creation ? allocationHint : grade >= (ceiling ?? (matrix ? 5 : 4))
                  ? `Saldo ${availablePU} PU`
                  : `${advanceCost ?? 0} PU · saldo ${availablePU} PU`}
              </small>
            </div>
            <Button
              variant="outline"
              aria-label={`Avançar ${name}`}
              disabled={
                disabled ||
                grade >= (ceiling ?? (matrix ? 5 : 4)) ||
                (!creation && availablePU < (advanceCost ?? 0)) ||
                (creation && choiceAllowed ? !choiceAllowed(grade + 1) : false)
              }
              onClick={() => {
                if (matrix && grade === 4 && !creation) onDevelop?.();
                else onAdvance?.();
                setOpen(false);
              }}
            >
              +
            </Button>
          </div>
          {!creation && !matrix && nexoSteps > 0 && (
            <Button
              disabled={disabled || grade >= (ceiling ?? 4)}
              onClick={() => {
                onNexo?.();
                setOpen(false);
              }}
            >
              Aplicar Passada de Nexo · {nexoSteps} disponíveis
            </Button>
          )}
          {!creation && onRoll && (
            <Button
              variant="ghost"
              disabled={disabled || blocked}
              onClick={() => {
                setOpen(false);
                onRoll?.();
              }}
            >
              Dados opcionais
            </Button>
          )}
        </PopoverContent>
      </Popover>
      <div className="tdv-competency__scale" aria-hidden="true">
        {Array.from({ length: matrix ? 6 : 5 }, (_, value) => (
          <i key={value} data-filled={value <= grade} data-current={value === grade} />
        ))}
      </div>
      <p>
        {state}
        {effects.length > 0 ? ` · ${blocked ? "Impedida" : "Desproveito"}` : ""}
        {shaken ? " · Abalada" : ""}
      </p>
    </article>
  );
}

export function TdvDevelopment({
  percent,
  available,
  spent,
  milestonePU = 2, history = [],
}: {
  history?: { event: string; incorporation: string }[];
  percent: number;
  available: number;
  spent: number;
  milestonePU?: number;
}) {
  const [inspected, setInspected] = useState<number | null>(null);
  const current = percent / 5;
  const mark = inspected ?? current;
  const past = mark > 0 && mark <= current ? history[mark - 1] : undefined;
  const band =
    milestonePU >= 3
      ? percent < 20
        ? "Práticas fundamentais"
        : percent < 40
          ? "Especialização"
          : percent < 60
            ? "Costuras complexas"
            : percent < 80
              ? "Manifestações extraordinárias"
              : percent < 100
                ? "Capacidades transcendentes"
                : "Conclusão excepcional"
      : percent < 25
        ? "Práticas fundamentais"
        : percent < 50
          ? "Práticas especializadas"
          : percent < 75
            ? "Combinações e transformação"
            : percent < 100
              ? "Domínio excepcional"
              : "Integração da trajetória";
  return (
    <div className="tdv-development-instrument" data-consolidated={milestonePU === 4}>
      {milestonePU === 4 ? (
        <>
          <div className="tdv-development-orbit">
            <div className="tdv-development-ring" style={{ background: `conic-gradient(from 0deg, #e0be83 0%, #bca0df ${percent}%, #d6bc8923 ${percent}%, #d6bc8923 100%)` }}>
              <div>
                <small><FioIcon name="Marco" />Marco {current}</small>
                <strong>{percent}<small>%</small></strong>
                <span>Patamar {Math.floor(current / 4)}</span>
              </div>
            </div>
          </div>
          <div className="tdv-development-budget">
            <div><span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/fio.svg)"}} aria-hidden="true" /><small>PU disponíveis</small><strong>{available}</strong></div>
            <div><span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/dobra.svg)"}} aria-hidden="true" /><small>PU investidos</small><strong>{spent}</strong></div>
            <div><span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/malha.svg)"}} aria-hidden="true" /><small>Orçamento acumulado</small><strong>{available + spent}</strong></div>
          </div>
        </>
      ) : <div className="tdv-development-instrument__reading">
        <strong>
          {percent}
          <small>%</small>
        </strong>
        <span>
          {milestonePU === 4 ? `Patamar ${Math.floor(percent / 20)}` : band}
          <small><FioIcon name="Marco" />{percent / 5} de 20 Marcos</small>
        </span>
        <div>
          <strong>{available}</strong>
          <span>
            PU disponíveis<small>{spent} investidos</small>
          </span>
        </div>
      </div>}
      {milestonePU === 4 ? <>
        <div className="tdv-path-weave" role="group" aria-label="Consultar um Marco da trajetória">
          {Array.from({length:5}, (_, band) => <div key={band}>
            <small>Patamar {band + 1} · {band*4 + 1} a {(band+1)*4}</small>
            <div>{Array.from({length:4}, (_, pos) => {
              const n = band*4 + pos+1;
              return <button type="button" key={n} aria-label={`Consultar Marco ${n}`}
                aria-pressed={mark === n} data-past={n <= current} data-gate={n % 4 === 0} data-current={n === current}
                onClick={() => setInspected(n)}>{n}</button>;
            })}</div>
          </div>)}
        </div>
        <output className="tdv-marco-reading" aria-live="polite"><FioIcon name={mark % 4 === 0 && mark > 0 ? "Patamar" : "Marco"}/>
          <div><small>{mark === current ? "Marco atual" : mark < current ? "Marco alcançado" : "Marco futuro"}</small>
          <strong>{past?.event ?? (mark === 0 ? "Criação da personagem" : "Marco " + mark)}</strong>
          <p>{past?.incorporation || (mark === 0 ? "Fundação" : mark === 4 ? "Abre Desdobramento" : mark === 12 ? "Abre Culminância" : "Patamar " + Math.floor(mark/4))}</p></div>
          <b>{mark === 0 ? 10 : mark % 4 === 0 ? "+6" : "+4"} PU</b>
        </output>
      </> : <>      <div
        className="tdv-development-track"
        role="progressbar"
        aria-label="Desenvolvimento"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        {Array.from({ length: 20 }, (_, i) => (
          <i key={i} data-reached={i < percent / 5} />
        ))}
      </div>
      <div className="tdv-development-landmarks" aria-hidden="true">
        {(milestonePU === 4 ? [0,20,40,60,80,100] : [0,25,50,75,100]).map(n=><span key={n}>{n}%</span>)}
      </div>
</>}
      <p>
        {milestonePU === 4 ? "Caderno de novembro · 10 PU na criação, 4 por Marco e mais 2 por novo Patamar." : `Marcos de 5% · ${milestonePU} PU por Marco.`} A faixa orienta o desenvolvimento; não acrescenta
        bônus aos testes.
      </p>
    </div>
  );
}

export { TdvResourceActions } from "./tdv2-resource-menu";
