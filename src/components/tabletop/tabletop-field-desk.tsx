import { useMemo, useRef, useState, type PointerEvent } from "react";
import { alignBoardPoints, clampBoardPoint, defaultBoardPoint, BOARD_WIDTH, BOARD_HEIGHT, CARD_WIDTH, CARD_HEIGHT, type BoardPoint } from "@/lib/tabletop/tabletop-board-layout";
import { atlasToPng, createAtlas, ATLAS_WIDTH, ATLAS_HEIGHT, ATLAS_PALETTE } from "@/lib/tabletop/tabletop-atlas";
import { BookOpen, ChevronDown, ChevronUp, Download, ExternalLink, Map as MapIcon, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MasterSigil, TabletopSigil } from "@/components/section-symbols";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { knowledgeService } from "@/lib/knowledge/knowledge-service";
import type { Json } from "@/integrations/supabase/types";
import { Textarea } from "@/components/ui/textarea";

type Note = { id: string; title: string; text: string; entityId?: string; links?: string[]; position?: BoardPoint };
const LIMIT = 80;
const MAX_FILE = 2 * 1024 * 1024;

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}

/** Data only: never evaluate imported content or resolve external links. */
export function readFieldNotes(raw: unknown): Omit<Note, "id">[] {
  const data = record(raw);
  if (data.type === "excalidraw" && Array.isArray(data.elements)) {
    return data.elements.filter((item) => {
      const e = record(item);
      return e.type === "text" && !e.isDeleted && typeof e.text === "string" && e.text.trim();
    }).slice(0, LIMIT).map((item) => {
      const e = record(item);
      const text = String(e.text).slice(0, 4000);
      return { title: text.split("\n")[0].slice(0, 120), text };
    });
  }
  if (data.type !== "tadeon-field-notes" || data.version !== 1 || !Array.isArray(data.notes))
    throw new Error("Formato de quadro não reconhecido.");
  return data.notes.slice(0, LIMIT).map((item) => {
    const e = record(item);
    if (typeof e.title !== "string" || typeof e.text !== "string") throw new Error("Cartão inválido.");
    return { title: e.title.slice(0, 120), text: e.text.slice(0, 4000) };
  });
}

/** Versioned board data; preserve only validated primitives and internal references. */
export function restoreFieldBoard(raw: unknown): Note[] {
  const source = record(raw);
  const incoming = readFieldNotes(raw);
  if (source.type !== "tadeon-field-notes" || !Array.isArray(source.notes)) throw new Error("Registro de prancheta inválido.");
  const entries = source.notes.slice(0, LIMIT);
  const ids = new Set<string>();
  const result: Note[] = incoming.map((note, index) => {
    const original = record(entries[index]);
    const id = original.id;
    if (typeof id !== "string" || !id || id.length > 100 || ids.has(id)) throw new Error("Identidade de pista inválida.");
    ids.add(id);
    const p = record(original.position);
    return { ...note, id,
      position: typeof p.x === "number" && typeof p.y === "number" ? clampBoardPoint({ x: p.x, y: p.y }) : defaultBoardPoint(index),
      ...(typeof original.entityId === "string" && original.entityId.length <= 100 ? { entityId: original.entityId } : {}),
    };
  });
  return result.map((note, index) => {
    const links = record(entries[index]).links;
    return { ...note, links: Array.isArray(links) ? [...new Set(links.filter((id): id is string =>
      typeof id === "string" && id !== note.id && ids.has(id)))].slice(0, LIMIT) : [] };
  });
}
type BoardArchive = { id: string; title: string; updatedAt: string };
type DirectionModule = "atmosphere" | "space" | "cast";
type DirectionTool = "structure" | "light" | "fog_reveal" | "fog_hide";
type FogShape = "brush" | "rectangle" | "ellipse" | "polygon";
type DirectionState = {
  levels: { id: string; name: string; visible: boolean }[];
  levelId: string | null;
  walls: number;
  lights: number;
  fogEnabled: boolean;
  fogStrokes: number;
  pending: boolean;
};
const DIRECTION_LABELS: Record<DirectionModule, string> = {
  atmosphere: "Atmosfera",
  space: "Arquitetura e visibilidade",
  cast: "Elenco da cena",
};

