import { threatFrame } from "./tdv-encounter-trace";

/** Caderno VII/VIII · The old kind and magnitude are storage compatibility, never a conversion. */
export const MOLDS = ["Incidental", "Sintético", "Desenvolvido", "Ameaça"] as const;
export type PresenceMold = (typeof MOLDS)[number];
export type PresenceRules = {
  kind: "Figurante" | "Adversário" | "Ameaça";
  magnitude?: number;
  fields: Record<string, string>;
};
export const POTENCIES = ["Vigor", "Mobilidade", "Discernimento", "Coesão"] as const;
export const VECTORS = ["Corpo", "Projeção", "Manipulação", "Irradiação", "Território", "Deslocamento", "Percepção", "Influência"] as const;
export const APTITUDES = ["Luta", "Pontaria", "Mobilidade", "Percepção", "Análise", "Técnica", "Social"] as const;
export const PRESENCE_MATRICES = ["Ímpeto", "Cadência", "Nexo", "Lastro"] as const;
export const GRADES = ["d4", "d6", "d8", "d10", "d12", "d20"] as const;
export const MAGNITUDES = ["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX"] as const;
export const PENDORS = [
  {
    "name": "Predador",
    "description": "Age para identificar e explorar presas vulneráveis, buscando separá-las da proteção coletiva.",
    "ascendancy": "atuar diretamente contra uma presa efetivamente isolada.",
    "reverse": "ser obrigado a enfrentar presa protegida por aliados presentes."
  },
  {
    "name": "Emboscador",
    "description": "Favorece preparação, sombra e oportunidade; tenta reconquistar ocultação quando descoberto.",
    "ascendancy": "agir de uma posição de ocultação estabelecida.",
    "reverse": "intervir quando sua posição foi legitimamente exposta e perdeu o benefício da surpresa."
  },
  {
    "name": "Colosso",
    "description": "Sustenta a presença por massa e inércia, preferindo avanços frontais e posições amplas.",
    "ascendancy": "resistir a deslocamento forçado ou manter posição contra oposição corporal.",
    "reverse": "realizar manobras delicadas ou atuar em espaço fisicamente inadequado à sua escala."
  },
  {
    "name": "Bastião",
    "description": "Prioriza conservar um local, objeto ou proteção e tende a resistir em vez de perseguir.",
    "ascendancy": "defender diretamente o objeto sob sua guarda.",
    "reverse": "agir fora da área ou função que estrutura sua defesa."
  },
  {
    "name": "Sentinela",
    "description": "Orienta-se à vigilância e à antecipação, protegendo uma referência conhecida.",
    "ascendancy": "detectar aproximação em sua área vigiada.",
    "reverse": "agir privado da referência ou deslocado para uma área desconhecida."
  },
  {
    "name": "Enxame",
    "description": "Divide presença em múltiplos corpos ou unidades e explora dispersão e cobertura mútua.",
    "ascendancy": "contornar obstáculos individuais ou atuar por dispersão coerente com sua natureza.",
    "reverse": "reagrupar-se após dispersão forçada que comprometeu sua organização."
  },
  {
    "name": "Cerceador",
    "description": "Busca reduzir opções da presa ou do adversário antes da consequência final.",
    "ascendancy": "atuar contra alvo já comprometido por contenção ou limitação efetiva.",
    "reverse": "enfrentar alvo que conserva acesso e movimento livres, sem restrição imposta."
  },
  {
    "name": "Assolador",
    "description": "Produz agressão extensiva ou pouco seletiva e costuma alterar significativamente o ambiente.",
    "ascendancy": "produzir efeito de área legitimamente adquirido em alvo ou região expostos.",
    "reverse": "ter de restringir o efeito para poupar alvos próximos."
  },
  {
    "name": "Perseguidor",
    "description": "Mantém foco prolongado em alvo reconhecido, valorizando pistas, deslocamento e persistência.",
    "ascendancy": "continuar perseguição com rastro válido já estabelecido.",
    "reverse": "abandonar a perseguição para responder a frente inesperada."
  },
  {
    "name": "Propagador",
    "description": "Expande-se por conexões, hospedeiros, materiais ou meios apropriados à sua natureza.",
    "ascendancy": "expandir-se por meio conectado e disponível.",
    "reverse": "tentar prosseguir depois que a conexão necessária foi rompida."
  },
  {
    "name": "Parasita",
    "description": "Atua apoiando-se em hospedeiro, fonte ou estrutura alheia, preservando a dependência.",
    "ascendancy": "intervir pela conexão íntegra que o sustenta.",
    "reverse": "atuar após a ruptura ou interrupção efetiva dessa conexão."
  },
  {
    "name": "Condutor",
    "description": "Coordena componentes, agentes ou partes dependentes de uma rede de comando.",
    "ascendancy": "orientar elementos conectados por uma coordenação válida.",
    "reverse": "atuar quando a rede de coordenação foi efetivamente desfeita."
  },
  {
    "name": "Farsante",
    "description": "Explora discrepância entre aparência e natureza, mantendo engano enquanto possível.",
    "ascendancy": "agir enquanto seu disfarce ou identidade enganosa é aceito pelo alvo pertinente.",
    "reverse": "atuar contra quem comprovadamente identificou sua falsidade."
  },
  {
    "name": "Semeador",
    "description": "Prepara armadilhas, apoios, dispositivos ou condições que influenciam o conflito mais tarde.",
    "ascendancy": "aproveitar uma preparação estabelecida antes da intervenção.",
    "reverse": "improvisar sem a preparação pertinente."
  },
  {
    "name": "Metamorfo",
    "description": "Muda de configuração para ajustar seu funcionamento a novas exigências.",
    "ascendancy": "agir a partir de uma transformação efetivamente alcançada e pertinente.",
    "reverse": "atuar quando a transformação necessária foi impedida ou revertida."
  }
] as const;
export const EXPRESSION_BRANCHES = ["Impacto", "Controle", "Alcance", "Mobilidade", "Proteção", "Sustentação", "Singularidade"] as const;
export function presenceMold(record: PresenceRules): PresenceMold | null {
  const mold = record.fields.Molde;
  return MOLDS.find(m => m === mold) ?? null;
}
export function presenceMagnitude(record: PresenceRules) {
  const index = MAGNITUDES.findIndex(m => m === record.fields["Magnitude vigente"]);
  return presenceMold(record) === "Ameaça" && index >= 0 ? index + 1 : null;
}
export function selectPresenceMold<T extends PresenceRules>(record: T, mold: PresenceMold): T {
  return {
    ...record,
    kind: mold === "Ameaça" ? "Ameaça" : mold === "Incidental" ? "Figurante" : "Adversário",
    fields: { ...record.fields, Molde: mold },
  };
}
function count(fields: Record<string,string>, key: string) {
  const n = Number(fields[key] || "0");
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}
const degree = (value: string | undefined, defaultDegree = 0) => {
  const index = GRADES.findIndex(g => g === value);
  return index < 0 ? defaultDegree : index;
};

