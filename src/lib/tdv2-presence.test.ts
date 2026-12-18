import { describe, expect, it } from "vitest";
import { MOLDS, PENDORS, presenceMold, presenceMagnitude, selectPresenceMold, threatBudget, registerRupture, syntheticProfile, type PresenceRules } from "./tdv2-presence";
import { constitution, newTdvCharacter, NOVEMBER_REVISION } from "./tdv2";
import { isRecognizedTranscendent, registerTranscendent } from "./tdv2-manual";
import { lavorIncorporated } from "./tdv2-play";

const old: PresenceRules = {kind:"Ameaça",magnitude:4,fields:{"Notas privadas":"Memória"}};
describe("Caderno VII e VIII · Presenças",()=>{
  it("não transforma Magnitude histórica em Magnitude vigente",()=>{
    expect(MOLDS).toEqual(["Incidental","Sintético","Desenvolvido","Ameaça"]);
    expect(PENDORS).toHaveLength(15);
    expect(presenceMold(old)).toBeNull();
    expect(presenceMagnitude(selectPresenceMold(old,"Ameaça"))).toBeNull();
    expect(selectPresenceMold(old,"Sintético")).toMatchObject({kind:"Adversário",magnitude:4,fields:{"Notas privadas":"Memória",Molde:"Sintético"}});
  });
  it("separa PP, Guarda, ET, Fios e Assombro",()=>{
    const r:PresenceRules={...old,fields:{...old.fields,Molde:"Ameaça","Magnitude vigente":"XX","Potência · Vigor":"d12","Compras de PP":"5","Compras de Guarda":"2",Assombro:"Inscrito","Natureza(s)":"Tessitural","PP atuais":"200"}};
    expect(threatBudget(r)).toMatchObject({maximum:287,guardTotal:15,spent:42,remaining:33,ppGain:12,pavor:{faces:10,cost:8,dt:21,shockBonus:4},issues:[]});
    const invalid={...r,fields:{...r.fields,"Magnitude vigente":"II","Potência · Vigor":"d20","Vetor · Corpo":"d20","Compras de PP":"30"}};
    expect(threatBudget(invalid)?.issues.length).toBeGreaterThanOrEqual(4);
    const ruptured=registerRupture(r,"Ponte");
    expect(threatBudget(ruptured)).toMatchObject({maximum:215,guardTotal:13,spent:42,ruptures:["Ponte"]});
    expect(ruptured.fields["PP atuais"]).toBe("150");
    expect(()=>registerRupture(ruptured," ponte ")).toThrow();
    expect(r.fields["PP atuais"]).toBe("200");
  });
  it("usa Aptidões e Reforços do Sintético sem PU; calcula a Constituição de referência",()=>{
    const p=syntheticProfile({"Marco de referência":"20","Matriz · Ímpeto":"d8","Matriz · Cadência":"d8","Matriz · Nexo":"d8","Matriz · Lastro":"d8","Reforços · PV":"2","Reforços · PI":"2","Reforços · PE":"2"});
    expect(p).toMatchObject({patamar:5,matrixBudget:9,matrixUsed:4,aptitudeBudget:12,composition:3,maxima:{pv:65,pi:57,pe:32},lavorReference:20,issues:[]});
    expect(syntheticProfile({"Marco de referência":"0","Aptidão · Luta":"d12"}).issues).not.toHaveLength(0);
  });
  it("reconhece Transcendente apenas pela transformação sem criar crédito ou compra",()=>{
    const c={...newTdvCharacter("reference",NOVEMBER_REVISION),ready:true};
    const fields={"Vertente":"Cônscia","Requisitos":"Acontecimento pertinente","Origem e acontecimento":"O encontro","Expressão":"Efeito delimitado","Preço/limite":"Uso uma vez na cena"};
    const next=registerTranscendent(c,"Lavor extraordinário",fields);
    expect(next.investments).toEqual(c.investments);
    expect(constitution(next).pu).toBe(constitution(c).pu);
    expect(isRecognizedTranscendent(next.records[0])).toBe(true);
    expect(lavorIncorporated(next,next.records[0])).toBe(true);
    expect(()=>registerTranscendent(next,"Lavor extraordinário",fields)).toThrow();
    expect(()=>registerTranscendent(c,"Rascunho",{})).toThrow();
  });
});
