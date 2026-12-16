import {
  Activity, Ambulance, ArrowRightLeft, Bandage, BedDouble, BookOpen, Calculator, CalendarDays, CircleHelp, ClipboardList, Compass, Droplets, FileCheck, FileCog, FilePen, FileQuestion, FileText, FlaskConical, Gauge, GitCompareArrows, HeartPulse, House, ListOrdered, ListPlus, Mail, MessagesSquare, Pill, Scale, ShieldCheck, Syringe, TestTube, Timer, TrendingUp, TriangleAlert, UserCheck, Users, Wind, Zap, type LucideIcon,
} from "lucide-react";

/**
 * Abertura de cada assistente — apenas conteúdo de UI.
 * As sugestões preenchem o campo de mensagem; não alteram prompts do backend.
 * São sempre quatro, para fechar o quadro 2 × 2 de cartões.
 */
export interface AgentSuggestion {
  icon: LucideIcon;
  /** Texto que vai para o campo de mensagem. */
  text: string;
  /** Texto do cartão, quando o conteúdo é um dado bruto. */
  label?: string;
}

export const AGENT_SUGGESTIONS: Record<string, AgentSuggestion[]> = {
  examinus: [
    { icon: FlaskConical, text: "Resuma este hemograma e destaque o que está alterado" },
    { icon: ListPlus, text: "Quais exames complementares valem a pena neste caso?" },
    { icon: BookOpen, text: "Explique para que serve este exame e as contraindicações" },
    { icon: TrendingUp, text: "Compare estes exames e mostre a tendência" },
  ],
  clinicus: [
    { icon: FileText, text: "Monte a anamnese a partir destas informações soltas" },
    { icon: ClipboardList, text: "Transforme este caso em relatório médico" },
    { icon: ArrowRightLeft, text: "Prepare a passagem de caso para a cardiologia" },
    { icon: CalendarDays, text: "Escreva a evolução do dia com estes dados" },
  ],
  gasometrus: [
    { icon: Wind, text: "pH 7,21 pCO2 58 HCO3 20 BE -6 Lac 3,1", label: "Ver um exemplo de gasometria interpretada" },
    { icon: ListOrdered, text: "Faça a leitura sistemática desta gasometria" },
    { icon: GitCompareArrows, text: "Distúrbio misto? Analise passo a passo" },
    { icon: Calculator, text: "Calcule o ânion gap com estes valores" },
  ],
  prescriptus: [
    { icon: Pill, text: "Prescrição para pneumonia comunitária em adulto" },
    { icon: Droplets, text: "Ajuste de dose na insuficiência renal" },
    { icon: GitCompareArrows, text: "Interações relevantes desta prescrição" },
    { icon: House, text: "Receita de alta para gastroenterite aguda" },
  ],
  protocolus: [
    { icon: Timer, text: "Conduta atual em sepse nas primeiras 3 horas" },
    { icon: HeartPulse, text: "Protocolo de dor torácica na emergência" },
    { icon: Activity, text: "Manejo de fibrilação atrial de início recente" },
    { icon: Zap, text: "Manejo de hipercalemia grave" },
  ],
  codexus: [
    { icon: Wind, text: "CID para pneumonia adquirida na comunidade" },
    { icon: Droplets, text: "Códigos para diabetes tipo 2 com nefropatia" },
    { icon: Gauge, text: "CID de crise hipertensiva" },
    { icon: GitCompareArrows, text: "Compare os códigos possíveis para dor torácica" },
  ],
  atestus: [
    { icon: CalendarDays, text: "Atestado de 3 dias por quadro gripal" },
    { icon: UserCheck, text: "Declaração de comparecimento" },
    { icon: BedDouble, text: "Atestado de repouso pós-procedimento" },
    { icon: Users, text: "Atestado de acompanhante" },
  ],
  orientus: [
    { icon: Wind, text: "Orientações de alta após crise asmática" },
    { icon: Pill, text: "Explique o uso da medicação para o paciente" },
    { icon: TriangleAlert, text: "Sinais de alarme para retorno imediato" },
    { icon: Bandage, text: "Cuidados com a ferida operatória em casa" },
  ],
  mediscuss: [
    { icon: FileQuestion, text: "Monte o pedido de parecer para a nefrologia" },
    { icon: BedDouble, text: "Justifique a indicação de UTI para este caso" },
    { icon: Ambulance, text: "Prepare a solicitação de transferência" },
    { icon: MessagesSquare, text: "Discuta as hipóteses deste caso" },
  ],
  legalis: [
    { icon: FilePen, text: "Como registrar uma recusa de tratamento?" },
    { icon: ShieldCheck, text: "Blindagem do prontuário em evasão hospitalar" },
    { icon: Scale, text: "Aspectos éticos da alta a pedido" },
    { icon: FileCheck, text: "Quais cuidados ao emitir um atestado?" },
  ],
  operador: [
    { icon: FileCog, text: "Transforme esta anotação solta em evolução SOAP" },
    { icon: FlaskConical, text: "Organize estes exames por data e destaque o que está alterado" },
    { icon: Compass, text: "Qual assistente uso para justificar uma vaga de UTI?" },
    { icon: Mail, text: "Escreva a carta de interconsulta deste caso" },
  ],
  numerus: [
    { icon: Droplets, text: "Clearance de creatinina deste paciente" },
    { icon: Syringe, text: "Dose de noradrenalina para 70 kg" },
    { icon: TestTube, text: "Correção de sódio em hiponatremia grave" },
    { icon: Gauge, text: "Velocidade desta infusão na bomba" },
  ],
  scorius: [
    { icon: HeartPulse, text: "Calcule o CHA2DS2-VASc deste paciente" },
    { icon: Wind, text: "Escore de gravidade para pneumonia (CURB-65)" },
    { icon: Activity, text: "Aplique o SOFA com estes dados" },
    { icon: CircleHelp, text: "Qual escore usar na suspeita de TEP?" },
  ],
};

