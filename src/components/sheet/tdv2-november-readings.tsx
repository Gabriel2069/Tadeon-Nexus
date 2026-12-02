import { useState } from "react";
import { Button } from "@/components/ui/button";
import { constitution, DICE, type Matrix, type TdvCharacter } from "@/lib/tdv2";
import { capacidadeDesvio, lerCorte, lerDesvio, type Correção } from "@/lib/tdv2-november-readings";
import { TdvSelect } from "./tdv2-fields";

type Sessão = {
  fios: [number, number];
  corte: number;
  limite: number;
  correções: Correção[];
  pendente: number | null;
  encerrada: boolean;
};
const rolar = (faces: number) => 1 + Math.floor(Math.random() * faces);
const exigências = ["Exato", "Equilibrado", "Compatível"];

export function LeiturasNovembro({
  character,
  matrix,
  alinhavo,
  canEdit,
}: {
  character: TdvCharacter;
  matrix: Matrix;
  alinhavo: string;
  canEdit: boolean;
}) {
  const [modo, escolher] = useState("Desvio");
  const [dado, definirCorte] = useState("Sem Corte");
  const [exigência, definirExigência] = useState("Equilibrado");
  const [sessão, atualizar] = useState<Sessão | null>(null);
  const desvio = modo === "Desvio";
  const bloqueado = !canEdit || !!sessão;
  const resultado =
    sessão && lerDesvio(sessão.fios, sessão.corte, sessão.correções, exigências.indexOf(exigência));
  const leitura = sessão && lerCorte(...sessão.fios, sessão.corte);
  return (
    <details className="tdv-disclosure">
      <summary>Desvio e Arremate · leitura avulsa</summary>
      <p>
        Usa os graus de {matrix} e {alinhavo} da ficha. A leitura avulsa não gasta reservas nem
        grava na cena.
      </p>
      <TdvSelect
        label="Procedimento"
        options={["Desvio", "Arremate"]}
        value={modo}
        disabled={bloqueado}
        onChange={(v) => {
          escolher(v);
          if (v === "Arremate" && dado === "Sem Corte") definirCorte("d4");
        }}
      />
      {desvio && (
        <TdvSelect
          label="Exigência do Desvio"
          options={exigências}
          value={exigência}
          onChange={definirExigência}
          disabled={bloqueado}
        />
      )}
      <TdvSelect
        label="Dado de Corte da fonte"
        options={[...(desvio ? ["Sem Corte"] : []), ...DICE.map((d) => "d" + d)]}
        value={dado}
        onChange={definirCorte}
        disabled={bloqueado}
      />
      {!sessão && (
        <Button
          disabled={!canEdit || !character.ready}
          onClick={() => {
            const c = constitution(character);
            const m = c.matrices[matrix],
              a = c.alinhavos[alinhavo] ?? 0;
            const fios: [number, number] = [rolar(DICE[m]), rolar(desvio ? DICE[m] : DICE[a])];
            const corte = dado === "Sem Corte" ? 0 : rolar(Number(dado.slice(1)));
            const limite = capacidadeDesvio(m, a);
            atualizar({
              fios,
              corte,
              limite,
              correções: [],
              pendente: null,
              encerrada: !desvio || limite === 0 || fios.some((f) => f < corte),
            });
          }}
        >
          Iniciar leitura
        </Button>
      )}
      {sessão && resultado && leitura && (
        <div aria-live="polite">
          <p>
            {desvio ? "Prumos" : "Prumo e Tento"} · {sessão.fios.join(" e ")}
            {sessão.corte > 0 &&
              " · Corte " + sessão.corte + " · Fios conservados " + leitura.conservados + "/2"}
          </p>
          {desvio ? (
            <>
              <p>
                {sessão.correções.map((c, i) => (
                  <span key={i}>
                    +{c.face} no lado {c.lado + 1} ·{" "}
                  </span>
                ))}
                Lados {resultado.lados.join(" e ")} · diferença {resultado.diferença}
              </p>
              {sessão.encerrada ? (
                <p>
                  {!resultado.válido
                    ? "Prumo cortado. O equilíbrio exige restauração expressa."
                    : resultado.sucesso
                      ? "Exigência alcançada."
                      : "Exigência não alcançada."}
                </p>
              ) : sessão.pendente === null ? (
                <>
                  <Button
                    disabled={!canEdit}
                    onClick={() => atualizar({ ...sessão, pendente: rolar(4) })}
                  >
                    Rolar d4 auxiliar ({sessão.limite - sessão.correções.length} disponíveis)
                  </Button>
                  <Button
                    disabled={!canEdit}
                    onClick={() => atualizar({ ...sessão, encerrada: true })}
                  >
                    Encerrar Desvio
                  </Button>
                </>
              ) : (
                <>
                  <p>d4 auxiliar · {sessão.pendente}</p>
                  {([0, 1] as const).map((lado) => (
                    <Button
                      key={lado}
                      disabled={!canEdit}
                      onClick={() => {
                        const correções = [...sessão.correções, { lado, face: sessão.pendente! }];
                        atualizar({
                          ...sessão,
                          correções,
                          pendente: null,
                          encerrada: correções.length === sessão.limite,
                        });
                      }}
                    >
                      Aplicar ao lado {lado + 1}
                    </Button>
                  ))}
                </>
              )}
            </>
          ) : (
            <p>
              Enlace {leitura.enlace} · Ascendente {leitura.ascendente} · Retorno {leitura.retorno}
            </p>
          )}
          {sessão.encerrada && (
            <Button disabled={!canEdit} onClick={() => atualizar(null)}>
              Nova leitura
            </Button>
          )}
        </div>
      )}
    </details>
  );
}
