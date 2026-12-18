// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SheetInventoryOrganizer } from "./sheet-inventory-organizer";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
const fixture = {
  items: [{ id: "water", nome: "Cantil", espaco: 1 }, { id: "book", nome: "Livro", espaco: 2 }],
  containers: [{ id: "bag", name: "Mochila", parent_id: null }, { id: "pocket", name: "Bolso", parent_id: "bag" }],
  placements: [{ item_id: "water", container_id: "pocket" }],
};
beforeEach(() => {
  rpc.mockReset();
  rpc.mockImplementation(async (name: string) => ({ data: name === "get_sheet_inventory_organization" ? fixture : null, error: null }));
});
afterEach(cleanup);

it("filtra recipientes reais e pesquisa sem modificar a organização", async () => {
  render(<SheetInventoryOrganizer sheetId="sheet" canEdit />);
  fireEvent.click(screen.getByRole("button", { name: "Organizar inventário" }));
  await screen.findByRole("combobox", { name: "Recipiente de Cantil" });
  fireEvent.click(screen.getByRole("button", { name: /^Bolso/ }));
  expect(screen.queryByRole("combobox", { name: "Recipiente de Livro" })).toBeNull();
  expect(screen.getByRole("combobox", { name: "Recipiente de Cantil" })).toHaveProperty("value", "pocket");
  fireEvent.change(screen.getByRole("searchbox", { name: "Buscar itens do inventário" }), { target: { value: "inexistente" } });
  expect(screen.getByText("Nenhum item nesta seleção.")).toBeTruthy();
  expect(rpc).toHaveBeenCalledTimes(1);
});
it("move por RPC e solicita confirmação antes de remover um recipiente", async () => {
  render(<SheetInventoryOrganizer sheetId="sheet" canEdit />);
  fireEvent.click(screen.getByRole("button", { name: "Organizar inventário" }));
  fireEvent.change(await screen.findByRole("combobox", { name: "Recipiente de Cantil" }), { target: { value: "bag" } });
  await waitFor(() => expect(rpc).toHaveBeenCalledWith("place_sheet_inventory_item", { p_sheet_id: "sheet", p_item_id: "water", p_container_id: "bag" }));
  await waitFor(() => expect(screen.getByRole("combobox", { name: "Recipiente de Cantil" })).toHaveProperty("value", "bag"));
  fireEvent.click(screen.getByRole("button", { name: "Remover Mochila" }));
  expect(rpc.mock.calls.some(call => call[0] === "delete_sheet_inventory_container")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Confirmar remoção" }));
  await waitFor(() => expect(rpc).toHaveBeenCalledWith("delete_sheet_inventory_container", { p_container_id: "bag" }));
});
