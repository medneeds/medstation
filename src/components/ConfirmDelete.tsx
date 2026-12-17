import { useState, type ReactNode } from "react";
import { Loader2, Trash2 } from "lucide-react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

/**
 * "Tem certeza?" antes de excluir. Só fecha depois que onConfirm termina; se ele falhar, fica aberto e avisa.
 * Os toques não passam para o que está atrás: a janela abre de dentro de itens que também são clicáveis.
 */
export function ConfirmDelete({ title, description, onConfirm, trigger, open, onOpenChange, action }: {
  title: string; description: ReactNode; onConfirm: () => Promise<void>;
  action?: string; trigger?: ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void;
}) {
  const [own, setOwn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const shown = open ?? own;
  const set = (o: boolean) => { if (busy) return; setError(""); setOwn(o); onOpenChange?.(o); };

  const confirm = async () => {
    setBusy(true); setError("");
    try {
      await onConfirm();
      setOwn(false); onOpenChange?.(false);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Não consegui excluir agora. Confira a conexão e tente de novo.");
    } finally { setBusy(false); }
  };

  return (
    <AlertDialog open={shown} onOpenChange={set}>
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-[1.75rem] p-6 sm:rounded-[1.75rem]" onClick={(e) => e.stopPropagation()}>
        <AlertDialogHeader className="text-left sm:text-left">
          <AlertDialogTitle className="text-xl">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-base leading-relaxed">{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="text-sm font-medium text-destructive dark:text-[hsl(4_95%_82%)]">{error}</p>}
        <AlertDialogFooter className="mt-2 gap-2 sm:space-x-0">
          <AlertDialogCancel disabled={busy} className="mt-0 h-12 rounded-full px-6">Cancelar</AlertDialogCancel>
          <button type="button" onClick={() => void confirm()} disabled={busy}
            className={action ? "glass-cta inline-flex h-12 items-center justify-center rounded-full px-6 text-sm font-semibold" : "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[hsl(4_68%_42%)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[hsl(4_68%_36%)] disabled:opacity-70"}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : action ? null : <Trash2 className="h-4 w-4" aria-hidden="true" />}
            {action ?? (busy ? "Excluindo..." : "Excluir")}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
