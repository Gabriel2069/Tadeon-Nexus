import type { ReactNode } from "react";
import { MaterialScopeContext, MaterialToneContext } from "@/lib/use-material-light";
import { pigment } from "./master-tone";

export function MasterAppearance({ tool, children }: { tool: string; children: ReactNode }) {
  return (
    <MaterialScopeContext.Provider value={`master-${tool}`}>
      <MaterialToneContext.Provider value={pigment(tool)}>{children}</MaterialToneContext.Provider>
    </MaterialScopeContext.Provider>
  );
}
