import { useState } from "react";
import nodes from "@/lib/tdv-lavores.json";
import { Section } from "./sheet-ui";

const trees = [...new Set(nodes.map((node) => node.tree))];
export function TdvLavorTree() {
  const [selected, select] = useState(nodes[0]);
  const branch = nodes.filter((node) => node.tree === selected.tree);
  return (
    <Section variant="folio" id="tdv-arvores" title="Árvores de Lavores">
      <div className="tdv-tree-picker" aria-label="Árvores">
        {trees.map((tree) => (
          <button
            type="button"
            key={tree}
            aria-pressed={selected.tree === tree}
            onClick={() => select(nodes.find((node) => node.tree === tree)!)}
          >
            {tree}
          </button>
        ))}
      </div>
      <div className="tdv-tree-depth" aria-label="Profundidade">
        {[...new Set(branch.map(node => node.depth))].map(depth =>
          <button type="button" key={depth} aria-pressed={selected.depth === depth}
            onClick={()=>select(branch.find(node=>node.depth === depth)!)}>{depth}</button>)}
      </div>
      <div className="tdv-tree-layout">
        <div>
          {[...new Set(branch.map((node) => node.depth))].map((depth) => (
            <section key={depth} className="tdv-tree-layer" data-selected={depth === selected.depth}>
              <h3>{depth}</h3>
              <div>
                {branch
                  .filter((node) => node.depth === depth)
                  .map((node) => (
                    <button
                      type="button"
                      key={node.id}
                      aria-pressed={node.id === selected.id}
                      onClick={() => select(node)}
                    >
                      {node.name}
                    </button>
                  ))}
              </div>
            </section>
          ))}
        </div>
        <article className="tdv-tree-reading" aria-live="polite">
          <small>
            {selected.tree} · {selected.depth}
          </small>
          <h3>{selected.name}</h3>
          <p>{selected.requirement}</p>
          {branch
            .filter((node) => selected.requirement.includes(node.name))
            .map((node) => (
              <button
                type="button"
                className="underline"
                key={node.id}
                onClick={() => select(node)}
              >
                Ver {node.name}
              </button>
            ))}
          {[selected.activation, selected.effect, selected.limit, selected.synthetic].map(
            (line) => (
              <p key={line}>
                <strong>{line.split(":")[0]}</strong>
                {line.slice(line.indexOf(":") + 1)}
              </p>
            ),
          )}
        </article>
      </div>
    </Section>
  );
}
