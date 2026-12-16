import { useRef, useState } from "react";
import { BookOpen, ChevronDown, ChevronUp, Download, ExternalLink, Map, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Note = { id: string; title: string; text: string };
const LIMIT = 80;
const MAX_FILE = 1024 * 1024;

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

export function TabletopFieldDesk({ canEdit, onLibrary, onSpace, onMaster }: {
  canEdit: boolean;
  onLibrary: () => void;
  onSpace: () => void;
  onMaster: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [message, setMessage] = useState("");
  const generation = useRef(0);
  const append = () => setNotes((current) => current.length >= LIMIT ? current :
    [...current, { id: crypto.randomUUID(), title: "Nova pista", text: "" }]);
  const edit = (id: string, patch: Partial<Pick<Note, "title" | "text">>) =>
    setNotes((current) => current.map((note) => note.id === id ? { ...note, ...patch } : note));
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
      if (file.size > MAX_FILE) throw new Error("O arquivo deve ter até 1 MB.");
      const incoming = readFieldNotes(JSON.parse(await file.text()));
      if (request !== generation.current) return;
      if (!incoming.length) { setMessage("Nenhum cartão de texto encontrado."); return; }
      const prepared = incoming.map((note) => ({ ...note, id: crypto.randomUUID() }));
      setNotes((current) => [...current, ...prepared].slice(0, LIMIT));
      setMessage("Importação concluída. O quadro comporta até 80 cartões; somente textos são convertidos.");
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
        <BookOpen className="h-4 w-4" /> Prancheta
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader><DialogTitle>Prancheta do mestre</DialogTitle></DialogHeader>
          <section className="grid gap-3 sm:grid-cols-2">
            <article className="rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-3">
              <div className="flex items-center gap-2"><Map className="h-4 w-4 text-primary" /><h3 className="font-semibold">Cartografia</h3></div>
              <p className="text-sm text-muted-foreground">Crie um mundo no Azgaar, exporte o mapa em PNG e aplique-o como ambiente pela biblioteca da cena.</p>
              <a className="inline-flex min-h-10 items-center gap-2 text-sm text-primary underline" href="https://azgaar.github.io/Fantasy-Map-Generator/" target="_blank" rel="noopener noreferrer">Abrir gerador de mundos <ExternalLink className="h-3 w-3" /></a>
              <Button type="button" variant="outline" className="w-full" disabled={!canEdit} onClick={() => go(onLibrary)}>Importar mapa na biblioteca</Button>
            </article>
            <article className="rounded-xl border border-border bg-card/60 p-4 space-y-3">
              <h3 className="font-semibold">Direção da cena</h3>
              <p className="text-sm text-muted-foreground">Organize luz, arquitetura, névoa e elementos reservados pelos instrumentos nativos da Mesa.</p>
              <div className="grid gap-2">
                <Button type="button" variant="outline" onClick={() => go(onSpace)}>Espaço e visibilidade</Button>
                <Button type="button" variant="outline" onClick={() => go(onMaster)}>Bastidores e elenco</Button>
              </div>
            </article>
          </section>
          <section className="space-y-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h3 className="font-semibold">Quadro de investigação</h3><p className="text-xs text-muted-foreground">Rascunho privado e temporário. Exporte antes de sair ou trocar de cena.</p></div>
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
            <p role="status" className="text-xs text-muted-foreground">{message || "Arquivos .excalidraw: converte apenas textos em cartões. Formas, vínculos e imagens não são importados."}</p>
            {!notes.length && <p className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">Reúna pistas, suspeitas e perguntas da sessão.</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {notes.map((note, index) => <article key={note.id} className="space-y-2 rounded-xl border border-primary/20 bg-card p-3">
                <Input aria-label={"Título da pista " + (index + 1)} value={note.title} maxLength={120} onChange={(event) => edit(note.id, { title: event.target.value })} />
                <Textarea aria-label={"Texto da pista " + (index + 1)} value={note.text} maxLength={4000} onChange={(event) => edit(note.id, { text: event.target.value })} rows={4} />
                <div className="flex items-center gap-1">
                  <Button type="button" variant="ghost" size="icon" aria-label="Mover pista para cima" disabled={index === 0} onClick={() => move(note.id, -1)}><ChevronUp className="h-4 w-4" /></Button>
                  <Button type="button" variant="ghost" size="icon" aria-label="Mover pista para baixo" disabled={index === notes.length - 1} onClick={() => move(note.id, 1)}><ChevronDown className="h-4 w-4" /></Button>
                  <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => setNotes((current) => current.filter((item) => item.id !== note.id))}>Remover</Button>
                </div>
              </article>)}
            </div>
          </section>
        </DialogContent>
      </Dialog>
    </>
  );
}
