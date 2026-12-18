import { operationSchema } from "./tdv2-operations";
import { z } from "zod";
import { POSITIONS, uid, isSuccumbing, type TdvCharacter } from "./tdv2";
const text = z.string().max(12000);
export const tdvMasterSchema = z.object({
  version: z.literal(2),
  title: text,
  objective: text,
  oppositionGoal: text,
  endCondition: text,
  position: text,
  urgency: text,
  rest: text,
  round: z.number().int().min(1),
  phase: z.enum(["Abertura", "Suporte", "Intervenção", "Fechamento"]).optional(),
  pressures: z
    .array(
      z.object({
        id: z.string(),
        name: text,
        value: z.number().int().min(0).max(4),
        cause: text,
        rupture: text,
        history: z.array(text).max(200),
      }),
    )
    .max(100),
  participants: z
    .array(
      z.object({
        id: z.string(),
        sheetId: z.string(),
        name: text,
        cadence: z.number().int().min(0).max(5),
        actionStage: z.enum(["Suporte", "Intervenção"]).optional(),
        intention: text.optional(),
        score: z.number().int().nullable(),
        impulses: z.number().int().min(0).max(2),
        response: z.boolean(),
        position: z.enum(POSITIONS),
        maxImpulses: z.number().int().min(0).max(2).optional(),
        ordinaryResponse: z.boolean().optional(),
      }),
    )
    .max(100),
  opposition: z
    .array(
      z.object({
        id: z.string(),
        kind: z.enum(["Figurante", "Adversário", "Ameaça"]),
        name: text,
        magnitude: z.number().int().min(0).max(4),
        fields: z.record(z.string(), text),
      }),
    )
    .max(200),
  investigation: z.object({
    question: text,
    hypothesis: text,
    contradiction: text,
    intervention: text,
    clues: z
      .array(
        z.object({
          id: z.string(),
          name: text,
          content: text,
          fundamental: z.boolean(),
          deep: z.boolean(),
          revealed: z.boolean(),
          relations: text,
        }),
      )
      .max(200),
  }),
  seals: z
    .array(z.object({ id: z.string(), name: text, fields: z.record(z.string(), text) }))
    .max(100),
  notes: text,
  operations: z.array(operationSchema).max(50).optional(),
  tabletopSceneId: z.string().uuid().or(z.literal("")).optional(),
});
export type TdvMasterState = z.infer<typeof tdvMasterSchema>;
export function newTdvMaster(): TdvMasterState {
  return {
    version: 2,
    title: "",
    objective: "",
    oppositionGoal: "",
    endCondition: "",
    position: "",
    urgency: "",
    rest: "",
    round: 1,
    pressures: [],
    participants: [],
    opposition: [],
    investigation: { question: "", hypothesis: "", contradiction: "", intervention: "", clues: [] },
    seals: [],
    notes: "",
  };
}
export function pressureChange(
  state: TdvMasterState,
  id: string,
  delta: number,
  cause: string,
): TdvMasterState {
  if (!cause.trim())
    throw new Error(
      "Toda alteração de Pressão precisa de um acontecimento ou intervenção registrados.",
    );
  return {
    ...state,
    pressures: state.pressures.map((p) =>
      p.id === id
        ? {
            ...p,
            value: Math.max(0, Math.min(4, p.value + Math.trunc(delta))),
            cause,
            history: [
              ...p.history,
              `${p.value} → ${Math.max(0, Math.min(4, p.value + Math.trunc(delta)))}: ${cause}`,
            ].slice(-200),
          }
        : p,
    ),
  };
}
// Extremos restrict ordinary actions; exceptional permissions remain a narrative decision.
export function ordinaryRoundEconomy(c: TdvCharacter) {
  if (c.critical === "Morta" || c.conditions.some((condition) => condition.name === "Cessação"))
    return { maxImpulses: 0, ordinaryResponse: false };
  if (isSuccumbing(c)) return { maxImpulses: 1, ordinaryResponse: false };
  return { maxImpulses: 2, ordinaryResponse: true };
}
type Participant = TdvMasterState["participants"][number];
export function reconcileParticipantEconomy(p: Participant, c?: TdvCharacter): Participant {
  if (!c) return p;
  const economy = ordinaryRoundEconomy(c);
  const previousMax = p.maxImpulses ?? 2;
  const maxImpulses = Math.min(previousMax, economy.maxImpulses);
  const used = Math.max(0, previousMax - p.impulses);
  const ordinaryResponse = (p.ordinaryResponse ?? true) && economy.ordinaryResponse;
  return {
    ...p, maxImpulses, ordinaryResponse,
    impulses: Math.min(p.impulses, Math.max(0, maxImpulses - used)),
    response: p.response && ordinaryResponse,
  };
}
export function spendImpulse(state: TdvMasterState, id: string, cost: 1 | 2, c?: TdvCharacter): TdvMasterState {
  return {
    ...state,
    participants: state.participants.map((original) => {
      if (original.id !== id) return original;
      const p = reconcileParticipantEconomy(original, c);
      if (state.phase && state.phase !== p.actionStage)
        throw new Error("Aguarde a etapa declarada para usar Impulsos.");
      if (p.impulses < cost) throw new Error("Impulsos insuficientes nesta rodada.");
      return { ...p, impulses: p.impulses - cost };
    }),
  };
}
export function spendResponse(state: TdvMasterState, id: string, c?: TdvCharacter): TdvMasterState {
  return {
    ...state,
    participants: state.participants.map((original) => {
      if (original.id !== id) return original;
      const p = reconcileParticipantEconomy(original, c);
      if (p.ordinaryResponse === false) throw new Error("Sem Resposta ordinária disponível.");
      if (!p.response) throw new Error("A Resposta da rodada já foi utilizada.");
      return { ...p, response: false };
    }),
  };
}
export function nextRound(
  state: TdvMasterState,
  sheets: { id: string; tdv2_data: TdvCharacter }[] = [],
  phased = Boolean(state.phase),
): TdvMasterState {
  return {
    ...state,
    round: state.round + 1,
    ...(phased ? { phase: "Abertura" as const } : {}),
    participants: state.participants.map((p) => {
      const sheet = sheets.find((s) => s.id === p.sheetId),
        economy = sheet ? ordinaryRoundEconomy(sheet.tdv2_data) : { maxImpulses: p.maxImpulses ?? 2, ordinaryResponse: p.ordinaryResponse ?? true };
      return {
        ...p,
        ...(phased ? { actionStage: undefined, intention: undefined, score: null } : {}),
        ...economy,
        impulses: economy.maxImpulses,
        response: economy.ordinaryResponse,
      };
    }),
  };
}
export function advancePhase(state: TdvMasterState): TdvMasterState {
  if (
    state.phase === "Abertura" &&
    state.participants.some((p) => p.actionStage && !p.intention?.trim())
  )
    throw new Error("Declare a intenção dos participantes que vão atuar.");
  if (state.phase === "Abertura") return { ...state, phase: "Suporte" };
  if (state.phase === "Suporte")
    return {
      ...state,
      phase: "Intervenção",
      participants: state.participants.map((p) => ({ ...p, score: null })),
    };
  if (state.phase === "Intervenção")
    return {
      ...state,
      phase: "Fechamento",
      participants: state.participants.map((p) => ({ ...p, impulses: 0, score: null })),
    };
  throw new Error("Abra uma nova rodada.");
}
export function orderInitiative(state: TdvMasterState): TdvMasterState {
  return {
    ...state,
    participants: state.participants
      .map((p, index) => ({ p, index }))
      .sort(
        (a, b) =>
          (b.p.score ?? -1) - (a.p.score ?? -1) || b.p.cadence - a.p.cadence || a.index - b.index,
      )
      .map((x) => x.p),
  };
}
export const OPPOSITION_FIELDS = [
  "Intenção",
  "Capacidade relevante",
  "Ação característica",
  "Fios da intervenção",
  "Defesa pertinente",
  "Guarda",
  "Vitalidade se relevante",
  "Inteireza se relevante",
  "Esforço se relevante",
  "Posição",
  "Consequência típica",
  "Dependência/vulnerabilidade",
  "Costura de capacidades",
  "Condição de término",
  "Notas privadas",
];
export function newOpposition(
  kind: "Figurante" | "Adversário" | "Ameaça",
): TdvMasterState["opposition"][number] {
  return {
    id: uid(),
    kind,
    name: "",
    magnitude: 0,
    fields: Object.fromEntries(OPPOSITION_FIELDS.map((k) => [k, ""])),
  };
}
