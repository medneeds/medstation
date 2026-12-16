import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { GlassBackdrop } from "@/components/glass/GlassBackdrop";
import { LogoMark } from "@/components/LogoMark";
import { Wordmark } from "@/components/Wordmark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ALL_ASSISTANTS } from "@/lib/discoveryPaths";
import robot from "@/assets/medstation-robot-walking.webp";

/** Os 12 assistentes em volta do robô. Só imagem: nada aqui recebe foco nem clique. */
function Constellation() {
  return (
    <div aria-hidden="true" className="relative aspect-square w-[min(100%,40rem,64vh)]">
      <img src={robot} alt="" width={600} height={600} fetchPriority="high"
        className="absolute inset-[21%] h-[58%] w-[58%] object-contain drop-shadow-[0_26px_30px_rgb(3_40_28/0.38)]" />
      {ALL_ASSISTANTS.map((a, i) => {
        const angle = (i / ALL_ASSISTANTS.length) * Math.PI * 2 - Math.PI / 2;
        return (
          <span key={a.slug} className="absolute flex w-28 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5"
            style={{ left: `${50 + Math.cos(angle) * 43}%`, top: `${50 + Math.sin(angle) * 42}%` }}>
            <span className="glass-orb h-12 w-12 rounded-[0.95rem] motion-safe:animate-[robot-float_7s_ease-in-out_infinite] xl:h-[3.6rem] xl:w-[3.6rem] xl:rounded-[1.1rem]" style={{ animationDelay: `${-i * 0.9}s` }}>
              <a.icon className="h-[46%] w-[46%]" strokeWidth={1.8} />
            </span>
            <span className="text-xs font-semibold xl:text-[0.82rem]">{a.title}</span>
          </span>
        );
      })}
    </div>
  );
}

/** Moldura das telas de acesso: marca, tema e painel de vidro; no computador, a cena ao lado. */
export function AuthScene({ children, scene = true }: { children: ReactNode; scene?: boolean }) {
  return (
    <div className="glass-scope relative min-h-dvh overflow-x-clip">
      <GlassBackdrop />
      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[96rem] flex-col px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(0.9rem,env(safe-area-inset-top))] sm:px-8 xl:px-12">
        <header className="flex items-center justify-between">
          <span className="flex items-center gap-3"><LogoMark className="h-10 w-10" /> <Wordmark className="h-6" /></span>
          <div className="glass rounded-full [&_button]:h-11 [&_button]:w-11 [&_button]:rounded-full"><ThemeToggle /></div>
        </header>
        <div className={`flex flex-1 items-center justify-center py-5 lg:py-3 ${scene ? "lg:grid lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:gap-8 xl:gap-16" : ""}`}>
          <motion.main initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} className="w-full max-w-[30rem]">
            {children}
          </motion.main>
          {scene && (
            <motion.aside initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: 0.1 }} className="hidden flex-col items-center justify-center gap-3 lg:flex">
              <Constellation />
              <p className="text-center text-[2rem] font-bold leading-[1.04] tracking-tight xl:text-[2.9rem]">Produza mais. Digite menos.</p>
            </motion.aside>
          )}
        </div>
        <footer className="glass-muted text-center text-[0.82rem] lg:text-left">
          © {new Date().getFullYear()} MedStation ·{" "}
          <a href="/privacidade" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Privacidade</a>
        </footer>
      </div>
    </div>
  );
}