/** All ET here are construction costs, not encounter resources. Other acquisitions are entered
 * from the written expression/temper prices; this is an audit ledger, not an automatic effect. */
export function threatBudget(record: PresenceRules) {
  const magnitude = presenceMagnitude(record);
  if (!magnitude) return null;
  const frame = threatFrame(magnitude), f = record.fields;
  const grades = [...POTENCIES.map(k=>degree(f["Potência · "+k])), ...VECTORS.map(k=>degree(f["Vetor · "+k]))];
  const ceiling = magnitude <= 3 ? 2 : magnitude <= 7 ? 3 : magnitude <= 16 ? 4 : 5;
  const ppPurchases = count(f,"Compras de PP"), guardPurchases = count(f,"Compras de Guarda");
  const ppGain = Math.max(2, Math.ceil(frame.pp * .05));
  const other = count(f,"ET em outras aquisições");
  const terror = f.Assombro === "Inscrito" ? 2*(1+Math.floor((magnitude-1)/5)) : 0;
  const spent = grades.reduce((sum,g)=>sum+[0,2,5,9,14,28][g],0) +
    2 * ppPurchases + ([0,4,10,18][guardPurchases] ?? 18) + other + terror;
  const issues: string[] = [];
  if (grades.some(g=>g>ceiling)) issues.push("Fio acima do teto desta Magnitude.");
  if (grades.filter(g=>g===5).length > 1 || (grades.includes(5) && !f["Autorização extraordinária"]?.trim()))
    issues.push("d20 exige autorização expressa e no máximo um Fio extraordinário.");
  if (ppPurchases * ppGain > Math.floor(frame.pp * .3)) issues.push("PP adicionais acima de 30% da base.");
  if (guardPurchases>3) issues.push("Guarda adicional acima de três compras.");
  if (/tessitural/i.test(f["Natureza(s)"]??"") && f.Assombro !== "Inscrito") issues.push("Natureza Tessitural exige Assombro inscrito por ET.");
  if (spent>frame.et) issues.push("Entalhes investidos acima do orçamento.");
  const constructionMaximum = frame.pp + ppPurchases*ppGain;
  const ruptures = [...new Set((f["Rupturas confirmadas"]??"").split("\n").map(x=>x.trim()).filter(Boolean))];
  let maximum=constructionMaximum;
  for(let i=0;i<ruptures.length;i++) maximum=Math.floor(maximum*.75);
  const guardTotal = Math.max(1,frame.guard+guardPurchases-2*ruptures.length);
  if (f["PP atuais"] && (!/^\d+$/.test(f["PP atuais"]) || count(f,"PP atuais")>maximum)) issues.push("Confirme PP atuais entre zero e o máximo vigente.");
  const pavor = { faces:[4,6,8,10][Math.floor((magnitude-1)/5)], cost:2*(1+Math.floor((magnitude-1)/5)), dt:15+Math.floor((magnitude-1)/3), shockBonus:Math.floor((magnitude-1)/4) };
  return { ...frame, constructionMaximum, maximum, guardTotal, spent, remaining:frame.et-spent, ppGain, issues, ruptures, pavor };
}

