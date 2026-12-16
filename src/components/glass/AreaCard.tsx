import { Link } from "react-router-dom";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Cartão de vidro que leva a uma área inteira. */
export function AreaCard({ to, icon: Icon, title, text, className }: { to: string; icon: LucideIcon; title: string; text: string; className?: string }) {
  return (
    <Link to={to} className={cn("glass glass-lift flex min-w-0 items-center gap-3.5 rounded-[1.6rem] p-4 md:gap-4 md:p-5", className)}>
      <span className="glass-orb h-12 w-12 rounded-2xl md:h-14 md:w-14"><Icon className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold leading-tight tracking-tight">{title}</span>
        <span className="glass-muted mt-0.5 block text-[0.9rem] leading-snug">{text}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 opacity-70" aria-hidden="true" />
    </Link>
  );
}
