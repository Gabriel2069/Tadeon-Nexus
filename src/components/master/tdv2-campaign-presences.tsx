import { TdvEncounterTrace } from "./tdv-encounter-trace";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FioIcon } from "@/components/sheet/fio-icon";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { TdvField, TdvSelect } from "@/components/sheet/tdv2-fields";
import { OPPOSITION_FIELDS } from "@/lib/tdv2-master";
import type { MasterNpc, MasterThreat } from "@/lib/master-data";
export interface CampaignRules {
  kind: "Figurante" | "Adversário" | "Ameaça";
  magnitude?: number;
  fields: Record<string, string>;
}
type Presence = MasterNpc | MasterThreat;
const draft = (item: Presence, threat: boolean): CampaignRules =>
  item.tdv2 ?? {
    kind: threat ? "Ameaça" : "Adversário",
    fields: {
      Intenção: String(
        (item as MasterNpc).conviction ?? (item as MasterThreat).manifestation ?? "",
      ),
      "Consequência típica": String((item as MasterThreat).stitchConsequence ?? ""),
      "Notas privadas": (item as MasterThreat).notes ?? (item as MasterNpc).description ?? "",
    },
  };
export function Tdv2CampaignPresences<T extends Presence>({
  items,
  onChange,
  create,
  threat = false,
  reference,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  create: () => T;
  threat?: boolean;
  reference: ReactNode;
}) {
  const [id, setId] = useState<string | null>(null),
    active = items.find((i) => i.id === id),
    rules = active ? draft(active, threat) : null;
  const [query, setQuery] = useState("");
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  const filtered = items.filter((item) => normalize(item.name + " " + draft(item, threat).kind).includes(normalize(query.trim())));
  const patch = (change: Partial<T>) =>
    onChange(items.map((i) => (i.id === id ? { ...i, ...change } : i)));
  return (
    <div className="tdv-master-presences space-y-4">
      <div className="tdv-actions">
        <h2 className="font-cinzel text-xl">
          {threat ? "Ameaças da campanha" : "Elenco da campanha"}
        </h2>
        <Button
          onClick={() => {
            const item = create();
            onChange([...items, item]);
            setId(item.id);
          }}
        >
          {threat ? "Nova Ameaça" : "Novo NPC"}
        </Button>
      </div>
      <p className="tdv-note">
        Presenças, vínculos com cenas e registros existentes permanecem. Defina capacidades e
        consequências pela intervenção; Magnitude não compra orçamento, dano ou bônus.
      </p>
      {items.length > 0 && (
        <div className="tdv-master-presence-search">
          <label htmlFor="master-presence-search">Buscar presença</label>
          <Input id="master-presence-search" type="search" placeholder="Nome ou tipo" value={query} onChange={(event) => setQuery(event.target.value)} />
          <small role="status">{filtered.length} de {items.length}</small>
        </div>
      )}
      <div className="tdv-folios">
        {filtered.map((item) => {
          const r = draft(item, threat);
          return (
            <Card key={item.id} className="tdv-master-presence-card p-4" data-kind={r.kind}>
              <div className="tdv-master-presence-heading">
                <FioIcon name={r.kind === "Ameaça" ? "Pressão" : "Guarda"} />
                <div>
                  <h3 className="font-cinzel text-lg">{item.name || "Presença sem nome"}</h3>
                  <small>{r.kind}</small>
                </div>
              </div>
              {r.kind === "Ameaça" && r.magnitude !== undefined ? (
                <div className="tdv-master-presence-scale">
                  <span>Magnitude <strong>{r.magnitude}</strong></span>
                  <div aria-hidden="true">{[1, 2, 3, 4].map((level) => <span key={level} data-filled={level <= (r.magnitude ?? 0)} />)}</div>
                </div>
              ) : <p className="tdv-note">Capacidades {r.kind === "Ameaça" ? "em revisão" : "por intervenção"}</p>}
              {r.fields.Intenção && <p className="tdv-note tdv-master-presence-intent">{r.fields.Intenção}</p>}
              <Button variant="outline" onClick={() => setId(item.id)}>
                Editar {item.name}
              </Button>
            </Card>
          );
        })}
      </div>
      {!filtered.length && <p className="tdv-master-presence-empty">{items.length ? "Nenhuma presença corresponde à busca." : "Nenhuma presença registrada."}</p>}
      {active && rules && (
        <Dialog open onOpenChange={(open) => !open && setId(null)}>
          <DialogContent className="tdv-master-presence-dialog max-h-[90dvh] overflow-y-auto max-w-3xl" data-kind={rules.kind}>
            <DialogHeader>
              <DialogTitle>{active.name}</DialogTitle>
              <DialogDescription>
                Parâmetros TdV II e continuidade desta presença na campanha.
              </DialogDescription>
            </DialogHeader>
            <TdvField
              label="Nome da presença"
              value={active.name}
              short
              onChange={(name) => patch({ name } as Partial<T>)}
            />
            <div className="tdv-grid">
              <TdvSelect
                label="Tipo de presença"
                value={rules.kind}
                options={["Figurante", "Adversário", "Ameaça"]}
                onChange={(kind) =>
                  patch({ tdv2: { ...rules, kind: kind as CampaignRules["kind"] } } as Partial<T>)
                }
              />
              {rules.kind === "Ameaça" && (
                <TdvSelect
                  label="Magnitude TdV II"
                  value={rules.magnitude === undefined ? "Definir escala" : String(rules.magnitude)}
                  options={["Definir escala", "0", "1", "2", "3", "4"]}
                  onChange={(v) =>
                    patch({
                      tdv2: { ...rules, magnitude: v === "Definir escala" ? undefined : Number(v) },
                    } as Partial<T>)
                  }
                />
              )}
            </div>
            <div className="tdv-grid">
              {OPPOSITION_FIELDS.map((field) => (
                <TdvField
                  key={field}
                  label={field}
                  value={rules.fields[field] ?? ""}
                  onChange={(value) =>
                    patch({
                      tdv2: { ...rules, fields: { ...rules.fields, [field]: value } },
                    } as Partial<T>)
                  }
                />
              ))}
            </div>
            <Button
              variant="destructive"
              onClick={() => {
                onChange(items.filter((i) => i.id !== active.id));
                setId(null);
              }}
            >
              Excluir presença
            </Button>
          </DialogContent>
        </Dialog>
      )}
      <details className="tdv-disclosure">
        <summary>Referência e ferramentas da edição anterior</summary>
        {reference}
      </details>
    </div>
  );
}
export function Tdv2EncounterPlan({
  notes,
  onChange,
  players,
  npcs,
  threats,
  reference,
}: {
  notes: string;
  onChange: (v: string) => void;
  players: { id: string; name: string }[];
  npcs: MasterNpc[];
  threats: MasterThreat[];
  reference: ReactNode;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <div className="tdv-master-encounter space-y-4">
      <h2 className="font-cinzel text-xl">Balanço da situação</h2>
      <div className="tdv-folios">
        {[
          ["Oposição", "Guarda", "Intenção e capacidade para impedir a mudança"],
          ["Pressão de continuidade", "Pressão", "O que se deteriora e qual Ruptura foi anunciada"],
          ["Complexidade de resolução", "Selagem", "Acesso, intervenções e estabilização"],
        ].map(([title, icon, description]) => (
          <Card className="tdv-master-encounter-factor p-4" key={title} data-factor={icon}>
            <FioIcon name={icon} />
            <h3>{title}</h3>
            <p>{description}</p>
          </Card>
        ))}
      </div>
      <div className="tdv-actions">
        {[...players, ...npcs, ...threats].map((item) => (
          <Button
            key={item.id}
            variant="outline"
            className="tdv-master-encounter-choice"
            aria-pressed={selected.includes(item.id)}
            onClick={() =>
              setSelected(
                selected.includes(item.id)
                  ? selected.filter((id) => id !== item.id)
                  : [...selected, item.id],
              )
            }
          >
            {item.name}
          </Button>
        ))}
      </div>
      <p className="tdv-note">
        {selected.length} participantes ou presenças em foco. Escalas não são somadas em um Rank de
        grupo ou orçamento universal.
      </p>
      <TdvEncounterTrace
        participants={[...players, ...npcs, ...threats]
          .filter((item) => selected.includes(item.id))
          .map((item) => item.name)}
        notes={notes}
        onChange={onChange}
      />
      <TdvField
        label="Plano do encontro: oposição, Pressão e complexidade"
        value={notes}
        onChange={onChange}
      />
      <details className="tdv-disclosure">
        <summary>Referência de cálculos anteriores</summary>
        {reference}
      </details>
    </div>
  );
}
