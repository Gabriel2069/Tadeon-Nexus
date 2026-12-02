import { expect, it } from "vitest";
import { capacidadeDesvio, lerCorte, lerDesvio } from "./tdv2-november-readings";

it("aplica os d4 na ordem escolhida e aceita a parada antecipada", () => {
  expect(capacidadeDesvio(2, 1)).toBe(2);
  expect(capacidadeDesvio(5, 4)).toBe(8);
  expect(lerDesvio([7, 2], 0, [{ lado: 1, face: 3 }], 2)).toMatchObject({
    diferença: 2,
    sucesso: true,
  });
  expect(
    lerDesvio(
      [7, 2],
      0,
      [
        { lado: 1, face: 3 },
        { lado: 1, face: 2 },
      ],
      0,
    ),
  ).toMatchObject({ diferença: 0, sucesso: true });
  expect(lerDesvio([2, 2], 3, [], 0).sucesso).toBe(false);
});
it("conserva igualdade e corta cada Fio separadamente", () => {
  expect(lerCorte(4, 2, 4)).toEqual({ conservados: 1, enlace: 4, ascendente: 4, retorno: 0 });
  expect(lerCorte(1, 2, 3).conservados).toBe(0);
  expect(lerCorte(3, 3, 3).retorno).toBe(3);
});
