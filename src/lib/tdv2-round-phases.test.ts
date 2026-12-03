import { expect, it } from "vitest";
import {
  advancePhase,
  newTdvMaster,
  nextRound,
  spendImpulse,
  spendResponse,
  tdvMasterSchema,
} from "./tdv2-master";
it("separa a etapa dos Impulsos do gatilho da Resposta", () => {
  const s = nextRound(newTdvMaster(), [], true);
  s.participants.push({
    id: "a",
    sheetId: "a",
    name: "A",
    cadence: 2,
    score: null,
    impulses: 2,
    response: true,
    position: "Disputada",
    actionStage: "Intervenção",
    intention: "Conter a passagem",
  });
  const support = advancePhase(spendResponse(s, "a"));
  expect(() => spendImpulse(support, "a", 1)).toThrow();
  const action = advancePhase(tdvMasterSchema.parse(support));
  const end = advancePhase(spendImpulse(action, "a", 1));
  expect(end.participants[0]).toMatchObject({ impulses: 0, response: false });
  expect(nextRound(end).participants[0]).toMatchObject({
    impulses: 2,
    response: true,
    score: null,
    actionStage: undefined,
  });
});
