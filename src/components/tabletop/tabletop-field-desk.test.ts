import { describe, expect, it } from "vitest";
import { readFieldNotes } from "./tabletop-field-desk";

describe("importação de pistas da prancheta", () => {
  it("converte textos ativos do Excalidraw sem importar imagens ou links", () => {
    expect(readFieldNotes({ type: "excalidraw", elements: [
      { type: "text", text: "Pista\nDetalhe", link: "https://example.com" },
      { type: "text", text: "Apagado", isDeleted: true },
      { type: "image", fileId: "external" },
      null,
    ] })).toEqual([{ title: "Pista", text: "Pista\nDetalhe" }]);
  });
  it("limita tamanho e quantidade de cartões", () => {
    const notes = Array.from({ length: 100 }, () => ({ title: "a".repeat(200), text: "b".repeat(5000) }));
    const result = readFieldNotes({ type: "tadeon-field-notes", version: 1, notes });
    expect(result).toHaveLength(80);
    expect(result[0].title).toHaveLength(120);
    expect(result[0].text).toHaveLength(4000);
  });
  it("rejeita formatos e notas inválidos", () => {
    expect(() => readFieldNotes({ type: "tadeon-field-notes", version: 2, notes: [] })).toThrow();
    expect(() => readFieldNotes({ type: "tadeon-field-notes", version: 1, notes: [null] })).toThrow();
  });
});
