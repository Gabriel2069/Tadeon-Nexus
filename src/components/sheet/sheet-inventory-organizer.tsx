import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

interface RpcResult<T> {
  data: T | null;
  error: { message?: string } | null;
}

interface RpcClient {
  rpc(name: string, args?: Record<string, unknown>): PromiseLike<RpcResult<unknown>>;
}

interface InventoryEntry {
  id?: string;
  nome?: string;
  descricao?: string;
  espaco?: number;
}

interface InventoryContainer {
  id: string;
  name: string;
  parent_id: string | null;
}

interface InventoryPlacement {
  item_id: string;
  container_id: string | null;
}

interface InventoryOrganization {
  items: InventoryEntry[];
  containers: InventoryContainer[];
  placements: InventoryPlacement[];
}

function rpcClient() {
  return supabase as unknown as RpcClient;
}

function normalizeOrganization(value: unknown): InventoryOrganization {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    items: Array.isArray(source.items) ? (source.items as InventoryEntry[]) : [],
    containers: Array.isArray(source.containers) ? (source.containers as InventoryContainer[]) : [],
    placements: Array.isArray(source.placements) ? (source.placements as InventoryPlacement[]) : [],
  };
}

type OrganizerProps = { sheetId: string; canEdit: boolean; beforeOpen?: () => Promise<boolean> };
export function SheetInventoryOrganizer(props: OrganizerProps) {
  // Uma troca de ficha invalida leituras e escritas da interface anterior.
  return <InventoryOrganizer key={props.sheetId} {...props} />;
}
function InventoryOrganizer({ sheetId, canEdit, beforeOpen }: OrganizerProps) {
  const trigger = useRef<HTMLButtonElement>(null);
  const active = useRef(true);
  const readVersion = useRef(0);
  const mutation = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [organization, setOrganization] = useState<InventoryOrganization>({
    items: [],
    containers: [],
    placements: [],
  });
  const [newName, setNewName] = useState("");
  const [parentId, setParentId] = useState("");
  const [location, setLocation] = useState("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [confirmRemoval, setConfirmRemoval] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!sheetId) return;
    const version = ++readVersion.current;
    setLoading(true);
    setLoadFailed(false);
    try {
      const result = await rpcClient().rpc("get_sheet_inventory_organization", { p_sheet_id: sheetId });
      if (!active.current || version !== readVersion.current) return;
      if (result.error) throw result.error;
      setOrganization(normalizeOrganization(result.data));
    } catch {
      if (!active.current || version !== readVersion.current) return;
      setLoadFailed(true);
      toast.error("Não foi possível carregar a organização do inventário.");
    } finally {
      if (active.current && version === readVersion.current) setLoading(false);
    }
  }, [sheetId]);

  useEffect(() => {
    if (open) void load();
    return () => { readVersion.current += 1; };
  }, [load, open]);

  const containerPaths = useMemo(() => {
    const byId = new Map(organization.containers.map((container) => [container.id, container]));
    const resolve = (container: InventoryContainer, seen = new Set<string>()): string => {
      if (!container.parent_id || seen.has(container.id)) return container.name;
      seen.add(container.id);
      const parent = byId.get(container.parent_id);
      return parent ? `${resolve(parent, seen)} / ${container.name}` : container.name;
    };
    return new Map(organization.containers.map((container) => [container.id, resolve(container)]));
  }, [organization.containers]);

  const placementByItem = useMemo(
    () =>
      new Map(
        organization.placements.map((placement) => [placement.item_id, placement.container_id]),
      ),
    [organization.placements],
  );

  const containers = [...organization.containers].sort((a, b) =>
    (containerPaths.get(a.id) ?? a.name).localeCompare(containerPaths.get(b.id) ?? b.name, "pt-BR"));
  const containerIds = new Set(containers.map(container => container.id));
  const entries = organization.items.map((item, index) => {
    const id = item.id || `legacy-item-${index}`;
    const placement = placementByItem.get(id);
    return { item, id, label: item.nome?.trim() || `Item ${index + 1}`,
      location: placement && containerIds.has(placement) ? placement : "loose" };
  });
  const fold = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  const visibleEntries = entries.filter(entry =>
    (location === "all" || location === entry.location) &&
    fold([entry.label, entry.item.descricao, containerPaths.get(entry.location)].filter(Boolean).join(" ")).includes(fold(query.trim())),
  );
  const unplaced = entries.filter(entry => entry.location === "loose").length;
  const countAt = (id: string) => entries.filter(entry => entry.location === id).length;
  const groups = [{ id: "loose", name: "Sem recipiente" }, ...containers]
    .map(group => ({ ...group, entries: visibleEntries.filter(entry => entry.location === group.id) }))
    .filter(group => group.entries.length);
  const locked = !canEdit || busy || loading || loadFailed;

  const perform = async (message: string, operation: () => Promise<void>) => {
    if (locked || mutation.current || !sheetId) return;
    mutation.current = true;
    setBusy(true);
    try { await operation(); }
    catch { if (active.current) toast.error(message); }
    finally {
      mutation.current = false;
      if (active.current) setBusy(false);
    }
  };

  const createContainer = () => perform("Não foi possível criar o recipiente.", async () => {
    if (!newName.trim()) return;
    const result = await rpcClient().rpc("create_sheet_inventory_container", {
      p_sheet_id: sheetId,
      p_name: newName.trim(),
      p_parent_id: parentId || null,
    });
    if (result.error) throw result.error;
    if (!active.current) return;
    setNewName("");
    setParentId("");
    await load();
  });

  const placeItem = (itemId: string, containerId: string) => perform("Não foi possível mover o item.", async () => {
    const result = await rpcClient().rpc("place_sheet_inventory_item", {
      p_sheet_id: sheetId,
      p_item_id: itemId,
      p_container_id: containerId || null,
    });
    if (result.error) throw result.error;
    if (!active.current) return;
    setOrganization((current) => ({
      ...current,
      placements: [
        ...current.placements.filter((placement) => placement.item_id !== itemId),
        ...(containerId ? [{ item_id: itemId, container_id: containerId }] : []),
      ],
    }));
  });

  const deleteContainer = (containerId: string) => perform("Não foi possível remover o recipiente.", async () => {
    const result = await rpcClient().rpc("delete_sheet_inventory_container", { p_container_id: containerId });
    if (result.error) throw result.error;
    if (!active.current) return;
    setConfirmRemoval(null);
    setLocation("all");
    setParentId("");
    await load();
  });

  if (!sheetId) return null;

  return (
    <>
      <Button
        ref={trigger}
        size="sm"
        variant="ghost"
        className="tadeon-inventory-organize-button gap-1.5"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Organizar inventário"
        onClick={async () => {
          if ((!beforeOpen || (await beforeOpen())) && active.current) { setQuery(""); setLocation("all"); setConfirmRemoval(null); setOpen(true); }
        }}
        title="Organizar itens em recipientes sem alterar os itens originais"
      >
        <span className="tdv-official-sign tdv-organizer-sign" style={{maskImage:"url(/icons/fio-mestre/malha.svg)"}} aria-hidden="true" />
        <span>Organizar</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="tdv-organizer-dialog max-h-[88dvh] max-w-3xl overflow-y-auto"
          onCloseAutoFocus={event => {
            if (trigger.current?.isConnected) {
              event.preventDefault();
              trigger.current.focus({ preventScroll: true });
            }
          }}>
          <DialogHeader>
            <DialogTitle>
              <span className="tdv-official-sign tdv-organizer-sign" style={{maskImage:"url(/icons/fio-mestre/malha.svg)"}} aria-hidden="true" />
              Organização do inventário
            </DialogTitle>
            <DialogDescription>Distribua os itens entre recipientes e seus compartimentos. A organização não altera a carga nem os registros originais.</DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="tdv-organizer-status" role="status">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando inventário…
            </div>
          ) : loadFailed ? (
            <div className="tdv-organizer-status" role="alert">
              <p>Não foi possível consultar o inventário.</p><Button onClick={() => void load()}>Tentar novamente</Button>
            </div>
          ) : (
            <div className="tdv-organizer-body" aria-busy={busy}>
              <div className="tdv-organizer-summary" aria-label="Resumo da organização">
                <div><strong>{entries.length}</strong><small>Itens</small></div>
                <div><strong>{containers.length}</strong><small>Recipientes</small></div>
                <div data-unplaced={unplaced > 0}><strong>{unplaced}</strong><small>Sem recipiente</small></div>
              </div>
              <div className="tdv-organizer-workspace">
                <section className="tdv-organizer-locations" aria-label="Locais de armazenamento">
                  <h3>Recipientes</h3>
                  <div className="tdv-organizer-tree">
                    {[{id:"all",name:"Todos os itens",parent_id:null},{id:"loose",name:"Sem recipiente",parent_id:null},...containers].map(container => (
                      <div className="tdv-organizer-node" key={container.id}>
                        <button type="button" className="tdv-organizer-location" aria-pressed={location === container.id}
                          onClick={() => setLocation(container.id)} data-nested={Boolean(container.parent_id)}>
                          <span className="tdv-official-sign" style={{maskImage:`url(/icons/fio-mestre/${container.id === "all" ? "malha" : container.parent_id ? "dobra" : "fio"}.svg)`}} aria-hidden="true" />
                          <span><strong>{container.name}</strong>{container.parent_id && <small>{containerPaths.get(container.parent_id)}</small>}</span>
                          <b>{container.id === "all" ? entries.length : countAt(container.id)}</b>
                        </button>
                        {canEdit && container.id !== "all" && container.id !== "loose" && (
                          <button type="button" className="tdv-organizer-remove" disabled={locked}
                            aria-label={`Remover ${container.name}`} onClick={() => setConfirmRemoval(container.id)}>
                            <Trash2 aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {confirmRemoval && (
                    <div className="tdv-organizer-confirm" role="alert">
                      <strong>Remover {containers.find(container => container.id === confirmRemoval)?.name}?</strong>
                      <p>Os itens originais permanecem no inventário. A organização deste recipiente será retirada.</p>
                      <div className="tdv-actions"><Button variant="ghost" onClick={() => setConfirmRemoval(null)}>Cancelar</Button>
                        <Button variant="destructive" disabled={locked} onClick={() => void deleteContainer(confirmRemoval)}>Confirmar remoção</Button></div>
                    </div>
                  )}
                  {canEdit && (
                    <details className="tdv-organizer-create" open={containers.length === 0 || undefined}>
                      <summary><span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/dobra.svg)"}} aria-hidden="true" />Novo recipiente</summary>
                      <div>
                        <label>Nome<Input value={newName} onChange={event => setNewName(event.target.value)}
                          aria-label="Nome do recipiente" placeholder="Mochila, bolsa, caixa…" maxLength={120} disabled={locked} /></label>
                        <label>Dentro de<select value={parentId} onChange={event => setParentId(event.target.value)} aria-label="Recipiente pai" disabled={locked}>
                          <option value="">Sem recipiente pai</option>
                          {containers.map(container => <option key={container.id} value={container.id}>{containerPaths.get(container.id) ?? container.name}</option>)}
                        </select></label>
                        <Button onClick={() => void createContainer()} disabled={locked || !newName.trim()}>Criar</Button>
                      </div>
                    </details>
                  )}
                </section>
                <section className="tdv-organizer-contents" aria-label="Itens do inventário">
                  <div className="tdv-organizer-content-heading">
                    <h3>{location === "all" ? "Todos os itens" : location === "loose" ? "Sem recipiente" : containers.find(container => container.id === location)?.name ?? "Recipiente"}</h3>
                    <span>{visibleEntries.length} {visibleEntries.length === 1 ? "item" : "itens"}</span>
                  </div>
                  <Input type="search" aria-label="Buscar itens do inventário" placeholder="Buscar item ou descrição…" value={query} onChange={event => setQuery(event.target.value)} />
                  {!visibleEntries.length && <p className="tdv-organizer-empty" role="status">{entries.length ? "Nenhum item nesta seleção." : "Não há itens para organizar ainda."}</p>}
                  {groups.map(group => (
                    <div className="tdv-organizer-group" key={group.id}>
                      {location === "all" && <h4>{containerPaths.get(group.id) ?? group.name} <small>{group.entries.length}</small></h4>}
                      {group.entries.map(({item,id,label}) => (
                        <div key={id} className="tadeon-inventory-placement-row">
                          <span className="tdv-official-sign tdv-organizer-item-sign" style={{maskImage:"url(/icons/fio-mestre/fio.svg)"}} aria-hidden="true" />
                          <div className="tdv-organizer-item-copy">
                            <strong>{label}</strong>
                            <small>{typeof item.espaco === "number" ? `${item.espaco} ${item.espaco === 1 ? "espaço" : "espaços"}` : "Espaços não classificados"}</small>
                            {item.descricao?.trim() && <p>{item.descricao.trim()}</p>}
                          </div>
                          <label className="tdv-organizer-move">Mover para
                            <select value={containerIds.has(placementByItem.get(id) ?? "") ? placementByItem.get(id) ?? "" : ""} disabled={locked} onChange={event => void placeItem(id,event.target.value)}
                              aria-label={`Recipiente de ${label}`}>
                              <option value="">Sem recipiente</option>
                              {containers.map(container => <option key={container.id} value={container.id}>{containerPaths.get(container.id) ?? container.name}</option>)}
                            </select>
                          </label>
                        </div>
                      ))}
                    </div>
                  ))}
                </section>
              </div>
              {busy && <div className="tdv-organizer-saving" role="status"><Loader2 className="h-4 w-4 animate-spin" /> Atualizando organização…</div>}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
