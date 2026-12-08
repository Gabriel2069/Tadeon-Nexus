import { FioIcon } from "./fio-icon";
import { useState } from "react";
import { TdvAction } from "./tdv2-fields";
import { previewNovember } from "@/lib/tdv-constitution-november";
import type { TdvCharacter } from "@/lib/tdv2";

export function TdvDevelopmentPreview({ character }: { character: TdvCharacter }) {
  const consolidated = character.foundation?.revision === "TDV-2026-11-23";
  const origin = character.milestones.length;
  const [selected, setSelected] = useState<number | null>(null);
  const marco = Math.max(origin, selected ?? origin);
  const { current, projection } = previewNovember(character, marco);
  return (
    <TdvAction title={consolidated ? "Explorar os próximos Marcos" : "Comparar com o Caderno de novembro"}>
      <div className="tdv-projection">
        <p>
          Com os graus, reforços reconhecidos e modificadores desta ficha, explore como as reservas
          mudariam em cada Marco.
        </p>
        <label>
          Marco projetado <strong>{marco}</strong>
          <input
            type="range"
            min={origin}
            max={20}
            value={marco}
            disabled={origin === 20}
            onChange={(event) => setSelected(Number(event.target.value))}
          />
        </label>
        {consolidated && <div className="tdv-patamar-choices" role="group" aria-label="Projetar até um Patamar">
          {[0,1,2,3,4,5].map(level => (
            <button type="button" key={level} disabled={level * 4 < origin}
              aria-label={`Projetar até o Patamar ${level}, Marco ${level * 4}`}
              aria-pressed={marco === level * 4} onClick={() => setSelected(level * 4)}>
              <FioIcon name="Patamar" /><b>{level}</b>
            </button>
          ))}
        </div>}
        {consolidated && <section className="tdv-marco-reading" aria-live="polite">
          <FioIcon name="Marco" /><div><small>{marco === origin ? "Marco atual" : "Marco projetado"}</small>
          <strong>{marco} · Patamar {projection.patamar}</strong>
          <p>{marco === 0 ? "Criação · Fundação disponível" : marco === 4 ? "Abre Desdobramento" : marco === 12 ? "Abre Culminância" :
            marco === 20 ? "Desenvolvimento completo" : marco % 4 === 0 ? "Novo Patamar · nova oportunidade de Reforço por reserva" : "Avanço de 5% no Desenvolvimento"}</p></div>
          <b>{marco === 0 ? "10" : marco % 4 === 0 ? "+6" : "+4"} PU</b>
        </section>}
        <table>
          <caption>Reservas · Patamar {projection.patamar}</caption>
          <thead>
            <tr>
              <th>Reserva</th>
              <th>Atual</th>
              <th>Máx. da ficha</th>
              <th>Máx. projetado</th>
            </tr>
          </thead>
          <tbody>
            {(["pv", "pi", "pe"] as const).map((key) => (
              <tr key={key}>
                <th scope="row">{key.toUpperCase()}</th>
                <td>{character.resources[key]}</td>
                <td>{current.maximums[key]}</td>
                <td>
                  <strong>{projection.maximums[key]}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          <strong>{projection.credit} PU</strong> de orçamento acumulado até o Marco {marco}.
          {consolidated ? " A projeção preserva o saldo atual." : " Compras e saldo desta ficha seguem a edição de origem."}
        </p>
      </div>
    </TdvAction>
  );
}
