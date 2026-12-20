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
import { TdvField } from "@/components/sheet/tdv2-fields";
import { TdvPresenceFields, TdvPresenceScale } from "./tdv2-presence-fields";
import {
  MAGNITUDES,
  presenceMagnitude,
  presenceMold,
  selectPresenceMold,
  threatBudget,
} from "@/lib/tdv2-presence";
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
export function PreviousEdition({ title, children }: { title: string; children: ReactNode }) {
  const [visited, setVisited] = useState(false);
  return (
    <details
      className="tdv-disclosure tdv-master-archive"
      onToggle={(event) => {
        if (event.currentTarget.open) setVisited(true);
      }}
    >
      <summary>{title}</summary>
      <p className="tdv-note">
        Edição anterior · Consulte aqui os registros antigos. As escalas anteriores não definem a
        Magnitude vigente.
      </p>
      {visited && children}
    </details>
  );
}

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
  const [removing, setRemoving] = useState(false);
  const [query, setQuery] = useState("");
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR");
  const filtered = items.filter((item) =>
    normalize(
      item.name + " " + (presenceMold(draft(item, threat)) ?? draft(item, threat).kind),
    ).includes(normalize(query.trim())),
  );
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
            onChange([
              ...items,
              {
                ...item,
                tdv2: selectPresenceMold(draft(item, threat), threat ? "Ameaça" : "Incidental"),
              },
            ]);
            setId(item.id);
          }}
        >
          {threat ? "Nova Ameaça" : "Novo NPC"}
        </Button>
      </div>
      <p className="tdv-note">
        Presenças, vínculos com cenas e registros existentes permanecem. Defina capacidades e
        consequências pela intervenção. A Magnitude I a XX determina PP, Guarda e Entalhes de
        construção; Enredamento é independente.
      </p>
      {items.length > 0 && (
        <div className="tdv-master-presence-search">
          <label htmlFor="master-presence-search">Buscar presença</label>
          <Input
            id="master-presence-search"
            type="search"
            placeholder="Nome ou tipo"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <small role="status">
            {filtered.length} de {items.length}
          </small>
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
                  <small>{presenceMold(r) ?? "Molde a revisar"}</small>
                </div>
              </div>
              <TdvPresenceScale record={r} />
              {r.fields.Intenção && (
                <p className="tdv-note tdv-master-presence-intent">{r.fields.Intenção}</p>
              )}
              <Button variant="outline" onClick={() => setId(item.id)}>
                Editar {item.name}
              </Button>
            </Card>
          );
        })}
      </div>
      {!filtered.length && (
        <p className="tdv-master-presence-empty">
          {items.length ? "Nenhuma presença corresponde à busca." : "Nenhuma presença registrada."}
        </p>
      )}
      {active && rules && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setId(null);
              setRemoving(false);
            }
          }}
        >
          <DialogContent
            className="tdv-master-presence-dialog max-h-[90dvh] overflow-y-auto max-w-3xl"
            data-kind={rules.kind}
          >
            <DialogHeader>
              <DialogTitle>{active.name || "Presença sem nome"}</DialogTitle>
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
            <TdvPresenceFields record={rules} onChange={(tdv2) => patch({ tdv2 } as Partial<T>)} />
            {removing ? (
              <div className="tdv-master-confirm" role="group" aria-label="Confirmar exclusão">
                <p role="alert">Excluir {active.name || "esta presença"} da campanha?</p>
                <Button variant="outline" onClick={() => setRemoving(false)}>
                  Cancelar
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    onChange(items.filter((i) => i.id !== active.id));
                    setRemoving(false);
                    setId(null);
                  }}
                >
                  Confirmar exclusão
                </Button>
              </div>
            ) : (
              <Button variant="destructive" onClick={() => setRemoving(true)}>
                Excluir presença
              </Button>
            )}
          </DialogContent>
        </Dialog>
      )}
      <PreviousEdition title="Referência e ferramentas da edição anterior">
        {reference}
      </PreviousEdition>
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
  const groups = [
    { title: "Personagens", icon: "Impulso", items: players },
    { title: "NPCs", icon: "Guarda", items: npcs },
    { title: "Ameaças", icon: "Pressão", items: threats },
  ].map((group) => ({
    ...group,
    items: group.items.map((item) => ({
      key: group.title + ":" + item.id,
      name: item.name || "Sem nome",
    })),
  }));
  const focused = groups.flatMap((group) =>
    group.items.filter((item) => selected.includes(item.key)),
  );
  const targets = [
    ...npcs.map((item) => ({ item, prefix: "NPCs:" })),
    ...threats.map((item) => ({ item, prefix: "Ameaças:" })),
  ].flatMap(({ item, prefix }) => {
    if (!item.tdv2 || !selected.includes(prefix + item.id)) return [];
    const magnitude = presenceMagnitude(item.tdv2);
    const budget = threatBudget(item.tdv2);
    if (!magnitude || !budget) return [];
    const current = item.tdv2.fields["PP atuais"] ?? "";
    const hasCurrent = /^[0-9]+$/.test(current) && Number(current) <= budget.maximum;
    const pp = hasCurrent ? Number(current) : budget.maximum;
    const source = hasCurrent ? "PP atuais" : "PP máximos";
    return [
      {
        id: prefix + item.id,
        label: [
          item.name || "Sem nome",
          MAGNITUDES[magnitude - 1],
          pp + " " + source,
          "Guarda " + budget.guardTotal,
        ].join(" · "),
        magnitude,
        pp,
        guard: budget.guardTotal,
      },
    ];
  });
  const toggle = (keys: string[]) =>
    setSelected((previous) => {
      const rest = previous.filter((key) => !keys.includes(key));
      return keys.every((key) => previous.includes(key)) ? rest : [...rest, ...keys];
    });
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
      <div className="tdv-master-caption">
        <h3>Composição do encontro</h3>
        <span role="status">{focused.length} em foco</span>
      </div>
      <div className="tdv-encounter-groups">
        {groups.map(({ title, icon, items }) => {
          const count = items.filter((item) => selected.includes(item.key)).length;
          return (
            <section key={title} aria-label={title} data-side={icon}>
              <h4>
                <FioIcon name={icon} />
                {title}
                <span>
                  {count}/{items.length}
                </span>
              </h4>
              {items.length ? (
                <>
                  <Button variant="ghost" onClick={() => toggle(items.map((item) => item.key))}>
                    {count === items.length ? "Limpar grupo" : "Selecionar grupo"}
                  </Button>
                  <div className="tdv-encounter-list">
                    {items.map((item) => (
                      <Button
                        key={item.key}
                        variant="outline"
                        className="tdv-master-encounter-choice"
                        aria-pressed={selected.includes(item.key)}
                        onClick={() => toggle([item.key])}
                      >
                        <span aria-hidden="true" className="tdv-focus-mark" />
                        {item.name}
                      </Button>
                    ))}
                  </div>
                </>
              ) : (
                <p>Nenhum registro.</p>
              )}
            </section>
          );
        })}
      </div>
      <p className="tdv-note">
        A seleção é temporária. Anote a hipótese no plano e use Salvar painel para guardar os nomes
        e a estimativa.
      </p>
      <TdvEncounterTrace
        participants={focused.map((item) => item.name)}
        targets={targets}
        notes={notes}
        onChange={onChange}
      />
      <TdvField
        label="Plano do encontro: oposição, Pressão e complexidade"
        value={notes}
        onChange={onChange}
      />
      <PreviousEdition title="Referência de cálculos anteriores">{reference}</PreviousEdition>
    </div>
  );
}
