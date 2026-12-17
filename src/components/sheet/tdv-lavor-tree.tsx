import { useState, type CSSProperties } from "react";
import { accessLavor, lavores as nodes, profundidades } from "@/lib/tdv-lavor-catalog";
import { constitution, type TdvCharacter } from "@/lib/tdv2";
import { Section } from "./sheet-ui";

type Node = (typeof nodes)[number];

const territories = ["INTERVIR", "COMPREENDER", "SUSTENTAR"];
const trees = nodes.filter((node, i) => !i || node.tree !== nodes[i - 1].tree);
const pigment: Record<string, string> = {
  INTERVIR: "217 159 127",
  COMPREENDER: "173 165 219",
  SUSTENTAR: "139 194 170",
};
const sign: Record<string, string> = {
  INTERVIR: "ruptura",
  COMPREENDER: "veu",
  SUSTENTAR: "sutura",
};
function layout(branch: Node[], depths: string[]) {
  return depths.flatMap((depth, column) => {
    const group = branch.filter(node => node.depth === depth);
    return group.map((node, index) => ({
      node, x: ((column + 0.5) * 100) / depths.length, y: ((index + 0.5) * 100) / group.length,
    }));
  });
}

export function TdvLavorTree({ character, canEdit, onBuy, onOpen }: {
  character: TdvCharacter; canEdit: boolean; onBuy: (node: Node) => void; onOpen: (node: Node) => void;
}) {
  const [choice, select] = useState(nodes[0]);
  const [isolate, setIsolate] = useState(false);
  const marco = character.milestones.length;
  // A árvore inteira é consultável; somente a aquisição depende do Marco real.
  const branch = nodes.filter(node => node.tree === choice.tree);
  const selected = choice;
  const depths = profundidades.map(depth => depth.name);
  const owned = new Set(character.investments.filter(entry => entry.kind === "Lavor").map(entry => entry.target));
  const stats = constitution(character);
  const blocked = accessLavor(selected, marco, stats.matrices, owned) ||
    (!character.ready ? "Conclua a criação para usar os PU" : stats.pu < selected.cost ? "Saldo de PU insuficiente" : "");
  const knots = layout(branch, depths);
  const threads = knots.flatMap((to) =>
    knots
      .filter((from) => from !== to && to.node.parents.includes(from.node.name))
      .map((from) => ({ from, to })),
  );
  const parents = threads.filter((edge) => edge.to.node === selected).map((edge) => edge.from.node);
  const children = threads
    .filter((edge) => edge.from.node === selected)
    .map((edge) => edge.to.node);
  const active = (node: Node) => parents.includes(node) || children.includes(node);
  const connected = new Set([selected]);
  function trace(node: Node, backwards: boolean, seen: Set<Node>) {
    if (seen.has(node)) return;
    seen.add(node);
    for (const edge of threads) {
      const start = backwards ? edge.to.node : edge.from.node;
      if (start !== node) continue;
      const next = backwards ? edge.from.node : edge.to.node;
      connected.add(next);
      trace(next, backwards, seen);
    }
  }
  if (isolate) {
    trace(selected, true, new Set());
    trace(selected, false, new Set());
  }
  const style = { "--tree-ink": pigment[selected.territory] } as CSSProperties;
  return (
    <Section variant="folio" id="tdv-arvores" title="Árvores de Lavores">
      <div className="tdv-tree-atlas" style={style}>
        <nav className="tdv-tree-index" aria-label="Árvores por território">
          {territories.map((territory) => (
            <div key={territory} style={{ "--tree-ink": pigment[territory] } as CSSProperties}>
              <h3>{territory.toLocaleLowerCase("pt-BR")}</h3>
              {trees
                .filter((tree) => tree.territory === territory)
                .map((tree) => (
                  <button
                    type="button"
                    key={tree.id}
                    aria-pressed={tree.tree === selected.tree}
                    onClick={() => select(tree)}
                  >
                    {tree.tree}
                  </button>
                ))}
            </div>
          ))}
        </nav>
        <section className="tdv-tree-map" aria-label={`Conexões de ${selected.tree}`}>
          <header>
            <span
              className="tdv-official-sign"
              aria-hidden="true"
              style={{ maskImage: `url(/icons/fio-mestre/${sign[selected.territory]}.svg)` }}
            />
            <h3>{selected.tree}</h3>
            <button type="button" className="tdv-trace-branch" aria-pressed={isolate}
              onClick={() => setIsolate(value => !value)}>Destacar percurso</button>
            <small>{isolate ? connected.size + " de " : ""}{branch.length} Lavores</small>
          </header>
          <div className="tdv-tree-stages">
            {profundidades.map(depth => (
              <div key={depth.name} data-locked={marco < depth.marco}>
                <strong>{depth.name}</strong>
                <small>{marco < depth.marco ? "Abre no Marco " + depth.marco : depth.cost + " PU por Nó"}</small>
              </div>
            ))}
          </div>
          <div className="tdv-tree-loom">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {threads.map(({ from, to }) => {
                const bend = from.x === to.x ? from.x + 16 : (from.x + to.x) / 2;
                return (
                  <path
                    key={from.node.id + to.node.id}
                    data-muted={isolate && !(connected.has(from.node) && connected.has(to.node))}
                    data-lit={from.node === selected || to.node === selected}
                    vectorEffect="non-scaling-stroke"
                    d={`M${from.x} ${from.y} C${bend} ${from.y} ${bend} ${to.y} ${to.x} ${to.y}`}
                  />
                );
              })}
            </svg>
            {depths.map(depth => (
              <div key={depth} className="tdv-tree-column">
                {branch.filter(node => node.depth === depth).map(node => (
                  <button
                    key={node.id}
                    type="button"
                    aria-label={node.name}
                    aria-pressed={selected === node}
                    data-owned={owned.has(node.name)}
                    data-locked={marco < node.marco}
                    data-connected={active(node)}
                    data-muted={isolate && !connected.has(node)}
                    onClick={() => select(node)}
                  >
                    {node.name}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </section>
        <article className="tdv-tree-reading" aria-live="polite">
          <header>
            <small>
              {selected.depth} · {selected.requirement.split("|")[0].trim()}
            </small>
            <h3>{selected.name}</h3>
            <p>{selected.requirement.split("|").slice(1).join(" · ").trim()}</p>
          </header>
          <div className="tdv-acquisition">
            <span>Saldo <strong>{stats.pu} PU</strong></span>
            {owned.has(selected.name) ?
              <button type="button" onClick={() => onOpen(selected)}>Ver na ficha de Lavores ↗</button> :
              <button type="button" disabled={!canEdit || Boolean(blocked)} onClick={() => onBuy(selected)}>
                Comprar · {selected.cost} PU
              </button>}
            {blocked && <small>{blocked}</small>}
          </div>
          {marco < selected.marco ? <div className="tdv-tree-veiled"><span className="tdv-official-sign" style={{maskImage:"url(/icons/fio-mestre/veu.svg)"}} aria-hidden="true" /><strong>Descrição velada</strong><small>Disponível a partir do Marco {selected.marco}.</small></div> : <>
          <p className="tdv-tree-effect">{selected.effect.replace(/^Efeito:\s*/, "")}</p>
          <dl>
            {[selected.activation, selected.limit, selected.synthetic].map((line) => (
              <div key={line}>
                <dt>{line.split(":")[0]}</dt>
                <dd>{line.slice(line.indexOf(":") + 1).trim()}</dd>
              </div>
            ))}
          </dl></>}
          {(
            [
              ["Requer", parents],
              ["Abre caminho para", children],
            ] as const
          ).map(
            ([label, items]) =>
              items.length > 0 && (
                <div className="tdv-tree-links" key={label}>
                  <strong>{label}</strong>
                  {items.map((node) => (
                    <button
                      type="button"
                      key={node.id}
                      onClick={() => select(node)}
                      aria-label={`Seguir para ${node.name}`}
                    >
                      {node.name} ↗
                    </button>
                  ))}
                </div>
              ),
          )}
        </article>
      </div>
    </Section>
  );
}