export function getAgentSuggestions(agentType: string): AgentSuggestion[] {
  return AGENT_SUGGESTIONS[agentType] ?? [];
}

export interface AgentGreeting { title: string; subtitle: string }

const GREETINGS: Record<string, AgentGreeting> = {
  clinicus: {
    title: "Às ordens, doutor(a). O caso é seu, a digitação é minha.",
    subtitle: "Pode falar livre — sintomas soltos, exame físico, áudio do plantão. Eu organizo, estruturo e devolvo a anamnese pronta para colar no prontuário.",
  },
  examinus: {
    title: "Laboratório e imagem na mesa. Pode mandar.",
    subtitle: "Cole resultados, envie PDF ou foto — laboratoriais ou laudos de imagem (TC, RM, USG, RX). Devolvo em segundos só o que está alterado e muda a sua conduta.",
  },
  prescriptus: {
    title: "Receituário pronto. Qual o cenário?",
    subtitle: "Descreva o paciente — eu devolvo prescrição com dose, via, ajuste renal e a evidência por trás. Sem chute.",
  },
  gasometrus: {
    title: "Pode soltar a gasometria.",
    subtitle: "Em segundos: distúrbio, compensação esperada, ânion gap e a conduta à beira-leito.",
  },
  atestus: {
    title: "Atestado em três linhas. Diga o essencial.",
    subtitle: "CID e dias de afastamento — eu cuido da redação, sem floreio e sem descrever doença.",
  },
  codexus: {
    title: "Sou rápido com CID. Pode descrever.",
    subtitle: "Quadro clínico ou termo livre — devolvo os códigos candidatos prontos para colar no sistema.",
  },
  scorius: {
    title: "Qual escore aplicamos hoje?",
    subtitle: "CHA₂DS₂-VASc, qSOFA, NEWS, Wells… diga o cenário e eu pontuo com a interpretação clínica.",
  },
  numerus: {
    title: "Calculadora afiada. O que precisa?",
    subtitle: "Doses pediátricas, clearance, conversões, infusões — manda o dado bruto que eu entrego o número certo.",
  },
  protocolus: {
    title: "Diretrizes na ponta. Qual condição?",
    subtitle: "Trago o protocolo (AHA, ESC, WHO, SBC) com a recomendação atualizada e o nível de evidência.",
  },
  orientus: {
    title: "Vamos traduzir isso para o paciente.",
    subtitle: "Diga o quadro e o tratamento — escrevo a orientação de alta em linguagem clara, do jeito que ele entende em casa.",
  },
  mediscuss: {
    title: "Vamos discutir o caso.",
    subtitle: "Conte o quadro e a dúvida. Eu monto o parecer, o pedido de UTI ou a transferência, com a justificativa clínica.",
  },
  legalis: {
    title: "Dúvida ética ou jurídica? Pode perguntar.",
    subtitle: "Registro em prontuário, recusa de tratamento, sigilo, alta a pedido: mostro o cuidado e como documentar.",
  },
  operador: {
    title: "Deixe a papelada comigo.",
    subtitle: "Cole anotações, exames ou documentos. Eu converto, organizo e indico o assistente certo.",
  },
};

const PROFESSOR_GREETING: AgentGreeting = {
  title: "Qual diagnóstico vamos entender hoje?",
  subtitle: "Qual doença, sintoma ou síndrome está em discussão?",
};

export function getAgentGreeting(agentType: string, agentName: string, professor = false): AgentGreeting {
  if (professor) return PROFESSOR_GREETING;
  return GREETINGS[agentType] ?? { title: `Pronto, doutor(a). ${agentName} a postos.`, subtitle: "Pode começar, eu cuido do resto." };
}
