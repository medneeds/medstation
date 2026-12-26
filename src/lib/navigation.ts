import { FolderHeart, Home, Layers, Library, Sparkles, Stethoscope, type LucideIcon } from "lucide-react";

/** Cor do fundo por área: verde no geral, azul na escuta, âmbar no operador, índigo no Studio. */
export type GlassTone = "verde" | "agua" | "azul" | "ambar" | "indigo";

export interface NavArea {
  id: "inicio" | "assistentes" | "modos" | "acervo" | "prompteca" | "studio";
  label: string;
  url: string;
  icon: LucideIcon;
  /** Primeiros trechos de caminho que pertencem à área. */
  owns: string[];
}

export const ASSISTANT_SEGMENTS = [
  "clinicus", "examinus", "gasometrus", "scorius", "numerus", "prescriptus",
  "atestus", "protocolus", "orientus", "codexus", "mediscuss", "legalis",
];

export const NAV_AREAS: NavArea[] = [
  { id: "inicio", label: "Início", url: "/dashboard", icon: Home, owns: ["dashboard"] },
  { id: "assistentes", label: "Assistentes", url: "/assistentes", icon: Stethoscope, owns: ["assistentes", ...ASSISTANT_SEGMENTS] },
  { id: "modos", label: "Modos", url: "/modos", icon: Layers, owns: ["modos", "consultorio", "rotina", "operador"] },
  { id: "acervo", label: "Acervo", url: "/acervo", icon: FolderHeart, owns: ["acervo", "patients", "cases", "notes", "prescricoes", "exames", "documentos"] },
  { id: "prompteca", label: "Prompteca", url: "/prompteca", icon: Library, owns: ["prompteca"] },
  { id: "studio", label: "Studio", url: "/studio", icon: Sparkles, owns: ["studio"] },
];

/** Telas de entrada. As internas usam o mesmo fundo de luz, com superfícies mais densas para leitura (.glass-work). */
const HUBS: Record<string, GlassTone> = {
  dashboard: "verde",
  assistentes: "agua",
  modos: "verde",
  prompteca: "agua",
  acervo: "verde",
};

const segment = (pathname: string) => pathname.split("/").filter(Boolean)[0] ?? "";

export const areaOf = (pathname: string): NavArea["id"] | null =>
  NAV_AREAS.find((a) => a.owns.includes(segment(pathname)))?.id ?? null;

export const hubTone = (pathname: string): GlassTone | null =>
  pathname.split("/").filter(Boolean).length === 1 ? HUBS[segment(pathname)] ?? null : null;

const WORK_TONES: Record<string, GlassTone> = { consultorio: "azul", operador: "ambar", studio: "indigo" };

/** Cor do fundo em qualquer tela do app: a da entrada, ou a da área a que a tela interna pertence. */
export const toneOf = (pathname: string): GlassTone =>
  hubTone(pathname) ?? WORK_TONES[segment(pathname)] ?? (areaOf(pathname) === "assistentes" ? "agua" : "verde");

/** Qual conteúdo o menu lateral mostra: o da área aberta e, dentro dos modos, o do próprio modo. */
export type SideMenu = NavArea["id"] | "consultorio" | "rotina" | "operador";
export const sideMenuOf = (pathname: string): SideMenu => {
  const s = segment(pathname);
  return s === "consultorio" || s === "rotina" || s === "operador" ? s : areaOf(pathname) ?? "inicio";
};

/** Barra inferior do telefone: nas telas de entrada e nas listas. Some onde há campo de digitação embaixo. */
export const showsBottomNav = (pathname: string): boolean =>
  hubTone(pathname) !== null ||
  ["/patients", "/cases", "/prescricoes", "/exames", "/documentos", "/indicar", "/tutoriais", "/settings", "/assinatura"].includes(pathname.replace(/\/$/, ""));
