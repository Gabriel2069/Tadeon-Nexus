import { MasterFieldChoice as TdvSelect } from "./master-choice";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { TdvDisclosure, TdvField, TdvNumber } from "@/components/sheet/tdv2-fields";
import {
  APTITUDES, EXPRESSION_BRANCHES, GRADES, MAGNITUDES, MOLDS, PENDORS, POTENCIES,
  PRESENCE_MATRICES, VECTORS, presenceMagnitude, presenceMold, selectPresenceMold,
  syntheticProfile, threatBudget, registerRupture, type PresenceMold, type PresenceRules,
} from "@/lib/tdv2-presence";

const EMPTY = "Por definir";
const ENREDAMENTO = ["I · Direto","II · Condicionado","III · Entrelaçado","IV · Velado","V · Labiríntico"];
const LEGACY_FIELDS = ["Capacidade relevante","Ação característica","Fios da intervenção","Defesa pertinente","Guarda","Vitalidade se relevante","Inteireza se relevante","Esforço se relevante","Posição","Consequência típica","Dependência/vulnerabilidade","Costura de capacidades","Condição de término"];

export function TdvPresenceFields<T extends PresenceRules>({ record, onChange }: { record:T; onChange:(value:T)=>void }) {
  const [rupture,setRupture]=useState("");
  const mold=presenceMold(record), fields=record.fields;
  const edit=(key:string,value:string)=>onChange({...record,fields:{...fields,[key]:value}});
  const field=(key:string)=><TdvField key={key} label={key} value={fields[key]??""} onChange={value=>edit(key,value)} />;
  const group=(label:string, keys:string[], initiallyOpen=false)=><TdvDisclosure initiallyOpen={initiallyOpen}><summary>{label}</summary><div className="tdv-grid">{keys.map(field)}</div></TdvDisclosure>;
  const select=(key:string, options:readonly string[], fallback=EMPTY)=><TdvSelect key={key} label={key} value={fields[key]||fallback} options={options} onChange={value=>edit(key,value===EMPTY?"":value)} />;
  const number=(key:string,max:number)=><TdvNumber key={key} label={key} min={0} max={max} value={Number(fields[key])||0} onChange={value=>edit(key,String(value))} />;
  const threat=threatBudget(record), synth=mold==="Sintético"?syntheticProfile(fields):null;
  const pendor=PENDORS.find(p=>p.name===fields.Pendor);
  return <div className="space-y-3">
    <TdvSelect label="Molde de construção" value={mold??EMPTY} options={[EMPTY,...MOLDS]} onChange={value=>{
      if(value!==EMPTY)onChange(selectPresenceMold(record,value as PresenceMold));
    }} />
    {!mold && <p className="tdv-note" role="status">Registro histórico ({record.kind}). Escolha o Molde conforme a necessidade de acompanhamento. A classificação e a Magnitude anteriores não são equivalências automáticas.</p>}
    {mold==="Ameaça" && <>
      <div className="tdv-grid">
        {select("Magnitude vigente",[EMPTY,...MAGNITUDES])}
        {select("Enredamento",[EMPTY,...ENREDAMENTO])}
      </div>
      {threat ? <div className="tdv-master-reserves" aria-label="Constituição da Ameaça">
        <div data-resource="PV"><span>PP máximos · construção {threat.constructionMaximum}</span><strong>{threat.maximum}</strong></div>
        <div data-resource="PI"><span>Guarda vigente · base {threat.guard}</span><strong>{threat.guardTotal}</strong></div>
        <div data-resource="PE"><span>Entalhes livres</span><strong>{threat.remaining}<small> / {threat.et}</small></strong>
          <span className="tadeon-master-metric-rail"><span style={{width:`${Math.min(100,Math.max(0,threat.spent/threat.et*100))}%`}} /></span>
        </div>
      </div> : <p className="tdv-note">Defina a Magnitude I a XX para calcular PP, Guarda e orçamento de ET.</p>}
      <TdvDisclosure initiallyOpen><summary>Feição</summary>
        <div className="tdv-grid">{["Natureza(s)","Origem","Descrição","Intenção"].map(field)}
        {select("Pendor",[EMPTY,...PENDORS.map(p=>p.name)])}
        {select("Assombro",[EMPTY,"Inscrito"])}</div>
        {threat && fields.Assombro==="Inscrito" && <p className="tdv-note">Assombro: {threat.pavor.cost} ET · Pavor DT {threat.pavor.dt} · d{threat.pavor.faces} + {threat.pavor.shockBonus} PI antes de mitigação. Primeira confrontação efetiva; Assombrado termina por Ruptura do PC ou fim do confronto com Amparo pertinente. Não executa rolagens.</p>}
        {pendor && <div className="tdv-note"><strong>{pendor.name}</strong><p>{pendor.description}</p><p><b>Ascendência:</b> {pendor.ascendancy}</p><p><b>Avesso:</b> {pendor.reverse}</p></div>}
      </TdvDisclosure>
      <TdvDisclosure initiallyOpen={false}><summary>Ação · Potências, Vetores e proteções</summary>
        <div className="tdv-grid">
          {POTENCIES.map(key=>select("Potência · "+key,GRADES,"d4"))}
          {VECTORS.map(key=>select("Vetor · "+key,[EMPTY,...GRADES]))}
          {number("Compras de Guarda",3)}{number("Compras de PP",threat?Math.floor(threat.pp*.3/threat.ppGain):0)}
          {["Têmperas por natureza e intensidade","Atuação deliberada e oportunidades","Autorização extraordinária"].map(field)}
        </div>
        <p className="tdv-note">Registre apenas Vetores efetivamente utilizados. Têmperas seletivas incidem depois da Guarda. d20 exige autorização e no máximo um Fio extraordinário; não há Defesa passiva extra.</p>
      </TdvDisclosure>
      <TdvDisclosure initiallyOpen={false}><summary>Expressão · Intervenções e Continuidades</summary>
        <p className="tdv-note">Ramos combináveis: {EXPRESSION_BRANCHES.join(" · ")}. Para cada Expressão, registre modo, efeito, alvo, frequência, duração, fonte, oportunidade, custo, dependência, ativação e contrajogo. ET são orçamento de construção, não reserva de jogo.</p>
        <div className="tdv-grid">{["Intervenções","Continuidades","Regimes de custo e dependências","Entalhes · discriminação das outras aquisições"].map(field)}
        {number("ET em outras aquisições",75)}</div>
        {threat && <p className="tdv-note">ET investidos: {threat.spent}/{threat.et}. Inclua Têmperas, outras oportunidades e propriedades no registro de aquisições, uma vez por efeito. Assombro, Fios, Guarda e PP já estão calculados separadamente.</p>}
      </TdvDisclosure>
      <TdvDisclosure initiallyOpen={false}><summary>Transformação · Permanência e Ruptura</summary>
        <div className="tdv-grid">
          <TdvField label="PP atuais" short value={fields["PP atuais"]??""} onChange={v=>edit("PP atuais",v)} />
          {["Condições pertinentes","Fases · entrada, persistências e saída","Vulnerabilidades · acesso e efeito local","Pontos de Costura · vínculo e indícios","Descoberta e confronto","Ruptura sistêmica · PP, Guarda, Têmperas e capacidades","Desfecho e consequência persistente"].map(field)}
        </div>
        {threat && <>
          <p className="tdv-note">Rupturas reconhecidas: {threat.ruptures.length}. Cada PC independente reduz PP atuais e máximos a 75% (para baixo) e Guarda em 2, mínimo 1. Reduções de Têmpera ficam pela metade, anulações tornam-se redução 4; registre a interferência de d{threat.pavor.faces} e o comprometimento das Continuidades.</p>
          {threat.ruptures.length>0 && <ul>{threat.ruptures.map(pc=><li key={pc}>{pc}</li>)}</ul>}
          <TdvField label="PC descoberto, compreendido e confrontado · identificação" value={rupture} onChange={setRupture} />
          <Button variant="outline" disabled={!rupture.trim() || !fields["PP atuais"]} onClick={()=>{
            try {onChange(registerRupture(record,rupture));setRupture("");}
            catch(error){toast.error((error as Error).message);}
          }}>Registrar Ruptura efetiva</Button>
        </>}
      </TdvDisclosure>
      {!!threat?.issues.length && <ul className="tdv-note" role="status">{threat.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>}
    </>}
    {mold==="Sintético" && synth && <>
      {group("Feição",["Descrição","Intenção","Relações","Comportamento","Convicção e Limite quando pertinentes"],true)}
      <TdvDisclosure initiallyOpen><summary>Ação · Marco, Matrizes e Aptidões</summary>
        <div className="tdv-grid">{number("Marco de referência",20)}
          {PRESENCE_MATRICES.map(key=>select("Matriz · "+key,GRADES,"d6"))}
          {APTITUDES.map(key=>select("Aptidão · "+key,GRADES.slice(0,5),"d4"))}
          {number("Nexo · maior grau reconhecido",5)}{number("Proteção ordinária",2)}
          {field("Autorização extraordinária")}{field("Posição e modificações contextuais")}
        </div>
        <p className="tdv-note">Patamar {synth.patamar} · Matrizes {synth.matrixUsed}/{synth.matrixBudget} · Aptidões {synth.aptitudeUsed}/{synth.aptitudeBudget} · Composição {synth.composition}. Sem PU; Passadas livres respeitam os tetos.</p>
        <div className="tdv-reference-dts">{Object.entries(synth.defenses).map(([name,value])=><div key={name}><strong>{value}</strong><span>{name}</span></div>)}</div>
      </TdvDisclosure>
      {group("Expressão",["Lavores conhecidos e requisitos","Ferramentas e capacidades naturais","Formação especializada"])}
      <p className="tdv-note">Referência do Patamar: {synth.lavorReference} Lavores acumulados; não é uma compra por PU.</p>
      <TdvDisclosure initiallyOpen={false}><summary>Transformação · Reservas e Reforços</summary>
        <div className="tdv-grid">{["PV","PI","PE"].map(key=>number("Reforços · "+key,6))}
          {["PV atuais","PI atuais","PE atuais","Condições e Extremos","Evolução e histórico de concessões","Condição de término"].map(field)}
        </div>
        <div className="tdv-master-reserves">{Object.entries(synth.maxima).map(([key,value])=><div key={key} data-resource={key.toUpperCase()}><span>{key.toUpperCase()} máximos</span><strong>{value}</strong></div>)}</div>
        <p className="tdv-note">Um Reforço gratuito na criação e em cada novo Patamar. Destino pela maior Matriz pertinente no momento da concessão; empates permitem escolha.</p>
      </TdvDisclosure>
      {!!synth.issues.length && <ul className="tdv-note" role="status">{synth.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>}
    </>}
    {mold==="Incidental" && <>
      {group("Feição",["Descrição","Característica reconhecível","Intenção"],true)}
      {group("Ação",["Capacidade contextual quando pertinente"])}
      {group("Expressão",["Consequências possíveis"])}
      {group("Transformação",["Circunstância de alteração ou encerramento"])}
    </>}
    {mold==="Desenvolvido" && <>
      <p className="tdv-note">Use a ficha integral da Presença para a Constituição completa (21 Alinhavos, PU, Marcos, recursos e Lavores). Esta referência não duplica suas reservas.</p>
      {group("Feição",["Ficha integral vinculada · nome ou identificador","Descrição","Intenção","Relações"],true)}
      {group("Ação",["Capacidades relevantes na cena"])}
      {group("Expressão",["Intervenções características"])}
      {group("Transformação",["Mudança de estado e desfecho"])}
    </>}
    {field("Notas privadas")}
    {(!mold || LEGACY_FIELDS.some(key=>fields[key]?.trim())) && <TdvDisclosure initiallyOpen={false}><summary>Histórico da edição anterior</summary>
      {record.magnitude!==undefined && <p>Escala anterior: {record.magnitude}. Não utilizada no cálculo vigente.</p>}
      <div className="tdv-grid">{LEGACY_FIELDS.filter(key=>fields[key]?.trim()).map(field)}</div>
    </TdvDisclosure>}
  </div>;
}

export function TdvPresenceScale({ record }: { record:PresenceRules }) {
  const magnitude=presenceMagnitude(record);
  if(!magnitude)return null;
  return <div className="tdv-master-presence-scale">
    <span>Magnitude <strong>{MAGNITUDES[magnitude-1]}</strong></span>
    <div aria-hidden="true">{[1,2,3,4,5].map(level=><span key={level} data-filled={level<=Math.ceil(magnitude/4)} />)}</div>
  </div>;
}
