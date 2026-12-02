import { useState } from "react";
import { Button } from "@/components/ui/button";
import { constitution, DICE, prepareTest, uid, type Matrix, type TdvCharacter } from "@/lib/tdv2";
import { capacidadeDesvio, lerCorte, lerDesvio, type Correção } from "@/lib/tdv2-november-readings";
import { payDeclared } from "@/lib/tdv2-play";
import { TdvField, TdvNumber, TdvSelect } from "./tdv2-fields";

type Sessão = {
  id: string;
  bonus: number;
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
  onChange,
}: {
  character: TdvCharacter;
  matrix: Matrix;
  alinhavo: string;
  canEdit: boolean;
  onChange?: (next: TdvCharacter) => void;
}) {
  const [modo, escolher] = useState("Desvio");
  const [dado, definirCorte] = useState("Sem Corte");
  const [exigência, definirExigência] = useState("Equilibrado");
  const [sessão, atualizar] = useState<Sessão | null>(null);
  const [intenção, nomear] = useState("");
  const [pe, definirPE] = useState(0);
  const [pi, definirPI] = useState(0);
  const [erro, informar] = useState("");
  const desvio = modo === "Desvio";
  const bloqueado = !canEdit || !!sessão;
  const resultado =
    sessão && lerDesvio(sessão.fios, sessão.corte, sessão.correções, exigências.indexOf(exigência));
  const leitura = sessão && lerCorte(...sessão.fios, sessão.corte);
  return (
    <details className="tdv-disclosure">
      <summary>Desvio e Arremate</summary>
      <p>
        Usa os graus de {matrix} e {alinhavo} da ficha. Declare a ação e seus custos para registrar
        a leitura na cena. Deixe a ação vazia para uma leitura avulsa.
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
      {onChange && (
        <>
          <TdvField
            label="Ação da leitura"
            value={intenção}
            onChange={nomear}
            disabled={bloqueado}
            short
          />
          {intenção.trim() && (
            <div className="tdv-grid">
              <TdvNumber
                label="Custo declarado em PE"
                value={pe}
                max={100}
                onChange={definirPE}
                disabled={bloqueado}
              />
              <TdvNumber
                label="Custo declarado em PI"
                value={pi}
                max={100}
                onChange={definirPI}
                disabled={bloqueado}
              />
            </div>
          )}
        </>
      )}
      {erro && <p role="alert">{erro}</p>}
      {!sessão && (
        <Button
          disabled={!canEdit || !character.ready}
          onClick={() => {
            informar("");
            try {
              if (intenção.trim().length > 500)
                throw new Error("Resuma a ação em até 500 caracteres.");
              const dice = prepareTest(character, {
                matrix,
                alinhavo,
                dt: 2,
                prumoPro: 0,
                prumoDes: 0,
                tentoPro: 0,
                tentoDes: 0,
                force: "",
                extraordinary: false,
                counterpart: "",
              });
              if (intenção.trim() && (pe > character.resources.pe || pi > character.resources.pi))
                throw new Error("Reservas insuficientes para iniciar a leitura.");
              const c = constitution(character);
              const m = c.matrices[matrix],
                a = c.alinhavos[alinhavo] ?? 0;
              const fios: [number, number] = [
                rolar(dice.prumo),
                rolar(desvio ? dice.prumo : dice.tento),
              ];
              const corte = dado === "Sem Corte" ? 0 : rolar(Number(dado.slice(1)));
              const limite = capacidadeDesvio(m, a);
              atualizar({
                id: uid(),
                bonus: desvio ? 0 : dice.bonus,
                fios,
                corte,
                limite,
                correções: [],
                pendente: null,
                encerrada: !desvio || limite === 0 || fios.some((f) => f < corte),
              });
            } catch (e) {
              informar((e as Error).message);
            }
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
              Enlace {leitura.enlace + sessão.bonus}{" "}
              {sessão.bonus !== 0 && `(modificador ${sessão.bonus})`} · Ascendente{" "}
              {leitura.ascendente} · Retorno {leitura.retorno}
            </p>
          )}
          {sessão.encerrada && intenção.trim() && onChange && (
            <Button
              disabled={!canEdit || character.scene.paidEvents?.some((e) => e.id === sessão.id)}
              onClick={() => {
                try {
                  const resumo = desvio
                    ? `${exigência} · lados ${resultado.lados.join(" e ")} · diferença ${resultado.diferença} · ${resultado.sucesso ? "alcançado" : "não alcançado"}`
                    : `Enlace ${leitura.enlace + sessão.bonus} · Ascendente ${leitura.ascendente} · Retorno ${leitura.retorno}`;
                  const source = [
                    modo,
                    intenção.trim(),
                    matrix,
                    alinhavo,
                    "Fios " + sessão.fios.join(" e "),
                    dado + " · face " + sessão.corte,
                    ...sessão.correções.map((c) => "+" + c.face + " no lado " + (c.lado + 1)),
                    "Modificador " + sessão.bonus,
                    resumo,
                  ].join(" · ");
                  onChange(
                    payDeclared(character, {
                      id: sessão.id,
                      source,
                      pe,
                      pi,
                      reading: desvio ? "Desvio" : "Arremate",
                    }),
                  );
                  informar("");
                } catch (e) {
                  informar((e as Error).message);
                }
              }}
            >
              Registrar na cena · {pe} PE · {pi} PI
            </Button>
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
