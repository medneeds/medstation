import { cn } from "@/lib/utils";

interface LogoMarkProps {
  className?: string;
}

/**
 * Símbolo da MedStation: só os dois picos, que juntos formam o M. Sem moldura nem outros traços.
 * O pico da frente usa a cor do texto; o de trás, a cor de destaque da área.
 * O mesmo desenho está em public/favicon.svg e na cópia da landing em index.html.
 */
export function LogoMark({ className }: LogoMarkProps) {
  return (
    <svg viewBox="4.5 6 23 18" xmlns="http://www.w3.org/2000/svg" fill="none" strokeLinejoin="round" className={cn("block", className)} aria-hidden="true">
      <path d="M17.2 22.4 H26.4 L20.2 11 L17.6 15.8" stroke="hsl(var(--primary))" strokeWidth="1.7" />
      <path d="M6 22.4 L13 8 L20 22.4 Z" stroke="currentColor" strokeWidth="1.9" />
    </svg>
  );
}

/** A mesma marca em traço único, na cor do texto: assinatura discreta nas telas de trabalho. */
export function LogoLine({ className }: LogoMarkProps) {
  return (
    <svg viewBox="4.5 6 23 18" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" strokeLinejoin="round" className={cn("block", className)} aria-hidden="true">
      <path d="M17.2 22.4 H26.4 L20.2 11 L17.6 15.8" strokeWidth="1.5" />
      <path d="M6 22.4 L13 8 L20 22.4 Z" strokeWidth="1.9" />
    </svg>
  );
}
