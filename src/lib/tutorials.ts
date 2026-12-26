import { COPILOT_FEATURES } from "../../supabase/functions/copilot-chat/catalog";

/** Arquivo conferido: tamanho e md5 do arquivo final (iguais ao original da sessão de vídeos). */
export type TutorialFile = { bytes: number; md5: string };

/** Um vídeo do banco de tutoriais. Os arquivos ficam FORA do Git, no armazenamento público "tutoriais"
 * do Supabase da VPS (horizontal 1920×1080, Stories 1080×1920 e capa JPG), para não pesar no histórico. */
export type Tutorial = {
  id: string;
  title: string;
  summary: string;
  /** recursos do catálogo do Copiloto que o vídeo mostra; é a base da cobertura "conhecer 100%" */
  features: string[];
  /** false até os arquivos estarem no armazenamento e conferidos: o card aparece como "Em breve" */
  published: boolean;
  /** tamanho e md5 conferidos de cada arquivo; obrigatório para publicar */
  files?: { video: TutorialFile; stories: TutorialFile; poster: TutorialFile };
  /** duração aproximada em segundos, medida no arquivo final */
  seconds?: number;
};

export const TUTORIALS: Tutorial[] = [
  { id: "01-modo-escuta", title: "Modo Escuta", summary: "Você conversa com o paciente e a consulta vira documento: contexto, gravação, anamnese ao vivo e finalização.", features: ["modo_escuta", "casos"], published: false },
  { id: "02-assistentes-clinicos", title: "Assistentes clínicos", summary: "Os doze assistentes por tarefa, com o Clínicus, o Gasometrus, o Examinus e o Prescriptus em ação.", features: ["clinicus", "gasometrus", "examinus", "prescriptus"], published: false },
  { id: "03-modo-rotineiro", title: "Modo Rotineiro", summary: "A visita da enfermaria ou da UTI leito por leito: mapa de leitos, Carpe Diem e round multiprofissional.", features: ["modo_rotineiro", "round"], published: false },
  { id: "05-examinus", title: "Examinus", summary: "Resumo de exames por texto, foto ou PDF, com o que está alterado em destaque.", features: ["examinus", "exames"], published: false },
];

/** Endereço público do armazenamento. VITE_TUTORIALS_BASE_URL serve para conferir local, sem tocar no servidor. */
const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
export const TUTORIALS_BASE = (env.VITE_TUTORIALS_BASE_URL || `${env.VITE_SUPABASE_URL ?? ""}/storage/v1/object/public/tutoriais`).replace(/\/$/, "");
export const fileName = (t: Tutorial, kind: "video" | "stories" | "poster") => `${t.id}${kind === "stories" ? "-stories" : ""}.${kind === "poster" ? "jpg" : "mp4"}`;
export const videoSrc = (t: Tutorial, stories: boolean) => `${TUTORIALS_BASE}/${fileName(t, stories ? "stories" : "video")}`;
export const posterSrc = (t: Tutorial) => `${TUTORIALS_BASE}/${fileName(t, "poster")}`;

/** Recursos que contam para a cobertura: tudo do catálogo, menos conta, suporte e campanhas. */
export const coverableFeatures = () => COPILOT_FEATURES.filter(f => f.kind !== "conta" && !f.availability && f.id !== "inicio");

/** Quanto da plataforma os vídeos publicados mostram. */
export function tutorialCoverage(list: Tutorial[] = TUTORIALS) {
  const all = coverableFeatures();
  const shown = new Set(list.filter(t => t.published).flatMap(t => t.features));
  const covered = all.filter(f => shown.has(f.id));
  return { total: all.length, covered: covered.length, missing: all.filter(f => !shown.has(f.id)) };
}

const KEY = "ms_tutorials_seen";
/** Vídeos vistos só neste navegador (ids de vídeo, sem dado pessoal). */
export function loadSeen(storage: Pick<Storage, "getItem"> = localStorage): string[] {
  try { const v = JSON.parse(storage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; }
}
export function markSeen(id: string, storage: Pick<Storage, "getItem" | "setItem"> = localStorage): string[] {
  const next = [...new Set([...loadSeen(storage), id])];
  try { storage.setItem(KEY, JSON.stringify(next)); } catch { /* armazenamento bloqueado */ }
  return next;
}
/** Conta como visto ao passar de 80% do vídeo (ou ao terminar). */
export const watchedEnough = (current: number, duration: number) => duration > 0 && current / duration >= 0.8;
