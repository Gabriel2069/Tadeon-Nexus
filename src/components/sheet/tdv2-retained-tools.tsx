import { TdvPhenomenaCatalog } from "./tdv2-phenomena-catalog";
import { fragmentIntegrity, changeFragmentIntegrity, isRecognizedTranscendent, registerTranscendent } from "@/lib/tdv2-manual";
import arsenalV15 from "@/data/tdv-arsenal-v15.json";
import { TdvArsenal } from "./tdv-arsenal";
import { SelectionPlate } from "@/components/selection-plate";
import { toast } from "sonner";
import { Fragment, useState, useRef, type ReactNode } from "react";
import { DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { TdvRecordActions } from "./tdv2-procedures";
import { TdvAction, TdvField } from "./tdv2-fields";
import { Section } from "./sheet-ui";
import { AddItemDialog } from "./add-item-dialog";
import { SheetInventoryOrganizer } from "./sheet-inventory-organizer";
import { TdvInscription } from "./tdv2-fields";
import { uid, RECORD_FIELDS, cargoProfile, type TdvCharacter, type TdvRecord } from "@/lib/tdv2";
import type { SheetData, SheetUpdate } from "./sheet-model";
export function Tdv2DossierDetails({
  sheet,
  canEdit,
  onUpdate,
}: {
  sheet: SheetData;
  canEdit: boolean;
  onUpdate: SheetUpdate;
}) {
  return (
    <Section variant="folio" id="tdv-pessoal" title="Particularidades">
      <div className="tdv-grid tdv-grid--identity">
        <TdvInscription
          label="Idade"
          value={sheet.age ?? ""}
          short
          disabled={!canEdit}
          onChange={(v) => onUpdate("age", v)}
        />
        {(
          [
            ["wound", "Ferida"],
            ["question", "Pergunta da personagem"],
            ["lifeCycleTrait", "Traço do ciclo de vida"],
          ] as const
        ).map(([key, label]) => (
          <TdvInscription
            key={key}
            label={label}
            value={sheet.identity_data[key] ?? ""}
            disabled={!canEdit}
            onChange={(v) => onUpdate("identity_data", { ...sheet.identity_data, [key]: v })}
          />
        ))}
      </div>
    </Section>
  );
}
export function Tdv2Belongings({
  character: c,
  onChange,
  canEdit,
  sheetId,
  beforeOrganize,
}: {
  character: TdvCharacter;
  onChange: (v: TdvCharacter) => void;
  canEdit: boolean;
  sheetId: string;
  beforeOrganize: () => Promise<boolean>;
}) {
  const cargo = cargoProfile(c);
  return (
    <div className="tdv-belongings-grid">
      {(
        [
          [
            "Arma",
            "Armas",
            "Família",
            "Modo",
            "Alcance",
            "Manejo",
            "Impacto",
            "Propriedades",
            "Porte e acesso",
          ],
          [
            "Equipamento",
            "Inventário",
            "Descrição",
            "Volume",
            "Mãos ocupadas",
            "Suporte",
            "Porte e acesso",
            "Integridade",
          ],
        ] as const
      ).map(([kind, title, ...originalFields]) => {
        const fields = [
          ...originalFields,
          ...(c.foundation
            ? ["Espaços", "Quantidade", ...(kind === "Arma" ? ["Dados de dano"] : [])]
            : []),
        ];
        const records = c.records.filter((r) => r.kind === kind);
        return (
          <Section
            variant="folio"
            key={kind}
            emblem={kind === "Arma" ? "armas" : "inventario"}
            id={kind === "Arma" ? "sec-armas" : "sec-inv"}
            title={title}
            extra={
              <div className="tdv-actions">
                <TdvArsenal
                  kind={kind}
                  full={c.records.length >= 200}
                  onAdd={
                    canEdit
                      ? (record) => onChange({ ...c, records: [...c.records, record] })
                      : undefined
                  }
                />
                {kind === "Equipamento" && (
                  <SheetInventoryOrganizer
                    sheetId={sheetId}
                    canEdit={canEdit}
                    beforeOpen={beforeOrganize}
                  />
                )}{" "}
                {canEdit && (
                  <AddItemDialog<Record<string, string>>
                    title={kind === "Arma" ? "Nova arma" : "Novo item"}
                    composition={kind === "Arma" ? "weapon" : "inventory"}
                    triggerLabel={`Adicionar ${kind === "Arma" ? "arma" : "item"}`}
                    initial={{ nome: "", ...Object.fromEntries(fields.map((key) => [key, ""])) }}
                    fields={[
                      { key: "nome", label: "Nome" },
                      ...fields.map((key) => ({
                        key,
                        label: key,
                        type: (["Descrição", "Propriedades", "Porte e acesso"].includes(key)
                          ? "textarea"
                          : "text") as "textarea" | "text",
                      })),
                    ]}
                    onAdd={(row) =>
                      onChange({
                        ...c,
                        records: [
                          ...c.records,
                          {
                            id: uid(),
                            kind: kind as TdvRecord["kind"],
                            name: row.nome,
                            fields: Object.fromEntries(
                              Object.entries(row).filter(([key]) => key !== "nome"),
                            ),
                          },
                        ],
                      })
                    }
                  />
                )}
              </div>
            }
          >
            {kind === "Equipamento" && (
              <p className="tdv-cargo-reading">
                <strong>
                  Carga {c.foundation ? `${cargo.used}/${cargo.capacity} Espaços` : ""}
                </strong>{" "}
                {cargo.unclassified > 0 ? `${cargo.unclassified} itens sem classificação. ` : ""}
                {cargo.immobile
                  ? "Acima do dobro: deslocamento normal exige auxílio."
                  : cargo.overloaded
                    ? "Sobrecarga: avaliar Fadigado enquanto persistir."
                    : "Volume, mãos ocupadas, suportes e acesso permanecem relevantes."}
              </p>
            )}
            <div className="tdv-equipment-list">
              {records.map((record) => (
                <TdvEquipmentEntry
                  key={record.id}
                  record={record}
                  fields={fields}
                  character={c}
                  canEdit={canEdit}
                  onChange={onChange}
                />
              ))}
            </div>
            {!records.length && (
              <p className="tdv-empty-reading">
                {kind === "Arma" ? "Nenhuma arma registrada." : "Nenhum item registrado."}
              </p>
            )}
            {kind === "Arma" && (
              <p className="tdv-note">
                Impacto e propriedades seguem o texto da arma. O valor de dano anterior permanece no
                registro para revisão; a nova edição usa a consequência e o dano anunciados na ação.
              </p>
            )}
          </Section>
        );
      })}
    </div>
  );
}

function TdvTranscendentRegistration({character:c,onChange,canEdit}:{character:TdvCharacter;onChange:(next:TdvCharacter)=>void;canEdit:boolean}) {
  const [name,setName]=useState("");
  const [fields,setFields]=useState<Record<string,string>>({});
  const keys=["Vertente","Tipo","Requisitos","Origem e acontecimento","Gatilho","Gesto","Expressão","Custo","Duração e alcance","Frequência","Preço/limite","Sinal","Exceção extraordinária"];
  return <TdvAction title="Reconhecer Transcendente" disabled={!canEdit||!c.ready}>
    <p className="tdv-note">Lavores comuns são adquiridos pelas Árvores em Transformação. Transcendentes são reconhecidos por transformação constitutiva, sem PU e sem unlock automático por Patamar.</p>
    <TdvField label="Nome do Transcendente" short value={name} onChange={setName} />
    <div className="tdv-grid">{keys.map(key=><TdvField key={key} label={key} value={fields[key]??""} onChange={value=>setFields(old=>({...old,[key]:value}))} />)}</div>
    <Button disabled={!name.trim() || !["Vertente","Requisitos","Origem e acontecimento","Expressão","Preço/limite"].every(key=>fields[key]?.trim())} onClick={()=>{
      try { onChange(registerTranscendent(c,name,fields)); setName(""); setFields({}); toast.success("Transformação registrada no repertório."); }
      catch(error){toast.error((error as Error).message);}
    }}>Registrar transformação reconhecida</Button>
  </TdvAction>;
}

const cadernoCampos: Partial<Record<TdvRecord["kind"], Record<string, string[]>>> = {
  Lavor: {
    "Aquisição": ["Árvore", "Profundidade", "Vertente", "Tipo", "Requisitos", "Aptidão funcional", "Origem e acontecimento"],
    "Ativação": ["Gatilho", "Gesto", "Custo", "Duração e alcance"],
    "Efeito e limites": ["Expressão", "Preço/limite"],
  },
  Trama: {
    "Assinatura e acesso": ["Assinatura", "Natureza", "Domínio", "Circulação", "Acesso e aprendizado", "Origem e acontecimento"],
    "Tecitura": ["Intensidade", "Composição", "Ação e momento", "Custo em PE", "DT técnica", "Via de resolução", "Resistência", "Alvo", "Alcance", "Alvo e alcance", "Expressão"],
    "Continuidade": ["Duração", "Sustentação", "Incidência", "Puxagem e acesso", "Refluxo", "Relaxamento", "Interações"],
  },
  Selo: {
    "Relação e diagnóstico": ["Diagnóstico", "Objetivo", "Pontos de Costura", "Origem e acontecimento"],
    "Construção e fixação": ["Acesso", "Cargas concretas", "Tecitura", "Fixação", "Suporte externo"],
    "Permanência": ["Estado", "Dependências", "Resto", "Manutenção", "Desfecho anunciado"],
  },
  Fragmento: {
    "Procedência e suporte": ["Suporte", "Procedência", "Suporte e procedência", "Assinatura", "Categoria", "Relação preservada", "Integridade", "Integridade máxima", "Condição", "Circulação", "Funções", "Origem e acontecimento"],
    "Operação": ["Acesso", "Uso", "Uso e compatibilidades", "Gatilhos", "Limite seguro", "Compatibilidades", "Alcance e alvo", "Custo e risco", "Oposição", "Ocupação adicional"],
    "Conservação": ["Contenção", "Desgaste", "Restauro", "Desfecho e sinais", "Conservação", "Limites, contenção, restauro e dispersão"],
  },
};
/** Separate, always visible homes for the player's acquired works and phenomena. */
export function TdvRecordCollection({
  character: c,
  onChange,
  canEdit,
  onUse,
  beforeContinuity,
}: {
  character: TdvCharacter;
  onChange: (c: TdvCharacter) => void;
  canEdit: boolean;
  onUse: (id: string) => void;
  beforeContinuity?: ReactNode;
}) {
  const phenomenonRail = useRef<HTMLDivElement>(null);
  const [phenomenon, setPhenomenon] = useState<"Trama" | "Fragmento" | "Selo">("Trama");
  const [editingRecords, setEditingRecords] = useState<Record<string, boolean>>({});
  const consolidated = c.foundation?.revision === "TDV-2026-11-23";
  const gruposDeCampos = (kind: TdvRecord["kind"]) => {
    const groups = cadernoCampos[kind];
    if (!groups) return { "": RECORD_FIELDS[kind] };
    if (c.foundation?.revision === "TDV-2026-11-23") return groups;
    return Object.fromEntries(Object.entries(groups).map(([title, fields]) => [
      title, fields.filter(field => RECORD_FIELDS[kind].includes(field)),
    ]));
  };
  const campos = (kind: TdvRecord["kind"]) => Object.values(gruposDeCampos(kind)).flat();
  const groups = [
    { id: "tdv-lavores", title: "Lavores", kinds: ["Lavor"] },
    {
      id: "tramas-fragmentos",
      title: "Tramas e Fragmentos",
      kinds: [phenomenon],
    },
    {
      id: "tdv-permanencias",
      title: "Continuidade",
      kinds: ["Reputação", "Preparo", "Costura", "Resto"],
    },
  ];
  const patch = (record: TdvRecord) =>
    onChange({ ...c, records: c.records.map((item) => (item.id === record.id ? record : item)) });
  return (
    <div className="tdv-record-collections">
      {groups.map((group) => (
        <Fragment key={group.id}>
        {group.id === "tdv-permanencias" && beforeContinuity}
        <Section
          className={
            group.id === "tramas-fragmentos" ? `tdv-phenomena--${phenomenon.toLowerCase()}` : ""
          }
          variant="folio"
          id={group.id}
          title={group.title}
          extra={
            (canEdit || (c.foundation?.revision === "TDV-2026-11-23" && group.id === "tramas-fragmentos" && phenomenon !== "Selo")) && (
              <div className="tdv-actions">
                {c.foundation?.revision === "TDV-2026-11-23" && group.id === "tramas-fragmentos" && phenomenon !== "Selo" &&
                  <TdvPhenomenaCatalog key={phenomenon} kind={phenomenon} character={c} onChange={onChange} canEdit={canEdit} />}
                {consolidated && group.id === "tdv-lavores" && <TdvTranscendentRegistration character={c} onChange={onChange} canEdit={canEdit} />}
                {canEdit && group.kinds.filter(kind=>!consolidated || !["Lavor","Reputação"].includes(kind)).map((kind) => (
                  <AddItemDialog<Record<string, string>>
                    key={kind}
                    title={`Adicionar ${kind}`}
                    triggerLabel={`Adicionar ${kind}`}
                    composition={
                      kind === "Trama"
                        ? "trama"
                        : kind === "Fragmento"
                          ? "fragmento"
                          : kind === "Selo"
                            ? "selo"
                            : "lavor"
                    }
                    initial={{
                      nome: "",
                      ...Object.fromEntries(
                        campos(kind as TdvRecord["kind"]).map((field) => [field, ""]),
                      ),
                    }}
                    fields={[
                      { key: "nome", label: "Nome" },
                      ...campos(kind as TdvRecord["kind"]).map((key) => ({
                        key,
                        label: key,
                        group: Object.entries(gruposDeCampos(kind as TdvRecord["kind"])).find(([, keys]) => keys.includes(key))?.[0],
                        type: ([
                          "Expressão",
                          "Efeito",
                          "Descrição",
                          "Resíduo",
                          "Preço/limite",
                          "Gesto",
                        ].includes(key)
                          ? "textarea"
                          : "text") as "textarea" | "text",
                      })),
                    ]}
                    onAdd={(row) => {
                      if (c.records.length >= 200) return;
                      onChange({
                        ...c,
                        records: [
                          ...c.records,
                          {
                            id: uid(),
                            kind: kind as TdvRecord["kind"],
                            name: row.nome,
                            fields: Object.fromEntries(
                              Object.entries(row).filter(([key]) => key !== "nome"),
                            ),
                          },
                        ],
                      });
                    }}
                  />
                ))}
              </div>
            )
          }
        >
          {group.id === "tramas-fragmentos" && (
            <div
              ref={phenomenonRail}
              data-selection-rail=""
              className="tdv-phenomenon-switch"
              aria-label="Tipo de expressão"
            >
              <SelectionPlate
                host={phenomenonRail}
                activeKey={phenomenon}
                selector='button[aria-pressed="true"]'
              />
              {(["Trama", "Fragmento", "Selo"] as const).map((kind) => (
                <Button
                  key={kind}
                  variant="ghost"
                  aria-pressed={phenomenon === kind}
                  onClick={() => setPhenomenon(kind)}
                >
                  {kind === "Trama" ? "Tramas" : kind === "Fragmento" ? "Fragmentos" : "Selos"}
                  <small>{c.records.filter((r) => r.kind === kind).length}</small>
                </Button>
              ))}
            </div>
          )}
          <div className="tdv-repertoire-grid">
            {c.records
              .filter((record) => group.kinds.includes(record.kind))
              .map((record) => (
                <article
                  className={`tdv-repertoire-card tdv-repertoire-card--${record.kind.toLowerCase()}`}
                  key={record.id} id={"record-" + record.id} tabIndex={-1}
                >
                  <header className="tdv-record-heading">
                    <span>{consolidated && record.kind === "Reputação" ? "Reputação · histórico" : consolidated && isRecognizedTranscendent(record) ? "Lavor · Transcendente" : record.kind}</span>
                    {["Lavor", "Trama", "Fragmento", "Selo"].includes(record.kind) && (
                      <Button
                        className="tdv-expression-quick"
                        variant="ghost"
                        disabled={!canEdit || !c.ready || (consolidated && record.kind === "Lavor" && !record.id.startsWith("atlas:") && !isRecognizedTranscendent(record))}
                        onClick={() => onUse(record.id)}
                      >
                        Usar {record.name || record.kind}
                      </Button>
                    )}
                  </header>
                  <TdvInscription
                    label="Nome"
                    short
                    value={record.name}
                    disabled={!canEdit || record.id.startsWith("atlas:") || (consolidated && record.kind === "Reputação")}
                    onChange={(name) => patch({ ...record, name })}
                  />
                  {Object.entries(gruposDeCampos(record.kind)).concat(
                    [["Outros campos", Object.keys(record.fields).filter(k => !campos(record.kind).includes(k))]]
                  ).map(([grupo, keys]) => {
                    const visible = keys.filter(k => editingRecords[record.id] || record.fields[k]?.trim());
                    if (!visible.length) return null;
                    return <div key={grupo} className="tdv-record-chapter">{grupo && <h4>{grupo}</h4>}<div className="tdv-record-facts">
                    {visible
                      .map((field) => (
                        <TdvInscription
                          key={field}
                          label={field}
                          value={record.fields[field] ?? ""}
                          disabled={!canEdit || (consolidated && record.kind === "Reputação") || field === "Aquisição" || (record.kind === "Fragmento" && Boolean(fragmentIntegrity(record)) && ["Integridade", "Integridade máxima"].includes(field)) || ["Catálogo", "Edição"].includes(field)}
                          onChange={(value) =>
                            patch({ ...record, fields: { ...record.fields, [field]: value } })
                          }
                        />
                      ))}
                  </div></div>;
                  })}
                  {record.kind === "Fragmento" && c.foundation?.revision === "TDV-2026-11-23" &&
                    <TdvFragmentIntegrity record={record} canEdit={canEdit} onChange={patch} />}
                  <div className="tdv-record-actions">
                    {canEdit && !(consolidated && record.kind === "Reputação") && (
                      <Button
                        variant="ghost"
                        onClick={() =>
                          setEditingRecords((state) => ({
                            ...state,
                            [record.id]: !state[record.id],
                          }))
                        }
                      >
                        {editingRecords[record.id] ? "Concluir edição" : "Editar estrutura"}
                      </Button>
                    )}
                    {!(consolidated && record.kind === "Reputação") && <TdvRecordActions
                      character={c}
                      record={record}
                      canEdit={canEdit}
                      onChange={onChange}
                    />}
                    <TdvAction title="Gerenciar">
                      <p>Remover este registro não devolve PU nem remove aquisições do percurso.</p>
                      <Button
                        variant="destructive"
                        disabled={!canEdit || record.id.startsWith("atlas:")}
                        title={record.id.startsWith("atlas:") ? "Reverta a aquisição em Transformação para devolver os PU." : undefined}
                        onClick={() =>
                          onChange({
                            ...c,
                            records: c.records.filter((item) => item.id !== record.id),
                          })
                        }
                      >
                        Remover {record.name || record.kind}
                      </Button>
                    </TdvAction>
                  </div>
                </article>
              ))}
          </div>
          {!c.records.some((record) => group.kinds.includes(record.kind)) && (
            <p className="tdv-empty-reading">
              {group.id === "tdv-lavores"
                ? "Nenhum Lavor incorporado ou em aprendizado."
                : group.id === "tramas-fragmentos"
                  ? `Nenhum registro de ${phenomenon} vinculado.`
                  : "Sem registros nesta parte da trajetória."}
            </p>
          )}
        </Section>
        </Fragment>
      ))}
    </div>
  );
}

function TdvEquipmentEntry({
  record,
  fields,
  character: c,
  canEdit,
  onChange,
}: {
  record: TdvRecord;
  fields: readonly string[];
  character: TdvCharacter;
  canEdit: boolean;
  onChange: (c: TdvCharacter) => void;
}) {
  const [editing, setEditing] = useState(false);
  const primary = record.kind === "Arma" ? ["Família","Modo","Alcance","Manejo","Impacto","Quantidade"] : ["Volume","Espaços","Quantidade","Integridade"];
  const facts = [...new Set([...fields,...Object.keys(record.fields)])].filter(field => ["v0.9","v1.5"].includes(record.fields["Edição"]) && field === "Dados de dano" ? Boolean(record.fields[field]) : editing || record.fields[field]?.trim());
  const patch = (next: TdvRecord) =>
    onChange({ ...c, records: c.records.map((item) => (item.id === record.id ? next : item)) });
  const updatedWeapon = record.kind === "Arma" && record.fields["Edição"] === "v0.9"
    ? arsenalV15.items.find(item => item.id === record.fields.Catálogo) : undefined;
  return (
    <article className="tdv-equipment-entry">
      <TdvInscription
        label="Nome"
        short
        value={record.name}
        disabled={!canEdit}
        onChange={(name) => patch({ ...record, name })}
      />
      {!editing && <div className="tdv-equipment-summary">
        {primary.filter(field=>record.fields[field]?.trim()).map(field=><span key={field}><small>{field}</small><b>{record.fields[field]}</b></span>)}
      </div>}
      <details className="tdv-equipment-details" open={editing || undefined}>
      <summary>Detalhes e operações · {record.name || record.kind}</summary>
      <div className="tdv-record-facts">
        {facts.map((field) => (
            <TdvInscription
              key={field}
              label={field}
              value={record.fields[field] ?? ""}
              disabled={!canEdit || (["v0.9","v1.5"].includes(record.fields["Edição"]) && ["Catálogo", "Edição"].includes(field))}
              onChange={(value) =>
                patch({ ...record, fields: { ...record.fields, [field]: value } })
              }
            />
          ))}
      </div>
      <div className="tdv-record-actions">
        {canEdit && updatedWeapon && <Button variant="outline" onClick={() => patch({
          ...record, fields: { ...record.fields, Modo: record.fields.Modo || updatedWeapon.fields.Modo || "",
            Propriedades: record.fields.Propriedades || updatedWeapon.fields.Propriedades || "", Edição: "v1.5" },
        })}>Atualizar manejo v1.5</Button>}
        {canEdit && (
          <Button variant="ghost" onClick={() => setEditing((value) => !value)}>
            {editing ? "Concluir edição" : "Editar detalhes"}
          </Button>
        )}
        <TdvRecordActions character={c} record={record} canEdit={canEdit} onChange={onChange} />
        {canEdit && (
          <TdvAction title="Remover">
            <p>Retirar {record.name || record.kind} desta ficha?</p>
            <DialogClose asChild>
              <Button
                variant="destructive"
                onClick={() =>
                  onChange({ ...c, records: c.records.filter((item) => item.id !== record.id) })
                }
              >
                Remover item
              </Button>
            </DialogClose>
          </TdvAction>
        )}
      </div>
      </details>
    </article>
  );
}


function TdvFragmentIntegrity({ record, canEdit, onChange }: {
  record: TdvRecord; canEdit: boolean; onChange: (record: TdvRecord) => void;
}) {
  const profile = fragmentIntegrity(record);
  if (!profile) return null;
  const current = profile.current;
  return <div className="tdv-cargo-reading">
    <strong>Integridade · {current ?? "A revisar"} / {profile.max}</strong>
    <p>{current === 0 ? "Padrão disperso. A função tessitural cessou." : "Desgaste e restauro reconhecidos pela mesa; Selagem não restaura Integridade."}</p>
    <div className="tdv-actions">
      <Button variant="outline" disabled={!canEdit || current === null || current === 0}
        onClick={() => current !== null && current > 0 && onChange(changeFragmentIntegrity(record, current - 1))}>Registrar desgaste −1</Button>
      <Button variant="outline" disabled={!canEdit || current === null || current === 0 || current === profile.max}
        onClick={() => current !== null && current > 0 && current < profile.max && onChange(changeFragmentIntegrity(record, current + 1))}>Restauro confirmado +1</Button>
      {current === null && <TdvAction title="Revisar Integridade inicial" disabled={!canEdit}><p>Confirme o valor preservado na mesa; não presuma um Fragmento intacto.</p>
        <div className="tdv-actions">{Array.from({ length: profile.max + 1 }, (_, n) => <Button key={n} variant="outline" onClick={() => onChange(changeFragmentIntegrity(record, n))}>{n}</Button>)}</div>
      </TdvAction>}
    </div>
  </div>;
}