/** Molde Sintético: track allocated steps, never grant or charge PU. */
export function syntheticProfile(fields: Record<string,string>) {
  const marco = Math.min(20,count(fields,"Marco de referência"));
  const patamar = Math.floor(marco/4);
  const matrices = PRESENCE_MATRICES.map(k=>degree(fields["Matriz · "+k],1));
  const aptitudes = APTITUDES.map(k=>degree(fields["Aptidão · "+k]));
  const nexo = matrices[2], highWater = Math.max(nexo,Math.min(5,count(fields,"Nexo · maior grau reconhecido")));
  const matrixBudget = 4+patamar, aptitudeBudget = 3+2*highWater+patamar;
  const matrixUsed = matrices.reduce((sum,g)=>sum+g,0)-4, aptitudeUsed=aptitudes.reduce((sum,g)=>sum+g,0);
  const extras = ["PV","PI","PE"].map(k=>count(fields,"Reforços · "+k));
  const maxima = {
    pv:12+2*marco+patamar+2*matrices[0]+2*extras[0],
    pi:Math.ceil((7*marco+33)/4)+patamar+2*matrices[3]+2*extras[1],
    pe:6+marco+2*matrices[1]+extras[2],
  };
  const issues:string[]=[];
  if (matrixUsed>matrixBudget || matrices.filter(g=>g===0).length>1 ||
    matrices.some(g=>g>(marco>=16?5:marco>=4?4:3))) issues.push("Distribuição de Matrizes fora dos limites do Marco.");
  if (matrices.includes(5) && !fields["Autorização extraordinária"]?.trim()) issues.push("Matriz d20 exige autorização extraordinária.");
  if (aptitudeUsed>aptitudeBudget || aptitudes.some(g=>g>(marco>=8?4:marco>=4?3:2))) issues.push("Distribuição de Aptidões fora dos limites do Marco.");
  if (extras.reduce((x,y)=>x+y,0)>patamar+1) issues.push("Reforços além das concessões do Molde.");
  return {marco,patamar,matrixBudget,matrixUsed,aptitudeBudget,aptitudeUsed,maxima,issues,composition:nexo+1,
    defenses:{Guarda:8+Math.min(2,count(fields,"Proteção ordinária"))+patamar,Resistência:8+matrices[0]+patamar,Evasão:9+matrices[1]+patamar,Firmeza:8+matrices[3]+patamar},
    lavorReference:[2,6,10,14,18,20][patamar]};
}

/** VIII.13: one adjudicated rupture per distinct PC. No roll, no automatic discovery. */
export function registerRupture<T extends PresenceRules>(record:T, point:string):T {
  const summary=threatBudget(record), key=point.trim();
  if(!summary || !key || key.includes("\n")) throw new Error("Identifique o Ponto de Costura efetivamente rompido.");
  if(summary.ruptures.some(x=>x.toLocaleLowerCase("pt-BR")===key.toLocaleLowerCase("pt-BR"))) throw new Error("Este Ponto de Costura já foi rompido.");
  const current=record.fields["PP atuais"];
  if(!/^\d+$/.test(current??"") || Number(current)>summary.maximum) throw new Error("Confirme os PP atuais primeiro.");
  return {...record,fields:{...record.fields,"PP atuais":String(Math.min(Math.floor(summary.maximum*.75),Math.floor(Number(current)*.75))),"Rupturas confirmadas":[...summary.ruptures,key].join("\n")}};
}
