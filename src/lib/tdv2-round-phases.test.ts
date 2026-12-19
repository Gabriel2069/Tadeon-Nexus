import { expect, it } from "vitest";
import {
  advancePhase,
  newTdvMaster,
  nextRound,
  spendImpulse,
  spendResponse,
  tdvMasterSchema,
  ordinaryRoundEconomy, reconcileParticipantEconomy,
} from "./tdv2-master";
import { newTdvCharacter, NOVEMBER_REVISION, withResourceConditions, changeCrisis, enterConditionExtreme, exitConditionExtreme, conditionExtremeState, setResource } from "./tdv2";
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


it("respeita o Extremo imediatamente, sem restituir ações no meio da rodada", () => {
  const c = newTdvCharacter("reference", NOVEMBER_REVISION);
  const succumbing = withResourceConditions({ ...c, resources: { ...c.resources, pe: 0 } });
  const s = newTdvMaster();
  s.participants.push({
    id: "a", sheetId: "a", name: "A", cadence: 2, score: null,
    impulses: 2, response: true, position: "Disputada",
  });
  const spent = spendImpulse(s, "a", 1);
  const restricted = reconcileParticipantEconomy(spent.participants[0], succumbing);
  expect(restricted).toMatchObject({ impulses: 0, response: false, maxImpulses: 1, ordinaryResponse: false });
  expect(() => spendImpulse(spent, "a", 1, succumbing)).toThrow();
  expect(() => spendResponse(s, "a", succumbing)).toThrow();
  expect(reconcileParticipantEconomy(restricted, c)).toMatchObject({ impulses: 0, response: false });
  expect(nextRound({...s, participants:[restricted]}, [{ id:"a", tdv2_data:c }]).participants[0])
    .toMatchObject({ impulses: 2, response: true });
  expect(() => changeCrisis(succumbing, "surrender", 1)).toThrow();
  let ceased = enterConditionExtreme(succumbing, "Volicional");
  for (let mark=1; mark<=3; mark++) ceased = changeCrisis(ceased, "surrender", mark);
  expect(ordinaryRoundEconomy(ceased)).toEqual({ maxImpulses:0, ordinaryResponse:false });
  const terminal = nextRound(s, [{id:"a", tdv2_data:ceased}]);
  expect(terminal.participants[0]).toMatchObject({impulses:0, response:false});
  expect(nextRound(terminal).participants[0]).toMatchObject({impulses:0, response:false});
  expect(ordinaryRoundEconomy({...c,critical:"Morta"})).toEqual({maxImpulses:0,ordinaryResponse:false});
});


it("mantém as Marcas e permite voltar a grau III após recuperar a reserva", () => {
  const c = newTdvCharacter("reference", NOVEMBER_REVISION);
  const zero = setResource(c, "pe", 0);
  expect(conditionExtremeState(zero, "Volicional")).toMatchObject({entered:false,canEnter:true,canExit:false});
  const entered = enterConditionExtreme(zero,"Volicional");
  expect(() => exitConditionExtreme(entered,"Volicional")).toThrow();
  const marked = changeCrisis(entered, "surrender", 1);
  const recovered = setResource(marked,"pe",1);
  expect(conditionExtremeState(recovered,"Volicional").canExit).toBe(true);
  const third = exitConditionExtreme(recovered, "Volicional");
  expect(third.conditions[0]).toMatchObject({name:"Esgotado",grade:3,branch:"Volicional"});
  expect(third.crisisMarks?.surrender).toBe(1);
  expect(ordinaryRoundEconomy(third)).toEqual({maxImpulses:2,ordinaryResponse:true});
  const zeroAgain = setResource(third,"pe",0);
  expect(conditionExtremeState(zeroAgain,"Volicional")).toMatchObject({entered:false,canEnter:true,marks:1});
  expect(zeroAgain.conditions).toHaveLength(1);
});
