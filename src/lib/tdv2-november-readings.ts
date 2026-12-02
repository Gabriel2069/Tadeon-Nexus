export type Correção = { lado: 0 | 1; face: number };

export function capacidadeDesvio(matriz: number, alinhavo: number) {
  return Math.max(0, matriz - 1) + alinhavo;
}

export function lerCorte(prumo: number, tento: number, corte: number) {
  const primeiro = prumo >= corte ? prumo : 0;
  const segundo = tento >= corte ? tento : 0;
  return {
    conservados: Number(primeiro > 0) + Number(segundo > 0),
    enlace: primeiro + segundo,
    ascendente: Math.max(primeiro, segundo),
    retorno: Math.min(primeiro, segundo),
  };
}

export function lerDesvio(
  prumos: [number, number],
  corte: number,
  correções: Correção[],
  tolerância: number,
) {
  const lados = [...prumos];
  for (const { lado, face } of correções) lados[lado] += face;
  const diferença = Math.abs(lados[0] - lados[1]);
  const válido = prumos.every((face) => face >= corte);
  return { lados, diferença, válido, sucesso: válido && diferença <= tolerância };
}
