import { BedDouble, Building2, ClipboardList, Siren, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ClinicalContext } from "@/hooks/useConsultation";

export const CLINICAL_CONTEXT_TITLES: Record<ClinicalContext, string> = {
  consultorio: "Anamnese · Consultório",
  emergencia_rapida: "Emergência · Avaliação rápida",
  emergencia_admissao: "Emergência · Admissão completa",
  emergencia_admissao_v2: "Admissão Emergência 2.0",
  emergencia_evolucao: "Emergência · Evolução diária (Intensivus)",
  enfermaria: "Admissão · Enfermaria",
  psf: "PSF · Medicina de Família e Comunidade",
  soap: "Nota SOAP",
};

interface Props {
  value: ClinicalContext;
  onChange: (value: ClinicalContext) => void;
  className?: string;
}

/** Consultório, PSF, SOAP, Enfermaria ou Emergência; na Emergência, avaliação rápida ou admissão completa. */
export function ClinicalContextSelector({ value, onChange, className }: Props) {
  const isEmergency = value === "emergencia_rapida" || value === "emergencia_admissao" || value === "emergencia_admissao_v2" || value === "emergencia_evolucao";
  const pill = (active: boolean) =>
    cn(
      "inline-flex items-center justify-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-medium transition-all whitespace-nowrap",
      active ? "bg-card text-primary shadow-sm border border-border/50" : "text-muted-foreground hover:text-foreground"
    );

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <div className="inline-flex items-center gap-0.5 rounded-xl bg-muted/60 border border-border/60 p-0.5" role="group" aria-label="Contexto do atendimento">
        <button type="button" aria-pressed={value === "consultorio"} onClick={() => onChange("consultorio")} className={pill(value === "consultorio")}>
          <Building2 className="h-3.5 w-3.5" />
          Consultório
        </button>
        <button type="button" aria-pressed={value === "psf"} onClick={() => onChange("psf")} className={pill(value === "psf")} title="Medicina de Família e Comunidade · Estratégia Saúde da Família">
          <Users className="h-3.5 w-3.5" />
          PSF
        </button>
        <button type="button" aria-pressed={value === "soap"} onClick={() => onChange("soap")} className={pill(value === "soap")} title="Subjetivo, Objetivo, Avaliação e Plano">
          <ClipboardList className="h-3.5 w-3.5" />
          SOAP
        </button>
        <button type="button" aria-pressed={value === "enfermaria"} onClick={() => onChange("enfermaria")} className={pill(value === "enfermaria")} title="Admissão de enfermaria (clínica médica)">
          <BedDouble className="h-3.5 w-3.5" />
          Enfermaria
        </button>
        <button
          type="button"
          aria-pressed={isEmergency}
          onClick={() => !isEmergency && onChange("emergencia_rapida")}
          className={pill(isEmergency)}
        >
          <Siren className="h-3.5 w-3.5" />
          Emergência
        </button>
      </div>
      {isEmergency && (
        <div className="inline-flex items-center gap-0.5 rounded-xl bg-muted/60 border border-border/60 p-0.5" role="group" aria-label="Tipo de registro na emergência">
          <button type="button" aria-pressed={value === "emergencia_rapida"} onClick={() => onChange("emergencia_rapida")} className={pill(value === "emergencia_rapida")}>
            Rápida
          </button>
          <button type="button" aria-pressed={value === "emergencia_admissao"} onClick={() => onChange("emergencia_admissao")} className={pill(value === "emergencia_admissao")}>
            Admissão
          </button>
          <button type="button" aria-pressed={value === "emergencia_admissao_v2"} onClick={() => onChange("emergencia_admissao_v2")} className={pill(value === "emergencia_admissao_v2")} title="Admissão Emergência 2.0">
            Admissão 2.0
          </button>
          <button type="button" aria-pressed={value === "emergencia_evolucao"} onClick={() => onChange("emergencia_evolucao")} className={pill(value === "emergencia_evolucao")} title="Evolução diária na emergência (Intensivus)">
            Evolução
          </button>
        </div>
      )}
    </div>
  );
}
