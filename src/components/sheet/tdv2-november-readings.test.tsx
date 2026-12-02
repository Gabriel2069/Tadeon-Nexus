// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { finishCreation, newTdvCharacter, NOVEMBER_REVISION } from "@/lib/tdv2";
import { LeiturasNovembro } from "./tdv2-november-readings";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it("exige posicionar o d4 antes de encerrar ou obter outro", () => {
  const character = finishCreation(newTdvCharacter("reference", NOVEMBER_REVISION));
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  render(<LeiturasNovembro character={character} matrix="Nexo" alinhavo="Investigação" canEdit />);
  fireEvent.click(screen.getByText("Desvio e Arremate"));
  fireEvent.click(screen.getByText("Iniciar leitura"));
  fireEvent.click(screen.getByText(/Rolar d4 auxiliar/));
  expect(screen.queryByText("Encerrar Desvio")).toBeNull();
  expect(screen.queryByText(/Rolar d4 auxiliar/)).toBeNull();
  fireEvent.click(screen.getByText("Aplicar ao lado 1"));
  if (screen.queryByText("Encerrar Desvio")) fireEvent.click(screen.getByText("Encerrar Desvio"));
  expect(screen.getByText("Exigência não alcançada.")).toBeTruthy();
});

it("registra a leitura concluída e seu custo juntos", () => {
  const character = finishCreation(newTdvCharacter("reference", NOVEMBER_REVISION));
  const save = vi.fn();
  render(
    <LeiturasNovembro
      character={character}
      matrix="Nexo"
      alinhavo="Investigação"
      canEdit
      onChange={save}
    />,
  );
  fireEvent.click(screen.getByText("Desvio e Arremate"));
  fireEvent.change(screen.getByLabelText("Ação da leitura"), {
    target: { value: "Alinhar os selos" },
  });
  fireEvent.change(screen.getByLabelText("Custo declarado em PE"), { target: { value: "1" } });
  fireEvent.click(screen.getByText("Iniciar leitura"));
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Encerrar Desvio"));
  fireEvent.click(screen.getByText(/Registrar na cena/));
  const next = save.mock.calls[0][0];
  expect(next.resources.pe).toBe(character.resources.pe - 1);
  expect(next.scene.paidEvents.at(-1)).toMatchObject({
    reading: "Desvio",
    source: expect.stringContaining("Alinhar os selos"),
    pe: 1,
  });
});
