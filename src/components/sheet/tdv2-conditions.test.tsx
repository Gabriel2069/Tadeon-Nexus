// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TdvConditions } from "./tdv2-conditions";
import { newTdvCharacter, setResource, type TdvCharacter } from "@/lib/tdv2";
afterEach(cleanup);
it.each(["Incapacitada", "À Beira", "Morta"] as const)(
  "ends a recovered physical condition while respecting critical state %s",
  (critical) => {
    const zero = setResource(newTdvCharacter("reference", "legacy"), "pv", 0);
    const c: TdvCharacter = { ...zero, critical, resources: { ...zero.resources, pv: 1 } };
    const change = vi.fn();
    render(<TdvConditions character={c} onChange={change} canEdit />);
    fireEvent.click(screen.getByRole("button", { name: /^Incapacitada/ }));
    fireEvent.click(screen.getByRole("button", { name: "Saída cumprida" }));
    expect(change).toHaveBeenCalledTimes(1);
    expect(change.mock.calls[0][0].critical).toBe(critical === "Morta" ? "Morta" : "Ativa");
    expect(change.mock.calls[0][0].conditions).toEqual([]);
    expect(change.mock.calls[0][0].resources.pv).toBe(1);
  },
);
it("keeps incapacitation active while Vitality remains zero", () => {
  const change = vi.fn();
  render(
    <TdvConditions
      character={setResource(newTdvCharacter("reference", "legacy"), "pv", 0)}
      onChange={change}
      canEdit
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /^Incapacitada/ }));
  const exit = screen.getByRole("button", { name: "Saída cumprida" });
  expect((exit as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(exit);
  expect(change).not.toHaveBeenCalled();
});

it("registra o grau no ramo correto e separa o Extremo da progressão ordinária", () => {
  const c = newTdvCharacter("reference", "TDV-2026-11-23");
  const change = vi.fn();
  const view = render(<TdvConditions character={c} onChange={change} canEdit />);
  fireEvent.click(screen.getByRole("button", { name: "Condição" }));
  fireEvent.click(screen.getByRole("button", { name: /^Mental/ }));
  fireEvent.click(screen.getByRole("button", { name: /Fissurado/ }));
  fireEvent.click(screen.getByRole("button", { name: "Adicionar condição" }));
  expect(change.mock.calls[0][0].conditions[0]).toMatchObject({ branch: "Mental", name: "Fissurado", grade: 2, intensity: "Grave" });

  const next: TdvCharacter = change.mock.calls[0][0];
  view.rerender(<TdvConditions character={next} onChange={change} canEdit />);
  fireEvent.click(view.getByRole("button", { name: /^Fissurado/ }));
  fireEvent.click(screen.getByRole("button", { name: "Grau III · Desagregado" }));
  expect(change.mock.calls[1][0].conditions[0]).toMatchObject({ name: "Desagregado", grade: 3 });
  view.rerender(<TdvConditions character={change.mock.calls[1][0]} onChange={change} canEdit />);
  expect((screen.getByRole("button", { name: "Entrar no extremo" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.queryByRole("button", { name: "Colapsando: 1 de 3" })).toBeNull();

});
it("não atribui grau ordinário às condições situacionais", () => {
  const c = newTdvCharacter("reference", "TDV-2026-11-23");
  const change = vi.fn();
  render(<TdvConditions character={c} onChange={change} canEdit />);
  fireEvent.click(screen.getByRole("button", { name: "Condição" }));
  fireEvent.click(screen.getByRole("button", { name: /^Situacional/ }));
  fireEvent.click(screen.getByRole("button", { name: "Caído" }));
  fireEvent.click(screen.getByRole("button", { name: "Adicionar condição" }));
  expect(change.mock.calls[0][0].conditions[0]).toMatchObject({ branch: "Situacional", name: "Caído" });
  expect(change.mock.calls[0][0].conditions[0].grade).toBeUndefined();
});


it("expõe as marcas somente após entrar e volta ao grau III ao recuperar", () => {
  const zero = setResource(newTdvCharacter("reference", "TDV-2026-11-23"), "pe", 0);
  const change = vi.fn();
  const view = render(<TdvConditions character={zero} onChange={change} canEdit />);
  fireEvent.click(screen.getByRole("button", { name: /^Sucumbindo/ }));
  expect(screen.queryByRole("button", { name: "Sucumbindo: 1 de 3" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Entrar no extremo" }));
  let current: TdvCharacter = change.mock.calls[0][0];
  expect(current.conditions[0].extremeEntered).toBe(true);
  view.rerender(<TdvConditions character={current} onChange={change} canEdit />);
  fireEvent.click(screen.getByRole("button", { name: "Sucumbindo: 1 de 3" }));
  current = change.mock.calls[1][0];
  expect(current.crisisMarks?.surrender).toBe(1);
  current = setResource(current, "pe", 1);
  view.rerender(<TdvConditions character={current} onChange={change} canEdit />);
  fireEvent.click(screen.getByRole("button", { name: "Sair do extremo" }));
  const recovered: TdvCharacter = change.mock.calls[2][0];
  expect(recovered.conditions[0]).toMatchObject({ name: "Esgotado", grade: 3, branch: "Volicional" });
  expect(recovered.crisisMarks?.surrender).toBe(1);
});
