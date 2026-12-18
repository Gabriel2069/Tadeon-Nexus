import type { CSSProperties } from "react";

/** The tool owns its pigment; React context carries that pigment through every portal. */
const pigments: Record<string, string> = {
  dashboard: "222 159 174",
  session: "222 181 119",
  scenes: "226 175 122",
  initiative: "202 178 130",
  rules: "182 166 220",
  "npcs-v2": "141 205 171",
  threats: "241 142 159",
  investigation: "131 204 227",
  interludes: "154 203 178",
  folds: "190 161 241",
  balance: "225 190 128",
  catalog: "158 185 222",
  assets: "146 190 216",
  pinned: "140 216 179",
  notes: "204 175 226",
  data: "173 187 216",
  scene: "222 181 119",
  procedures: "207 177 127",
  world: "141 205 171",
  reference: "173 187 216",
};

export const pigment = (tool: string) => pigments[tool] ?? pigments.dashboard;

export function masterAppearance(tool: string) {
  return {
    "data-material-scope": `master-${tool}`,
    style: { "--material-rgb": pigment(tool) } as CSSProperties,
  };
}

