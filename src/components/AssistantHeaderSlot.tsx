import { createContext, useContext, type ReactNode } from "react";
import type { DiscoveryTool } from "@/lib/discoveryPaths";

/** Onde e como um assistente está na tela. Cada assistente aberto tem o seu. */
export interface AssistantPane {
  /** Está à vista. Os demais continuam abertos, guardados, com a conversa intacta. */
  active: boolean;
  /** É o assistente do endereço atual: só ele recebe texto vindo de outra tela. */
  current: boolean;
  /** Divide a tela com `peer`. */
  split: boolean;
  peer?: DiscoveryTool;
  /** Encaixes do nome (à esquerda) e das ferramentas (à direita) no cabeçalho. */
  title: HTMLElement | null;
  tools: HTMLElement | null;
  /** Abre outro assistente ao lado. Ausente quando a tela é estreita. */
  openBeside?: (slug: string) => void;
}

const PaneContext = createContext<AssistantPane>({ active: true, current: true, split: false, title: null, tools: null });

export function AssistantPaneProvider({ value, children }: { value: AssistantPane; children: ReactNode }) {
  return <PaneContext.Provider value={value}>{children}</PaneContext.Provider>;
}

export const useAssistantPane = () => useContext(PaneContext);
