import type { GlassTone } from "@/lib/navigation";

/** Fundo de luz fixo atrás das superfícies de vidro. A cor diz em que área a pessoa está. */
export function GlassBackdrop({ tone = "verde" }: { tone?: GlassTone }) {
  return <div aria-hidden="true" data-tone={tone} className="glass-wall pointer-events-none fixed inset-0 z-0" />;
}
