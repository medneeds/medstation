import { useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
import { CreditCard, FolderOpen, Gift, LogOut, Monitor, Moon, Sun, User } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useProfile } from "@/contexts/ProfileContext";
import { supabase } from "@/integrations/supabase/client";

export function HeaderUserMenu({ glass = false }: { glass?: boolean }) {
  const navigate = useNavigate();
  const { profile } = useProfile();
  const { theme, setTheme } = useTheme();

  const getInitials = () => {
    if (!profile?.full_name) return "?";
    const names = profile.full_name.split(" ");
    if (names.length === 1) return names[0][0].toUpperCase();
    return (names[0][0] + names[names.length - 1][0]).toUpperCase();
  };

  const getTitle = () => {
    if (!profile?.gender) return "Dr(a)";
    return profile.gender === "M" ? "Dr." : profile.gender === "F" ? "Dra." : "Dr(a)";
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const displayName = profile?.full_name?.split(" ")[0] || "—";
  const crmLine =
    (profile as { professional_status?: string } | null)?.professional_status === "interno" && !profile?.crm
      ? "Interno de medicina"
      : profile?.crm && profile?.crm_state
      ? `CRM-${profile.crm_state} ${profile.crm}`
      : profile?.specialty || "Médico";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Minha conta" className={cn("flex h-11 shrink-0 items-center gap-2 rounded-full p-1 transition-colors 2xl:pr-4", glass ? "glass" : "border border-border hover:bg-accent")}>
        <Avatar className="h-9 w-9">
          <AvatarImage src={profile?.avatar_url || ""} alt="" />
          <AvatarFallback className={cn("text-xs font-bold", glass ? "bg-transparent text-inherit" : "bg-muted text-foreground")}>
            {getInitials()}
          </AvatarFallback>
        </Avatar>
        <div className="hidden 2xl:flex flex-col items-start leading-none">
          <span className="max-w-[140px] truncate text-sm font-semibold">
            {getTitle()} {displayName}
          </span>
          <span className={cn("mt-0.5 max-w-[140px] truncate text-xs", glass ? "glass-muted" : "text-muted-foreground")}>
            {crmLine}
          </span>
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 rounded-2xl p-1.5">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">{getTitle()} {displayName}</span>
          <span className="font-mono text-2xs uppercase tracking-mono text-muted-foreground">{crmLine}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {/* No telefone o botão de tema sai do topo; aqui ele está sempre à mão */}
        <div role="group" aria-label="Tema" className="mx-1 mb-1 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
          {([["light", "Claro", Sun], ["dark", "Escuro", Moon], ["system", "Sistema", Monitor]] as const).map(([id, label, Icon]) => (
            <button key={id} type="button" aria-pressed={(theme ?? "system") === id} onClick={() => setTheme(id)}
              className={cn("flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-medium", (theme ?? "system") === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}>
              <Icon className="h-4 w-4" aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
        <DropdownMenuItem onClick={() => navigate("/registros")}>
          <FolderOpen className="mr-2 h-4 w-4" />
          Meus registros
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate("/settings")}>
          <User className="mr-2 h-4 w-4" />
          Perfil
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate("/assinatura")}>
          <CreditCard className="mr-2 h-4 w-4" />
          Assinatura
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate("/indicar")}>
          <Gift className="mr-2 h-4 w-4 text-primary" />
          <span className="flex-1">Indicar e ganhar</span>
          <span className="font-mono text-2xs text-primary/80">+30d</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
          <LogOut className="mr-2 h-4 w-4" />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
