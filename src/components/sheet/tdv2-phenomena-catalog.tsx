import { useState } from "react";
import tramas from "@/data/tdv-tramas-v15.json";
import fragmentos from "@/data/tdv-fragmentos-v15.json";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DialogClose } from "@/components/ui/dialog";
import { TdvAction, TdvField } from "./tdv2-fields";
import { uid, type TdvCharacter, type TdvRecord } from "@/lib/tdv2";

type Kind = "Trama" | "Fragmento";
type Entry = { id: string; name: string; fields: Record<string, string> };
const fold = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const catalogs: Record<Kind, Entry[]> = { Trama: tramas, Fragmento: fragmentos };
const sources: Record<Kind, string> = {
  Trama: "https://docs.google.com/document/d/1qMfgZnTLiwSTYuL7Kcaxp5aCLvruk2UZPzkmaowYolw/edit",
  Fragmento: "https://docs.google.com/document/d/1VtvR5NLmmUH3i6JdlevJMB9x8WSTbAfQekPCLJSejZI/edit",
};

export function TdvPhenomenaCatalog({ kind, character, onChange, canEdit }: {
  kind: Kind; character: TdvCharacter; canEdit: boolean; onChange: (next: TdvCharacter) => void;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [origin, setOrigin] = useState("");
  const matches = catalogs[kind].filter(item => fold([item.name, item.id, item.fields.Assinatura, item.fields.Intensidade, item.fields.Categoria, item.fields.Circulação].filter(Boolean).join(" ")).includes(fold(query.trim())));
  const active = matches.find(item => item.id === selected) ?? matches[0];
  const owned = kind === "Trama" && character.records.some(r => r.kind === kind && r.fields.Catálogo === active?.id);
  const add = () => {
    if (!canEdit || !active || !origin.trim() || owned || character.records.length >= 200) return;
    const record: TdvRecord = {
      id: uid(), kind, name: active.name,
      fields: { ...active.fields, Catálogo: active.id, Edição: "v1.5", "Origem e acontecimento": origin.trim() },
    };
    onChange({ ...character, records: [...character.records, record] });
    setOrigin("");
  };
  return <TdvAction title={kind === "Trama" ? "Consultar repertório de Tramas" : "Consultar repertório de Fragmentos"}>
    <div className="tdv-arsenal">
      <label>Buscar por nome, Assinatura ou categoria<Input type="search" value={query} onChange={e => { setQuery(e.target.value); setOrigin(""); }} /></label>
      <p className="tdv-note" role="status">{matches.length} de {catalogs[kind].length} registros · v1.5</p>
      {active ? <>
        <label>Registro<select className="tadeon-dossier-field" value={active.id} onChange={e => { setSelected(e.target.value); setOrigin(""); }}>
          {matches.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <article>
          <span>{active.fields.Assinatura} · {active.fields.Circulação}</span><h3>{active.name}</h3>
          <dl>{Object.entries(active.fields).filter(([key]) => !["Assinatura", "Circulação"].includes(key)).map(([key, value]) =>
            <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
        </article>
        {canEdit && <>
        <TdvField label={kind === "Trama" ? "Como a Trama foi aprendida" : "Como o Fragmento foi obtido"} value={origin} onChange={setOrigin} />
        <p className="tdv-note">Registro narrativo reconhecido pela mesa. Não custa PU, não concede acesso irrestrito e não executa efeitos.</p>
        <DialogClose asChild><Button disabled={owned || !origin.trim() || character.records.length >= 200} onClick={add}>{owned ? "Já aprendida" : character.records.length >= 200 ? "Repertório no limite" : kind === "Trama" ? "Registrar aprendizado" : "Registrar obtenção"}</Button></DialogClose>
        </>}
      </> : <p>Nenhum registro encontrado.</p>}
      <a href={sources[kind]} target="_blank" rel="noreferrer">Consultar fonte oficial</a>
    </div>
  </TdvAction>;
}
