// Painel da Black reaberta: gera o link individual de 24 h, copia/compartilha e
// acompanha quem abriu, foi ao pagamento ou comprou. Tudo pela função admin-offer-pass.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Copy, Link2, Loader2, MessageCircle, XCircle } from "lucide-react";
import { whatsappLink } from "@/lib/blackAdmin";
import { offerPassMessage, offerPassUrl } from "@/lib/offerPass";

type Pass = {
  id: string;
  token: string;
  email: string;
  note: string | null;
  expires_at: string;
  created_at: string;
  first_opened_at: string | null;
  last_checkout_at: string | null;
  status: "valid" | "expired" | "revoked" | "used" | "purchased";
};

const STATUS: Record<Pass["status"], { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  valid: { label: "Valendo", variant: "default" },
  purchased: { label: "Comprou", variant: "secondary" },
  expired: { label: "Expirou", variant: "outline" },
  revoked: { label: "Revogado", variant: "destructive" },
  used: { label: "Usado", variant: "outline" },
};

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";

export function OfferPassPanel() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<{ url: string; email: string; phone: string } | null>(null);
  const [passes, setPasses] = useState<Pass[]>([]);

  const call = useCallback(async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke("admin-offer-pass", { body });
    if (error || data?.error) throw new Error(data?.error ?? error?.message ?? "Falha");
    return data;
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await call({ action: "list" });
      setPasses(data.passes ?? []);
    } catch (err) {
      toast({ variant: "destructive", title: "Links da Black reaberta", description: (err as Error).message });
    }
  }, [call, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const data = await call({ action: "create", email, note, hours: 24 });
      const url = offerPassUrl(data.pass.token);
      setCreated({ url, email: data.pass.email, phone });
      await navigator.clipboard.writeText(url).catch(() => undefined);
      toast({ title: "Link gerado e copiado", description: `Vale 24 h para ${data.pass.email}.` });
      setEmail("");
      setPhone("");
      setNote("");
      void load();
    } catch (err) {
      toast({ variant: "destructive", title: "Não gerou o link", description: (err as Error).message });
    } finally {
      setCreating(false);
    }
  };

  const revoke = async (id: string) => {
    try {
      await call({ action: "revoke", id });
      void load();
    } catch (err) {
      toast({ variant: "destructive", title: "Não revogou", description: (err as Error).message });
    }
  };

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text);
    toast({ title: "Copiado" });
  };

  const wa = created ? whatsappLink(created.phone, offerPassMessage(created.url)) : null;

  return (
    <Card className="space-y-4 p-4">
      <div>
        <h2 className="flex items-center gap-2 font-semibold">
          <Link2 className="h-4 w-4" /> Black reaberta · link individual de 24 h
        </h2>
        <p className="text-sm text-muted-foreground">
          Anual por R$ 399,90 sem o Arsenal Med, só para o e-mail informado. Vencido o prazo, o pagamento é recusado.
        </p>
      </div>

      <form onSubmit={create} className="grid gap-2 md:grid-cols-[1.4fr_1fr_1fr_auto]">
        <Input type="email" required placeholder="E-mail do médico" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input placeholder="WhatsApp (opcional)" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <Input placeholder="Observação (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <Button type="submit" disabled={creating}>
          {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Gerar link"}
        </Button>
      </form>

      {created && (
        <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
          <p className="break-all font-mono text-xs">{created.url}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => copy(created.url)}>
              <Copy className="h-3.5 w-3.5" /> Copiar link
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => copy(offerPassMessage(created.url))}>
              <Copy className="h-3.5 w-3.5" /> Copiar mensagem
            </Button>
            {wa && (
              <Button size="sm" asChild className="gap-1.5">
                <a href={wa} target="_blank" rel="noreferrer">
                  <MessageCircle className="h-3.5 w-3.5" /> Enviar no WhatsApp
                </a>
              </Button>
            )}
          </div>
        </div>
      )}

      {passes.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="py-1.5 pr-3">E-mail</th>
                <th className="pr-3">Status</th>
                <th className="pr-3">Vence</th>
                <th className="pr-3">Abriu</th>
                <th className="pr-3">Foi pagar</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {passes.map((p) => (
                <tr key={p.id} className="border-t border-border">
                  <td className="py-1.5 pr-3">
                    {p.email}
                    {p.note && <span className="block text-xs text-muted-foreground">{p.note}</span>}
                  </td>
                  <td className="pr-3"><Badge variant={STATUS[p.status].variant}>{STATUS[p.status].label}</Badge></td>
                  <td className="pr-3">{when(p.expires_at)}</td>
                  <td className="pr-3">{when(p.first_opened_at)}</td>
                  <td className="pr-3">{when(p.last_checkout_at)}</td>
                  <td className="whitespace-nowrap text-right">
                    <Button size="icon" variant="ghost" title="Copiar link" onClick={() => copy(offerPassUrl(p.token))}>
                      <Copy className="h-4 w-4" />
                    </Button>
                    {p.status === "valid" && (
                      <Button size="icon" variant="ghost" title="Revogar" onClick={() => revoke(p.id)}>
                        <XCircle className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
