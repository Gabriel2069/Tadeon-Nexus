import { describe, expect, it } from "vitest";
import { changeFragmentIntegrity, compositionUsage, fragmentIntegrity, intensitySpaces, axialReference, hasRegisteredContinuity } from "./tdv2-manual";
import { newTdvCharacter, NOVEMBER_REVISION, type TdvRecord, type TdvCharacter } from "./tdv2";
import tramas from "../data/tdv-tramas-v15.json";
import fragmentos from "../data/tdv-fragmentos-v15.json";
import arsenal from "../data/tdv-arsenal-v15.json";

describe("Caderno v1.5 · registros independentes de rolagem", () => {
  it("preserva todos os repertórios e identificadores oficiais", () => {
    expect(tramas).toHaveLength(160);
    expect(fragmentos).toHaveLength(85);
    expect(arsenal.items).toHaveLength(60);
    expect(new Set(tramas.map(x => x.id)).size).toBe(160);
    expect(new Set(fragmentos.map(x => x.id)).size).toBe(85);
  });
  it("registra Integridade sem restaurar padrão disperso", () => {
    const record: TdvRecord = { id: "f", name: "Fragmento", kind: "Fragmento", fields: { Categoria: "II", Integridade: "2" } };
    expect(fragmentIntegrity(record)).toEqual({ max: 6, current: 2 });
    expect(fragmentIntegrity(changeFragmentIntegrity(record, 3))?.current).toBe(3);
    const dispersed = changeFragmentIntegrity(record, 0);
    expect(() => changeFragmentIntegrity(dispersed, 1)).toThrow();
    expect(() => changeFragmentIntegrity(record, 7)).toThrow();
  });
  it("soma apenas padrões em curso, sem supor ocupação desconhecida", () => {
    const trama: TdvRecord = { id: "t", name: "Trama", kind: "Trama", fields: { Intensidade: "Tração" } };
    const fragment: TdvRecord = { id: "f", name: "Fragmento", kind: "Fragmento", fields: {} };
    const base = { id: "a", name: "Trama", recordIds: ["t"], target: "alvo", state: "Em curso", sustainPE: 0, sustainPI: 0, lastWindow: "", signature: "", reflux: "", exit: "", paidConsequences: [] } as const;
    const c: TdvCharacter = { ...newTdvCharacter("reference", NOVEMBER_REVISION), records: [trama, fragment], activeExpressions: [
      { ...base, recordIds: ["t"], paidConsequences: [] },
      { ...base, id: "b", recordIds: ["f"], paidConsequences: [] },
    ] };
    expect(intensitySpaces(trama)).toBe(2);
    expect(hasRegisteredContinuity(c, "t", " ALVO ")).toBe(true);
    expect(hasRegisteredContinuity(c, "t", "outro alvo")).toBe(false);
    expect(hasRegisteredContinuity({ ...c, activeExpressions: [{ ...c.activeExpressions![0], state: "Relaxada" }] }, "t", "alvo")).toBe(false);
    expect(compositionUsage(c)).toEqual({ used: 2, unknown: 1 });
    expect(compositionUsage({ ...c, activeExpressions: [{ ...c.activeExpressions![0], composition: 2 }, { ...c.activeExpressions![1], composition: 1 }] })).toEqual({ used: 3, unknown: 0 });
  });
  it("apresenta os limiares axiais sem executar efeitos", () => {
    expect(axialReference(2)).toEqual([]);
    expect(axialReference(-10).join(" ")).toContain("Canalização direta de Conhecimento: bloqueada");
  });
});
