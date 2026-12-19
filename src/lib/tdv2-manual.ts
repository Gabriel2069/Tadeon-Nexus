import { NOVEMBER_REVISION, uid, type TdvCharacter, type TdvRecord } from "./tdv2";

export const INTENSITIES = ["Repuxo", "Tração", "Estiramento"] as const;
export const FRAGMENT_MAX = { I: 3, II: 6, III: 10 } as const;
type Intensity = (typeof INTENSITIES)[number];
export type CompositionPlan = [number, number, number];

/** Planning is separate from recognised ongoing expressions and never changes the sheet. */
export function compositionPlanSpaces(plan: CompositionPlan) {
  return plan.reduce((total, count, index) => total + count * (index + 1), 0);
}
export function changeCompositionPlan(plan: CompositionPlan, index: 0 | 1 | 2, delta: -1 | 1, free: number): CompositionPlan {
  if (delta === -1 && plan[index] === 0) return plan;
  if (delta === 1 && compositionPlanSpaces(plan) + index + 1 > free) return plan;
  const next: CompositionPlan = [...plan];
  next[index] += delta;
  return next;
}


export function fragmentIntegrity(record: TdvRecord) {
  const category = record.fields.Categoria?.replace(/^Categoria\s+/i, "") as keyof typeof FRAGMENT_MAX;
  const max = Object.hasOwn(FRAGMENT_MAX, category) ? FRAGMENT_MAX[category] : undefined;
  if (record.kind !== "Fragmento" || !max) return null;
  const raw = record.fields.Integridade;
  const current = /^\d+$/.test(raw ?? "") && Number(raw) <= max ? Number(raw) : null;
  return { max, current };
}

export function changeFragmentIntegrity(record: TdvRecord, current: number): TdvRecord {
  const profile = fragmentIntegrity(record);
  if (!profile || !Number.isInteger(current) || current < 0 || current > profile.max)
    throw new Error("Integridade fora da Categoria do Fragmento.");
  if (profile.current === 0 && current > 0)
    throw new Error("Padrão disperso não pode ser restaurado por manutenção ordinária.");
  return { ...record, fields: { ...record.fields, Integridade: String(current), "Integridade máxima": String(profile.max) } };
}

export function intensitySpaces(record: TdvRecord): number | null {
  if (record.kind !== "Trama") return null;
  const index = INTENSITIES.indexOf(record.fields.Intensidade as Intensity);
  return index < 0 ? null : index + 1;
}

/** A second identical persistent pattern is not a new effect. */
export function hasRegisteredContinuity(character: TdvCharacter, recordId: string, target: string) {
  const key = target.trim().normalize("NFC").toLocaleLowerCase("pt-BR");
  return (character.activeExpressions ?? []).some(expression =>
    (expression.state === "Em curso" || expression.state === "Sustentada") &&
    expression.recordIds.includes(recordId) &&
    expression.target.trim().normalize("NFC").toLocaleLowerCase("pt-BR") === key,
  );
}

/** Only continuities actually declared by the table count. Old free-form records remain reviewable. */
export function compositionUsage(character: TdvCharacter) {
  let used = 0, unknown = 0;
  for (const expression of character.activeExpressions ?? []) {
    if (expression.state !== "Sustentada" && expression.state !== "Em curso") continue;
    if (expression.composition !== undefined) {
      used += expression.composition;
      continue;
    }
    for (const id of expression.recordIds) {
      const record = character.records.find((r) => r.id === id);
      if (!record) { unknown++; continue; }
      if (record.kind === "Trama") {
        const spaces = intensitySpaces(record);
        if (spaces === null) unknown++;
        else used += spaces;
      } else if (record.kind === "Fragmento" || record.kind === "Selo") unknown++;
    }
  }
  return { used, unknown };
}

/** Rules reference for access and discounts, not a roll or an automatic modifier. */
export function axialReference(equilibrium: number) {
  const magnitude = Math.abs(equilibrium);
  const congruent = equilibrium < 0 ? "Medo" : "Conhecimento";
  const opposite = equilibrium < 0 ? "Conhecimento" : "Medo";
  const notes: string[] = [];
  if (magnitude >= 3) notes.push(`Reconhecer Assinatura de ${congruent}: Proveito no Tento.`);
  if (magnitude >= 4) notes.push(`Tecitura de ${congruent}: Proveito no Tento.`);
  if (magnitude >= 5) notes.push(`Estiramento de ${opposite}: bloqueado.`);
  if (magnitude >= 6) notes.push(`Identificação e Tecitura de ${opposite}: Desproveito.`);
  if (magnitude >= 7) notes.push(`Primeira ativação congruente elegível da cena: desconto de ${magnitude >= 9 ? 2 : 1} PE, mínimo 1; não acumula com desconto de Fragmento.`);
  if (magnitude >= 8 && magnitude < 10) notes.push(`${magnitude >= 9 ? "Repuxo e Tração" : "Tração"} de ${opposite}: exigem suporte compatível.`);
  if (magnitude >= 10) notes.push(`Canalização direta de ${opposite}: bloqueada, salvo exceção extraordinária expressa.`);
  return notes;
}

/** VI.8: a Transcendente is a Lavor with a recognised transformation, not a PU purchase. */
export function isRecognizedTranscendent(record: TdvRecord) {
  return record.kind === "Lavor" && record.fields["Aquisição"] === "Transformação constitutiva" &&
    Boolean(record.fields["Origem e acontecimento"]?.trim() && record.fields["Requisitos"]?.trim() && record.fields["Expressão"]?.trim());
}
export function registerTranscendent(c: TdvCharacter, name: string, fields: Record<string,string>): TdvCharacter {
  if(c.foundation?.revision !== NOVEMBER_REVISION || !c.ready)
    throw new Error("Reconhecimento de Transcendente exige uma ficha do Caderno com criação concluída.");
  const trimmed = name.trim();
  if(!trimmed || !fields["Origem e acontecimento"]?.trim() || !fields["Requisitos"]?.trim() ||
    !fields["Expressão"]?.trim() || !fields["Vertente"]?.trim() || !fields["Preço/limite"]?.trim())
    throw new Error("Informe nome, transformação, requisito, Vertente, expressão e preço ou limite explícito.");
  if(c.records.length>=200) throw new Error("Repertório no limite.");
  if(c.records.some(r=>r.kind==="Lavor" && r.name.trim().toLocaleLowerCase("pt-BR")===trimmed.toLocaleLowerCase("pt-BR")))
    throw new Error("Este Lavor já consta do repertório.");
  return {...c,records:[...c.records,{id:uid(),kind:"Lavor",name:trimmed,fields:{...fields,"Aquisição":"Transformação constitutiva"}}]};
}