export function TabletopFieldDesk({ canEdit, onLibrary, onSpace, onMaster, onMap, onFindEntity, entities, illumination, canAdjustLight, onIllumination, archiveScope, direction, onLevel, onActivateTool }: {
  canEdit: boolean;
  archiveScope: { workspaceId: string; campaignId: string; sceneId: string; sceneName: string } | null;
  onLibrary: () => void;
  onSpace: () => void;
  onMaster: () => void;
  onMap: (file: File) => Promise<void>;
  onFindEntity: (id: string) => void;
  illumination: number;
  canAdjustLight: boolean;
  onIllumination: (value: number) => void;
  entities: { id: string; label: string; type: string; hidden: boolean; levelId?: string | null }[];
  direction: DirectionState;
  onLevel: (id: string) => void;
  onActivateTool: (tool: DirectionTool, shape: FogShape) => void;
}) {
  const [open, setOpen] = useState(false);
  const [moduleOrder, setModuleOrder] = useState<DirectionModule[]>(["atmosphere", "space", "cast"]);
  const [collapsedModules, setCollapsedModules] = useState<DirectionModule[]>([]);
  const [castQuery, setCastQuery] = useState("");
  const [castFloorOnly, setCastFloorOnly] = useState(false);
  const [fogShape, setFogShape] = useState<FogShape>("brush");
  const filteredCast = entities.filter((entity) => (!castFloorOnly || !direction.levelId || !entity.levelId || entity.levelId === direction.levelId)
    && entity.label.toLocaleLowerCase("pt-BR").includes(castQuery.trim().toLocaleLowerCase("pt-BR")));
  const shiftModule = (module: DirectionModule, offset: number) => setModuleOrder((current) => {
    const index = current.indexOf(module), target = index + offset;
    if (target < 0 || target >= current.length) return current;
    const next = [...current];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
  const [notes, setNotes] = useState<Note[]>([]);
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const [message, setMessage] = useState("");
  const [archives, setArchives] = useState<BoardArchive[]>([]);
  const [archiveId, setArchiveId] = useState("");
  const [archiveBusy, setArchiveBusy] = useState(false);
  const archiveLock = useRef(false);
  const [archiveMessage, setArchiveMessage] = useState("");
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [restoreConfirm, setRestoreConfirm] = useState(false);
  const archiveScopeKey = JSON.stringify(archiveScope);
  const currentScope = useRef(archiveScopeKey);
  currentScope.current = archiveScopeKey;
  const archiveTask = async (action: () => Promise<void>) => {
    if (archiveLock.current || !archiveScope) return;
    archiveLock.current = true;
    setArchiveBusy(true);
    setArchiveMessage("");
    try { await action(); }
    catch (error) {
      if (currentScope.current === archiveScopeKey) setArchiveMessage(error instanceof Error ? error.message : "Não foi possível acessar o Nexus.");
    } finally {
      archiveLock.current = false;
      setArchiveBusy(false);
    }
  };
  const readArchives = async () => {
    if (!archiveScope) return;
    const scope = archiveScope;
    const matches: BoardArchive[] = [];
    for (let page = 0; page < 10; page++) {
      const result = await knowledgeService.list({ workspaceId: scope.workspaceId, campaignId: scope.campaignId, nodeType: "free_note", page, pageSize: 100 });
      for (const node of result.nodes) {
        const props = record(node.properties);
        if (node.visibility === "masters" && node.status === "draft" && props.tabletop_board_version === 1 && props.tabletop_scene_id === scope.sceneId)
          matches.push({ id: node.id, title: node.title, updatedAt: node.updated_at });
      }
      if (!result.hasMore) break;
      if (page === 9) setArchiveMessage("Foram examinados os mil registros mais recentes da campanha.");
    }
    if (currentScope.current !== archiveScopeKey) return;
    setArchives(matches);
    setArchiveId((current) => matches.some((item) => item.id === current) ? current : matches[0]?.id ?? "");
    if (!matches.length) setArchiveMessage("Nenhuma versão reservada encontrada nesta cena.");
  };
  const saveArchive = () => void archiveTask(async () => {
    if (!archiveScope || !canEdit || !notes.length) return;
    const scope = archiveScope;
    const snapshot = JSON.stringify({ type: "tadeon-field-notes", version: 1, notes });
    if (snapshot === savedSnapshot) { setArchiveMessage("Esta versão já foi registrada."); return; }
    const board = JSON.parse(snapshot) as Json;
    const result = await knowledgeService.create({
      workspaceId: scope.workspaceId, campaignId: scope.campaignId, nodeType: "free_note",
      title: ("Prancheta · " + scope.sceneName).slice(0, 180),
      slug: "prancheta-" + scope.sceneId + "-" + crypto.randomUUID(),
      summary: "Registro reservado de investigação da cena, com pistas, fios e posições.",
      contentMarkdown: "Registro da prancheta de investigação. Abra a cena correspondente na Mesa Nexus para consultar e restaurar os cartões.",
      status: "draft", visibility: "masters",
      properties: { tabletop_board_version: 1, tabletop_scene_id: scope.sceneId, tabletop_board: board },
    });
    if (currentScope.current !== archiveScopeKey) return;
    setSavedSnapshot(snapshot);
    setArchives((items) => [{ id: result.node.id, title: result.node.title, updatedAt: result.node.updated_at }, ...items.filter((item) => item.id !== result.node.id)]);
    setArchiveId(result.node.id);
    setArchiveMessage("Versão reservada registrada no Nexus. Os registros anteriores foram preservados.");
  });
  const restoreArchive = () => void archiveTask(async () => {
    if (!archiveScope || !archiveId || !archives.some((item) => item.id === archiveId)) return;
    const scope = archiveScope;
    const before = notesRef.current;
    const node = await knowledgeService.get(archiveId);
    const props = record(node.properties);
    if (node.workspace_id !== scope.workspaceId || node.campaign_id !== scope.campaignId || node.visibility !== "masters" || node.status !== "draft" || props.tabletop_board_version !== 1 || props.tabletop_scene_id !== scope.sceneId)
      throw new Error("Registro incompatível com a cena ou sem a reserva exigida.");
    const restored = restoreFieldBoard(props.tabletop_board);
    if (currentScope.current !== archiveScopeKey) return;
    if (notesRef.current !== before) throw new Error("O rascunho mudou durante a consulta. Confirme novamente para restaurar.");
    generation.current++;
    setNotes(restored);
    setSavedSnapshot(JSON.stringify({ type: "tadeon-field-notes", version: 1, notes: restored }));
    setRelationSource("");
    setRelationTarget("");
    setRestoreConfirm(false);
    setArchiveMessage("Versão restaurada. O registro original continua no Nexus.");
  });
  const [relationSource, setRelationSource] = useState("");
  const [relationTarget, setRelationTarget] = useState("");
  const drag = useRef<{ id: string; origin: BoardPoint; pointer: BoardPoint } | null>(null);
  const boardRef = useRef<SVGSVGElement>(null);
  const generation = useRef(0);
  const [seed, setSeed] = useState("Véu e Trama");
  const [land, setLand] = useState(0.6);
  const [mapBusy, setMapBusy] = useState(false);
  const [active, setActive] = useState<"atlas" | "investigation" | "direction">("atlas");
  const atlas = useMemo(() => createAtlas(seed, land), [seed, land]);
  const saveMap = async () => {
    setMapBusy(true);
    try {
      const file = await atlasToPng(atlas);
      await onMap(file);
      setOpen(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível aplicar o atlas.");
    } finally {
      setMapBusy(false);
    }
  };
  const append = () => setNotes((current) => current.length >= LIMIT ? current :
    [...current, { id: crypto.randomUUID(), title: "Nova pista", text: "" }]);
  const edit = (id: string, patch: Partial<Omit<Note, "id">>) =>
    setNotes((current) => current.map((note) => note.id === id ? { ...note, ...patch } : note));
  const graph = notes.map((note, i) => ({ ...note, position: note.position ?? defaultBoardPoint(i) }));
  const graphHeight = BOARD_HEIGHT;
  const graphPointer = (event: PointerEvent<SVGGElement>): BoardPoint => {
    const svg = boardRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return { x: 0, y: 0 };
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const transformed = point.matrixTransform(matrix.inverse());
    return { x: transformed.x, y: transformed.y };
  };
  const alignSelected = (axis: "x" | "y") => {
    const selected = graph.filter((n) => n.id === relationSource || n.id === relationTarget);
    if (selected.length !== 2) return;
    const positions = alignBoardPoints(selected.map((n) => n.position), axis, "start");
    setNotes((current) => current.map((n) => {
      const index = selected.findIndex((item) => item.id === n.id);
      return index < 0 ? n : { ...n, position: positions[index] };
    }));
  };
  const move = (id: string, offset: number) => setNotes((current) => {
    const index = current.findIndex((note) => note.id === id);
    const target = index + offset;
    if (index < 0 || target < 0 || target >= current.length) return current;
    const next = [...current];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
  const importFile = async (file: File) => {
    const request = ++generation.current;
    try {
      if (file.size > MAX_FILE) throw new Error("O arquivo deve ter até 2 MB.");
      const raw: unknown = JSON.parse(await file.text());
      const incoming = readFieldNotes(raw);
      if (request !== generation.current) return;
      if (!incoming.length) { setMessage("Nenhum cartão de texto encontrado."); return; }
      const source = record(raw);
      const originals = source.type === "excalidraw" && Array.isArray(source.elements)
        ? source.elements.filter((item) => {
          const e = record(item);
          return e.type === "text" && !e.isDeleted && typeof e.text === "string" && e.text.trim();
        }).slice(0, LIMIT)
        : Array.isArray(source.notes) ? source.notes.slice(0, LIMIT) : [];
      const prepared: Note[] = incoming.map((note) => ({ ...note, id: crypto.randomUUID() }));
      const ids = new Map<string, string>();
      originals.forEach((item, i) => {
        const e = record(item);
        if (typeof e.id === "string" && prepared[i]) ids.set(e.id, prepared[i].id);
        if (typeof e.containerId === "string" && prepared[i]) ids.set(e.containerId, prepared[i].id);
      });
      originals.forEach((item, i) => {
        const e = record(item), note = prepared[i];
        if (!note) return;
        if (typeof e.entityId === "string" && entities.some((entity) => entity.id === e.entityId))
          note.entityId = e.entityId;
        const position = record(e.position);
        if (typeof position.x === "number" && typeof position.y === "number") note.position = clampBoardPoint({ x: position.x, y: position.y });
        if (Array.isArray(e.links)) note.links = [...new Set(e.links.flatMap((id) =>
          typeof id === "string" && ids.has(id) && ids.get(id) !== note.id ? [ids.get(id)!] : []))];
      });
      if (source.type === "excalidraw" && Array.isArray(source.elements)) {
        for (const item of source.elements) {
          const e = record(item);
          if (e.type !== "arrow" || e.isDeleted) continue;
          const a = record(e.startBinding).elementId, b = record(e.endBinding).elementId;
          if (typeof a !== "string" || typeof b !== "string") continue;
          const from = prepared.find((note) => note.id === ids.get(a)), to = ids.get(b);
          if (from && to && from.id !== to) from.links = [...new Set([...(from.links ?? []), to])];
        }
      }
      setNotes((current) => {
        const next = [...current, ...prepared].slice(0, LIMIT);
        const retained = new Set(next.map((n) => n.id));
        return next.map((n) => ({ ...n, links: n.links?.filter((id) => retained.has(id)) }));
      });
      setMessage("Importação concluída. O quadro comporta até 80 cartões; textos e setas vinculadas são convertidos.");
    } catch (error) {
      if (request === generation.current)
        setMessage(error instanceof Error ? error.message : "Não foi possível importar.");
    }
  };
  const exportNotes = () => {
    const blob = new Blob([JSON.stringify({ type: "tadeon-field-notes", version: 1, notes }, null, 2)],
      { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "tadeon-quadro-investigacao.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const go = (action: () => void) => { setOpen(false); action(); };
  return (
    <>
      <Button type="button" size="sm" variant="outline" className="gap-2" onClick={() => setOpen(true)}>
        <MasterSigil className="h-4 w-4" aria-hidden="true" /> Prancheta
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader><div className="flex items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-primary/30 bg-primary/10 text-primary"><MasterSigil className="h-6 w-6" aria-hidden="true" /></span><div className="min-w-0"><p className="tadeon-eyebrow truncate">{archiveScope?.sceneName ?? "Mesa Nexus"}</p><DialogTitle className="font-cinzel text-xl">Prancheta do mestre</DialogTitle></div></div></DialogHeader>
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-primary/20 bg-background/50 p-1" role="group" aria-label="Instrumentos da prancheta">
            {(["atlas", "investigation", "direction"] as const).map((tab) => (
              <Button key={tab} type="button" variant={active === tab ? "default" : "outline"} aria-pressed={active === tab} className="min-w-0 gap-1 px-1.5 text-xs sm:gap-2 sm:text-sm" onClick={() => setActive(tab)}>
                {tab === "atlas" ? <TabletopSigil className="h-4 w-4 shrink-0" aria-hidden="true" /> : tab === "investigation" ? <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" /> : <MasterSigil className="h-4 w-4 shrink-0" aria-hidden="true" />}
                {tab === "atlas" ? "Cartografia" : tab === "investigation" ? "Investigação" : "Direção"}
              </Button>
            ))}
          </div>
          {active === "atlas" && <section className="space-y-4">
            <div className="flex items-center gap-2"><MapIcon className="h-5 w-5 text-primary" /><div><h3 className="font-cinzel text-lg">Atlas da cena</h3><p className="text-xs text-muted-foreground">Território procedural · prévia local</p></div></div>
            <div className="overflow-hidden rounded-xl border border-primary/30 bg-card">
              <svg viewBox={`0 0 ${ATLAS_WIDTH * 10} ${ATLAS_HEIGHT * 10}`} className="block w-full" role="img" aria-label="Prévia do território gerado">
                {Object.entries(ATLAS_PALETTE).map(([terrain, color]) => <path key={terrain} fill={color} d={atlas.cells.filter((cell) => cell.terrain === terrain).map((cell) => `M${cell.x * 10} ${cell.y * 10}h10v10h-10z`).join(" ")} />)}
                {atlas.contours.map((contour, index) => <path key={index} d={contour.points.map(([x, y], i) => (i === 0 ? "M" : "L") + (x * 10) + " " + (y * 10)).join(" ") + (contour.closed ? "Z" : "")} stroke="#e5d3a3" strokeOpacity={0.26} strokeWidth={0.5} fill="none" />)}
                {atlas.settlements.map((s) => <g key={s.name}><circle cx={s.x * 10 + 5} cy={s.y * 10 + 5} r={3} fill="#efe4c9" /><text x={s.x * 10 + 5} y={s.y * 10 - 1} textAnchor="middle" fill="#efe4c9" stroke="#1b2526" strokeWidth={2} paintOrder="stroke" fontSize={8}>{s.name}</text></g>)}
              </svg>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm">Semente do território<Input value={seed} maxLength={80} onChange={(event) => setSeed(event.target.value)} /></label>
              <label className="space-y-1 text-sm">Terras emersas · {Math.round(land * 100)}%<input className="block w-full accent-primary" type="range" min={0} max={1} step={0.05} value={land} onChange={(event) => setLand(Number(event.target.value))} /></label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => setSeed(crypto.randomUUID().slice(0, 12))}>Novo território</Button>
              <Button type="button" disabled={!canEdit || mapBusy} onClick={() => void saveMap()}>{mapBusy ? "Preparando mapa…" : "Aplicar como ambiente"}</Button>
              <Button type="button" variant="outline" disabled={!canEdit} onClick={() => go(onLibrary)}>Biblioteca de mapas</Button>
            </div>
            <p className="text-xs text-muted-foreground">A aplicação troca o fundo no rascunho da cena. Salve a cena para confirmar a alteração. Sem substituir tokens ou arquitetura.</p>
            <a className="inline-flex items-center gap-2 text-xs text-primary underline" href="https://azgaar.github.io/Fantasy-Map-Generator/" target="_blank" rel="noopener noreferrer">Cartografia avançada no Azgaar <ExternalLink className="h-3 w-3" /></a>
            {message && <p role="status" className="text-sm">{message}</p>}
          </section>}
          {active === "direction" && <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div><h3 className="font-cinzel text-lg">Instrumentos de direção</h3><p className="text-xs text-muted-foreground">Organize e recolha os instrumentos conforme a sessão.</p></div>
              <span role="status" className="text-xs text-muted-foreground">{direction.pending ? "Alterações na cena" : "Cena sem alterações"}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-primary/25 bg-card/60 p-3 text-center">
              {[{ label: "Estruturas", value: direction.walls }, { label: "Fontes de luz", value: direction.lights }, { label: "Entidades", value: entities.length }].map((item) => <div key={item.label} className="min-w-0"><strong className="block font-cinzel text-xl tabular-nums text-primary">{item.value}</strong><span className="text-xs text-muted-foreground">{item.label}</span></div>)}
            </div>
            {moduleOrder.map((module, index) => <article key={module} className="rounded-xl border border-primary/20 bg-card/60 p-3 space-y-3">
              <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" className="min-w-0 flex-1 justify-start gap-2 px-1 text-left" aria-expanded={!collapsedModules.includes(module)} onClick={() => setCollapsedModules((current) => current.includes(module) ? current.filter((item) => item !== module) : [...current, module])}>
                  <MasterSigil className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span className="font-cinzel truncate">{DIRECTION_LABELS[module]}</span><ChevronDown className={"ml-auto h-4 w-4 shrink-0 " + (collapsedModules.includes(module) ? "-rotate-90" : "")} />
                </Button>
                <Button type="button" variant="ghost" size="icon" aria-label={"Subir módulo " + DIRECTION_LABELS[module]} disabled={index === 0} onClick={() => shiftModule(module, -1)}><ChevronUp className="h-4 w-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={"Descer módulo " + DIRECTION_LABELS[module]} disabled={index === moduleOrder.length - 1} onClick={() => shiftModule(module, 1)}><ChevronDown className="h-4 w-4" /></Button>
              </div>
              {!collapsedModules.includes(module) && <>
                {module === "atmosphere" && <div className="space-y-3 border-t border-border/60 pt-3">
                  <div className="flex items-center justify-between text-xs"><span>Intensidade ambiente</span><strong className="tabular-nums text-primary">{Math.round(illumination * 100)}%</strong></div>
                  <div className="grid grid-cols-3 gap-2">
                    {([{ name: "Dia", value: 1 }, { name: "Ocaso", value: .45 }, { name: "Noite", value: .12 }] as const).map((preset) => <Button key={preset.name} type="button" disabled={!canAdjustLight} variant={Math.abs(illumination - preset.value) < .01 ? "default" : "outline"} onClick={() => onIllumination(preset.value)}>{preset.name}</Button>)}
                  </div>
                  <input aria-label="Intensidade ambiente" className="block w-full accent-primary" disabled={!canAdjustLight} type="range" min={0} max={1} step={0.01} value={illumination} onChange={(event) => onIllumination(Number(event.target.value))} />
                  <p className="text-xs text-muted-foreground">Preserva fontes individuais, paredes e névoa. Salve a cena para confirmar.</p>
                </div>}
                {module === "space" && <div className="space-y-3 border-t border-border/60 pt-3">
                  <label className="block text-xs">Andar ativo<select className="mt-1 block w-full rounded-md border border-border bg-background p-2 text-sm" value={direction.levelId ?? ""} onChange={(event) => onLevel(event.target.value)} disabled={!direction.levels.some((level) => level.visible)}>
                    <option value="" disabled>Selecione um andar</option>
                    {direction.levels.map((level) => <option key={level.id} value={level.id} disabled={!level.visible}>{level.name}</option>)}
                  </select></label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="outline" disabled={!canAdjustLight} onClick={() => go(() => onActivateTool("structure", fogShape))}>Construir estrutura</Button>
                    <Button type="button" variant="outline" disabled={!canAdjustLight} onClick={() => go(() => onActivateTool("light", fogShape))}>Posicionar luz</Button>
                  </div>
                  <p className="text-xs text-muted-foreground">Névoa {direction.fogEnabled ? "ativa" : "inativa"} · {direction.fogStrokes} intervenções registradas</p>
                  <label className="block text-xs">Forma da intervenção<select className="mt-1 block w-full rounded-md border border-border bg-background p-2 text-sm" value={fogShape} onChange={(event) => setFogShape(event.target.value as FogShape)} disabled={!canAdjustLight}>
                    <option value="brush">Pincel</option><option value="rectangle">Retângulo</option><option value="ellipse">Elipse</option><option value="polygon">Polígono</option>
                  </select></label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="outline" disabled={!canAdjustLight} onClick={() => go(() => onActivateTool("fog_reveal", fogShape))}>Revelar área</Button>
                    <Button type="button" variant="outline" disabled={!canAdjustLight} onClick={() => go(() => onActivateTool("fog_hide", fogShape))}>Cobrir área</Button>
                  </div>
                  <Button type="button" variant="ghost" className="w-full" onClick={() => go(onSpace)}>Abrir editor espacial completo</Button>
                </div>}
                {module === "cast" && <div className="space-y-3 border-t border-border/60 pt-3">
                  <Input aria-label="Buscar entidade" placeholder="Buscar no elenco…" value={castQuery} onChange={(event) => setCastQuery(event.target.value)} />
                  <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={castFloorOnly} onChange={(event) => setCastFloorOnly(event.target.checked)} /> Apenas andar atual</label>
                  <div className="grid max-h-64 gap-1 overflow-auto sm:grid-cols-2">
                    {filteredCast.map((entity) => <Button key={entity.id} type="button" variant="ghost" className="h-auto min-h-12 justify-start gap-2 px-2 py-1 text-left" onClick={() => go(() => onFindEntity(entity.id))}>
                      <span className="min-w-0 flex-1"><span className="block truncate">{entity.label}</span><span className="block truncate text-xs text-muted-foreground">{entity.hidden ? "Oculta · " : ""}{direction.levels.find((level) => level.id === entity.levelId)?.name ?? "Cena"}</span></span>
                    </Button>)}
                  </div>
                  {!filteredCast.length && <p className="text-xs text-muted-foreground">Nenhuma entidade corresponde à busca.</p>}
                  <Button type="button" variant="ghost" className="w-full" onClick={() => go(onMaster)}>Abrir bastidores completos</Button>
                </div>}
              </>}
            </article>)}
          </section>}
          {active === "investigation" && <section className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h3 className="font-semibold">Quadro de investigação</h3><p className="text-xs text-muted-foreground">Rascunho reservado. Registre versões no Nexus ou exporte antes de trocar de cena.</p></div>
              <Button type="button" size="sm" variant="outline" disabled={notes.length >= LIMIT} onClick={append}><Plus className="h-4 w-4" /> Pista</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-sm">
                <Upload className="h-4 w-4" /> Importar quadro
                <input className="sr-only" aria-label="Importar quadro JSON ou Excalidraw" type="file" accept=".json,.excalidraw" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(file); event.target.value = ""; }} />
              </label>
              <Button type="button" size="sm" variant="outline" disabled={!notes.length} onClick={exportNotes}><Download className="h-4 w-4" /> Exportar</Button>
              <a className="inline-flex min-h-10 items-center gap-2 text-sm text-primary underline" href="https://excalidraw.com/" target="_blank" rel="noopener noreferrer">Desenhar no Excalidraw <ExternalLink className="h-3 w-3" /></a>
            </div>
            {archiveScope && <section className="rounded-xl border border-primary/25 bg-card/60 p-3 space-y-3" aria-label="Memória reservada da cena">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><h4 className="font-cinzel text-lg">Memória da cena</h4><p className="text-xs text-muted-foreground">Versões reservadas aos mestres no acervo Nexus.</p></div>
                <Button type="button" size="sm" disabled={!canEdit || archiveBusy || !notes.length} onClick={saveArchive}>Registrar versão</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={archiveBusy} onClick={() => void archiveTask(readArchives)}>Consultar versões</Button>
                <select aria-label="Versão da prancheta" className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 text-sm" value={archiveId} disabled={archiveBusy} onChange={(event) => { setArchiveId(event.target.value); setRestoreConfirm(false); }}>
                  <option value="">Escolha um registro</option>
                  {archives.map((item) => <option key={item.id} value={item.id}>{item.title} · {new Date(item.updatedAt).toLocaleString("pt-BR")}</option>)}
                </select>
                <Button type="button" variant="outline" size="sm" disabled={!archiveId || archiveBusy} onClick={() => notes.length ? setRestoreConfirm(true) : restoreArchive()}>Restaurar</Button>
              </div>
              {restoreConfirm && <div className="space-y-2 rounded-md border border-primary/25 p-2 text-sm">
                <p>A restauração substitui o rascunho aberto. Registre ou exporte suas alterações antes de continuar.</p>
                <div className="flex gap-2"><Button type="button" size="sm" disabled={archiveBusy} onClick={restoreArchive}>Substituir rascunho</Button><Button type="button" size="sm" variant="ghost" onClick={() => setRestoreConfirm(false)}>Cancelar</Button></div>
              </div>}
              <p role="status" className="text-xs text-muted-foreground">{archiveBusy ? "Consultando o Nexus…" : archiveMessage}</p>
            </section>}
            <p role="status" className="text-xs text-muted-foreground">{message || "Arquivos .excalidraw: converte textos e setas vinculadas. Formas livres e imagens não são importadas."}</p>
            {!notes.length && <p className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">Reúna pistas, suspeitas e perguntas da sessão.</p>}
            {notes.length > 1 && <div className="rounded-xl border border-primary/25 bg-card/60 p-3 space-y-3">
              <h4 className="font-cinzel">Fios de investigação</h4>
              <div className="max-h-80 overflow-auto rounded-lg border border-primary/20 bg-background">
                <svg ref={boardRef} viewBox={`0 0 ${BOARD_WIDTH} ${graphHeight}`} className="block min-w-[520px] w-full" aria-label="Grafo das pistas">
                  {graph.flatMap((note) => (note.links ?? []).flatMap((id) => {
                    const target = graph.find((n) => n.id === id);
                    if (!target) return [];
                    const a = note.position, b = target.position;
                    return [<path key={note.id + ":" + id} d={`M ${a.x + CARD_WIDTH / 2} ${a.y + CARD_HEIGHT / 2} Q ${(a.x + b.x) / 2 + CARD_WIDTH / 2} ${a.y - 20} ${b.x + CARD_WIDTH / 2} ${b.y + CARD_HEIGHT / 2}`} fill="none" stroke="currentColor" className="text-primary" strokeOpacity={0.65} strokeWidth={1.5} />];
                  }))}
                  {graph.map((note) => <g key={note.id} transform={`translate(${note.position.x} ${note.position.y})`} role="button" tabIndex={0} aria-label={"Selecionar e mover " + note.title} className="cursor-grab touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                    onPointerDown={(event) => { if (event.button !== 0) return; event.currentTarget.setPointerCapture(event.pointerId); drag.current = { id: note.id, origin: note.position, pointer: graphPointer(event) }; setRelationSource(note.id); }}
                    onPointerMove={(event) => { const start = drag.current; if (!start || start.id !== note.id) return; const p = graphPointer(event); edit(note.id, { position: clampBoardPoint({ x: start.origin.x + p.x - start.pointer.x, y: start.origin.y + p.y - start.pointer.y }) }); }}
                    onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }}
                    onKeyDown={(event) => { const deltas: Record<string, [number, number]> = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }; const delta = deltas[event.key]; if (delta) { event.preventDefault(); edit(note.id, { position: clampBoardPoint({ x: note.position.x + delta[0], y: note.position.y + delta[1] }) }); } else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setRelationSource(note.id); } }}>
                    <rect width={CARD_WIDTH} height={CARD_HEIGHT} rx={7} className="fill-card stroke-primary" strokeWidth={relationSource === note.id ? 2 : 0.7} />
                    <circle cx={10} cy={12} r={2.5} className="fill-primary" />
                    <text x={18} y={16} fontSize={10} className="fill-foreground">{(note.title || "Sem título").slice(0, 20)}</text>
                    <text x={10} y={32} fontSize={8} className="fill-muted-foreground">{note.entityId ? "Vínculo de cena" : "Pista"} · {(note.links ?? []).length} fios</text>
                  </g>)}
                </svg>
              </div>
              <p className="text-xs text-muted-foreground">Arraste os cartões ou use as setas do teclado para organizar os fios. As relações permanecem ligadas durante o movimento.</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" disabled={!relationSource || !relationTarget || relationSource === relationTarget} onClick={() => alignSelected("x")}>Alinhar verticalmente</Button>
                <Button type="button" size="sm" variant="outline" disabled={!relationSource || !relationTarget || relationSource === relationTarget} onClick={() => alignSelected("y")}>Alinhar horizontalmente</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setNotes((current) => current.map((n, i) => ({ ...n, position: defaultBoardPoint(i) })))}>Organizar em grade</Button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="text-xs">Origem<select className="block w-full rounded-md border border-border bg-background p-2" value={relationSource} onChange={(e) => setRelationSource(e.target.value)}><option value="">Escolher pista</option>{notes.map((n) => <option key={n.id} value={n.id}>{n.title || "Sem título"}</option>)}</select></label>
                <label className="text-xs">Destino<select className="block w-full rounded-md border border-border bg-background p-2" value={relationTarget} onChange={(e) => setRelationTarget(e.target.value)}><option value="">Escolher pista</option>{notes.map((n) => <option key={n.id} value={n.id}>{n.title || "Sem título"}</option>)}</select></label>
              </div>
              <Button type="button" variant="outline" disabled={!notes.some((n) => n.id === relationSource) || !notes.some((n) => n.id === relationTarget) || relationSource === relationTarget} onClick={() => setNotes((current) => current.map((n) => n.id === relationSource ? { ...n, links: [...new Set([...(n.links ?? []), relationTarget])] } : n))}>Entrelaçar pistas</Button>
              <div className="max-h-48 overflow-auto space-y-1">
                {notes.flatMap((n) => (n.links ?? []).flatMap((id) => {
                  const to = notes.find((item) => item.id === id);
                  return to ? [<div key={n.id + ":" + id} className="flex items-center gap-2 border-b border-border/50 py-1 text-sm"><span className="min-w-0 flex-1 break-words">{n.title} · {to.title}</span><Button type="button" size="sm" variant="ghost" onClick={() => edit(n.id, { links: n.links?.filter((link) => link !== id) })}>Desatar</Button></div>] : [];
                }))}
              </div>
            </div>}
            <div className="grid gap-3 sm:grid-cols-2">
              {notes.map((note, index) => <article key={note.id} className="space-y-2 rounded-xl border border-primary/20 bg-card p-3">
                <Input aria-label={"Título da pista " + (index + 1)} value={note.title} maxLength={120} onChange={(event) => edit(note.id, { title: event.target.value })} />
                <Textarea aria-label={"Texto da pista " + (index + 1)} value={note.text} maxLength={4000} onChange={(event) => edit(note.id, { text: event.target.value })} rows={4} />
                <label className="block text-xs text-muted-foreground">Vínculo com a cena
                  <select className="mt-1 block w-full rounded-md border border-border bg-background p-2 text-sm" value={note.entityId ?? ""} onChange={(event) => edit(note.id, { entityId: event.target.value || undefined })}>
                    <option value="">Sem vínculo</option>
                    {entities.map((entity) => <option key={entity.id} value={entity.id}>{entity.label}</option>)}
                  </select>
                </label>
                {note.entityId && entities.some((entity) => entity.id === note.entityId) && <Button type="button" size="sm" variant="outline" onClick={() => go(() => onFindEntity(note.entityId!))}>Inspecionar na Mesa</Button>}
                <div className="flex items-center gap-1">
                  <Button type="button" variant="ghost" size="icon" aria-label="Mover pista para cima" disabled={index === 0} onClick={() => move(note.id, -1)}><ChevronUp className="h-4 w-4" /></Button>
                  <Button type="button" variant="ghost" size="icon" aria-label="Mover pista para baixo" disabled={index === notes.length - 1} onClick={() => move(note.id, 1)}><ChevronDown className="h-4 w-4" /></Button>
                  <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => setNotes((current) => current.filter((item) => item.id !== note.id).map((item) => ({ ...item, links: item.links?.filter((id) => id !== note.id) })))}>Remover</Button>
                </div>
              </article>)}
            </div>
          </section>}
        </DialogContent>
      </Dialog>
    </>
  );
}
