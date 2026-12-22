import { splitDataAlert } from "@/lib/admissaoEmergenciaV2";
import { OptimizePanel, OptimizeLossWarning, BroomIcon, CharCounter } from "@/components/chat/OptimizePanel";
import { abbreviateTitles, buildOptimizePrompt, cleanSpecialChars, isLocalOnly, type OptimizeOptionId } from "@/lib/otimizarTexto";
import { cn } from "@/lib/utils";
import { getAgentGreeting, getAgentSuggestions } from "@/lib/agentIntro";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { AgentIntro } from "@/components/chat/AgentIntro";
import { OutputControl } from "@/components/chat/OutputControl";
import { AssistantGlyph } from "@/components/AssistantGlyph";
import { ProfessorControls } from "@/components/chat/ProfessorControls";
import { OperadorActionBar, OperadorReferrals } from "@/components/chat/OperadorControls";
import { ChatMobileMenu } from "@/components/chat/ChatMobileMenu";
import { DEFAULT_OPERADOR_ACTION, splitOperadorReferrals } from "@/lib/operador";
import { AtestusShortcut } from "@/components/chat/AtestusShortcut";
import { isAfastamentoResponse } from "@/lib/codexusAfastamento";
import { clinicusModeMetadata, resolveClinicusTeachingModes, restoreClinicusTeachingMode, type ProfessorStyle } from "@/lib/clinicusProfessor";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { createPortal, flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AudioPlayer } from "@/components/AudioPlayer";
import { supabase } from "@/integrations/supabase/client";
import { getActiveSession } from "@/lib/sessionSafety";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { Loader2, AlertTriangle, Stethoscope, ScanLine, X, Activity , ArrowRightLeft } from "lucide-react";
import { compressImage, messageWithImages, MAX_CHAT_IMAGES, type ChatImage } from "@/lib/chatImages";
import { StreamCursor } from "@/components/chat/StreamCursor";
import {
  ECG_FUNCTION_NAME,
  ECG_ORIGIN,
  appendEcgFiles,
  buildEcgRequestBody,
  collectEcgEvidenceIds,
  describeEcgMessage,
  ecgAssistantMessageMetadata,
  ecgChipLabel,
  ecgEvidenceMetadata,
  ecgStoragePath,
  ecgUserMessageMetadata,
  
  normalizeEcgPrompt,
  selectEcgEvidenceIdsForRequest,
  type EcgMime,
  type EcgOutputMode,
} from "@/lib/ecgInterpreter";
import {
  INTERPRETER_MODALITIES,
  INTERPRETER_MODALITY_HINT,
  INTERPRETER_MODALITY_LABEL,
  applyModalityDetection,
  conversationInterpreterModality,
  detectInterpreterModality,
  interpreterCopy,
  type InterpreterModality,
} from "@/lib/interpreterModality";
import {
  MAX_RADIOLOGY_IMAGES,
  RADIOLOGY_ACCEPT_ATTR,
  appendRadiologyFiles,
  buildRadiologyRequestBody,
  canSendRadiologyMessage,
  collectRadiologyEvidenceIds,
  describeRadiologyMessage,
  formatBytes,
  normalizeRadiologyPrompt,
  radiologyAssistantMessageMetadata,
  radiologyChipLabel,
  radiologyEvidenceMetadata,
  RADIOLOGY_ORIGIN,
  radiologyStoragePath,
  radiologyUserMessageMetadata,
  resolveExaminusModes,
  routeExaminusFiles,
  selectEvidenceIdsForRequest,
  type RadiologyMime,
  type RadiologyOutputMode,
} from "@/lib/radiologyInterpreter";
import { exportAgentConversationToPDF } from "@/utils/pdfExport";
import { MIN_PDF_TEXT_CHARS, pdfTextPages, pdfToImages, pdfToImageFiles } from "@/utils/pdfToImages";
import { AgentVoiceInput, type VoiceDeliveryOptions } from "@/components/AgentVoiceInput";
import { applySpoken } from "@/lib/voiceAccess";
import { ThinkingIndicator } from "@/components/ThinkingIndicator";
import { StructuredResponse } from "@/components/chat/StructuredResponse";
import { CaseSuggestionsPanel } from "@/components/chat/CaseSuggestionsPanel";
import { useAssistantPane } from "@/components/AssistantHeaderSlot";
import { SplitMenu } from "@/components/chat/SplitMenu";
import { INSERT_EVENT, joinDraft, type InsertDetail } from "@/lib/assistantStage";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { useSubscription } from "@/contexts/SubscriptionContext";

import { SaveToVaultButton } from "@/components/chat/SaveToVaultButton";
import { SaveToPatientButton } from "@/components/chat/SaveToPatientButton";
import { CustomizeReplyButton } from "@/components/chat/CustomizeReplyButton";
import { 
  Send, 
  Paperclip, 
  Plus, 
  History,
  FolderOpen,
  Edit2,
  Trash2,
  Copy,
  Check,
  FileDown,
  FileText,
  FileUp,
  SeparatorVertical,
  Clock,
  Pill,
  ScrollText,
  ListChecks,
  Zap,
  CalendarDays,
  Minimize2,
  Lightbulb,
  Maximize2,
  ChevronDown,
  Expand,
  Shrink,
  LayoutPanelLeft,

  BookOpen,
  ClipboardList
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Toggle } from "@/components/ui/toggle";

const AGENTS_WITH_CONTROLS = new Set([
  "examinus",
  "clinicus",
  "prescriptus",
  "gasometrus",
  "codexus",
  "mediscuss",
  "legalis",
]);

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  audioBlob?: Blob;
  audioUrl?: string;
  transcription?: string;
  pending?: boolean;
  /** Metadados persistidos (ex.: Interpretador — IDs das radiografias em contexto). Nunca contém base64. */
  metadata?: unknown;
  /** Pré-visualizações locais (object URLs) da mensagem otimista; não persistidas. */
  attachments?: { previewUrl: string; name: string }[];
}

/** Radiografia pendente de envio no Interpretador (Examinus). */
interface RadiologyAttachment {
  id: string;
  file: File;
  mime: RadiologyMime;
  previewUrl: string;
  name: string;
  size: number;
}


/**
 * Consome um stream SSE no formato OpenAI (`data: {choices:[{delta:{content}}]}`),
 * chamando `onContent` com o texto acumulado a cada delta. Retorna o texto final.
 */
async function readAssistantSSE(
  body: ReadableStream<Uint8Array>,
  onContent: (accumulated: string) => void,
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let textBuffer = "";
  let accumulated = "";
  let finished = false;

  while (!finished) {
    const { done, value } = await reader.read();
    if (done) break;
    textBuffer += decoder.decode(value, { stream: true });

    let newlineIndex: number;
    while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
      let line = textBuffer.slice(0, newlineIndex);
      textBuffer = textBuffer.slice(newlineIndex + 1);
      if (line.endsWith("\r")) line = line.slice(0, -1);
      if (line.startsWith(":") || line.trim() === "") continue;
      if (!line.startsWith("data: ")) continue;

      const jsonStr = line.slice(6).trim();
      if (jsonStr === "[DONE]") { finished = true; break; }

      try {
        const parsed = JSON.parse(jsonStr);
        const content = parsed.choices?.[0]?.delta?.content as string | undefined;
        if (content) {
          accumulated += content;
          onContent(accumulated);
        }
      } catch {
        // JSON incompleto — devolve ao buffer e aguarda mais dados
        textBuffer = line + "\n" + textBuffer;
        break;
      }
    }
  }
  return accumulated;
}

interface Conversation {
  id: string;
  name: string;
  last_message: string;
  updated_at: string;
  agent_type: string;
  case_id: string | null;
  messages: Message[];
}

interface AgentChatProps {
  agentName: string;
  agentIcon: React.ReactNode;
  agentColor: string;
  agentType: string;
  caseId?: string;
  placeholder?: string;
  /** Modo Operador: ação já selecionada ao abrir (vem do subitem do menu). */
  initialOperadorAction?: string;
  actionButtons?: Array<{
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
  }>;
}

interface CaseOption {
  id: string;
  title: string;
  patient_name: string;
}

const MEDISCUSS_MODES = [
  { value: "auto", label: "Automático" },
  { value: "parecer_curto", label: "Parecer curto" },
  { value: "parecer_completo", label: "Parecer completo" },
  { value: "discussao", label: "Discussão clínica" },
  { value: "internacao", label: "Internação" },
  { value: "uti", label: "UTI" },
  { value: "transferencia", label: "Transferência / Regulação" },
  { value: "evolucao", label: "Evolução p/ discussão" },
];

const MEDISCUSS_SPECIALTIES = [
  { value: "auto", label: "Geral / Automático" },
  { value: "cardiologia", label: "Cardiologia" },
  { value: "neurologia", label: "Neurologia" },
  { value: "neurocirurgia", label: "Neurocirurgia" },
  { value: "cirurgia", label: "Cirurgia Geral" },
  { value: "infectologia", label: "Infectologia" },
  { value: "hematologia", label: "Hematologia" },
  { value: "nefrologia", label: "Nefrologia" },
  { value: "ortopedia", label: "Ortopedia" },
];

const LEGALIS_MODES = [
  { value: "auto", label: "Automático" },
  { value: "consulta_etica", label: "Consulta ética (CFM)" },
  { value: "blindagem", label: "Blindagem de registro" },
  { value: "defesa", label: "Defesa argumentativa" },
  { value: "documento", label: "Documento de proteção" },
];

const LEGALIS_SCENARIOS = [
  { value: "auto", label: "Automático" },
  { value: "emergencia", label: "Emergência" },
  { value: "uti", label: "UTI" },
  { value: "enfermaria", label: "Enfermaria" },
  { value: "consultorio", label: "Consultório" },
  { value: "telemedicina", label: "Telemedicina" },
  { value: "plantao", label: "Plantão / Regulação" },
];

const LEGALIS_TOPICS = [
  { value: "auto", label: "Geral" },
  { value: "responsabilidade", label: "Responsabilidade civil" },
  { value: "etico_profissional", label: "Ético-profissional (CRM)" },
  { value: "sigilo", label: "Sigilo e LGPD" },
  { value: "consentimento", label: "Consentimento / Recusa" },
  { value: "menor_incapaz", label: "Menor / Incapaz" },
  { value: "fim_de_vida", label: "Fim de vida" },
  { value: "prontuario", label: "Prontuário e atestados" },
  { value: "relacao_institucional", label: "Relação institucional" },
];


const CLINICUS_CONTEXTS = [
  { value: "consultorio", label: "Consultório" },
  { value: "psf", label: "PSF · Medicina de Família" },
  { value: "soap", label: "Modelo SOAP" },
  { value: "enfermaria", label: "Enfermaria / Clínica Médica" },
  { value: "emergencia_inicial", label: "Emergência · Avaliação Inicial" },
  { value: "emergencia_completa", label: "Emergência · Admissão Completa" },
  { value: "emergencia_admissao_v2", label: "Admissão Emergência 2.0" },
  { value: "emergencia_evolucao", label: "Emergência · Evolução diária (Intensivus)" },
  { value: "uti_admissao", label: "UTI · Admissão (Paciente Crítico)" },
  { value: "uti_evolucao", label: "UTI · Evolução / Plantão" },
  { value: "uti_evolucao_v2", label: "UTI · Evolução (Modelo Institucional)" },
  { value: "desfecho_alta", label: "Desfecho · Sumário de Alta" },
  { value: "desfecho_obito", label: "Desfecho · Óbito" },
] as const;

type ClinicusContext = (typeof CLINICUS_CONTEXTS)[number]["value"];

const CLINICUS_REPORT_TYPES = [
  { value: "relatorio_medico", label: "Relatório médico" },
  { value: "passagem_caso", label: "Passagem de caso" },
  { value: "relatorio_administrativo_internacao", label: "Relatório de internação" },
] as const;

type ClinicusReportType = (typeof CLINICUS_REPORT_TYPES)[number]["value"];

const CLINICUS_REPORT_PURPOSES = [
  { value: "geral", label: "Finalidade geral" },
  { value: "justificar_exame", label: "Justificar exame" },
  { value: "justificar_internacao", label: "Justificar internação" },
  { value: "justificar_medicacao", label: "Justificar medicação / alto custo" },
  { value: "convenio_pericia", label: "Convênio / perícia" },
  { value: "encaminhamento", label: "Encaminhamento" },
] as const;

const CLINICUS_HANDOFF_TARGETS = [
  { value: "auto", label: "Sem especialidade definida" },
  { value: "clinica_medica", label: "Clínica Médica" },
  { value: "cardiologia", label: "Cardiologia" },
  { value: "neurologia", label: "Neurologia" },
  { value: "neurocirurgia", label: "Neurocirurgia" },
  { value: "cirurgia", label: "Cirurgia Geral" },
  { value: "infectologia", label: "Infectologia" },
  { value: "nefrologia", label: "Nefrologia" },
  { value: "hematologia", label: "Hematologia" },
  { value: "ortopedia", label: "Ortopedia" },
  { value: "uti", label: "Terapia Intensiva (UTI)" },
  { value: "plantao", label: "Plantão seguinte (mesmo setor)" },
] as const;

// StreamCursor foi extraído para "@/components/chat/StreamCursor" (compartilhado com o Interpretador de ECG).

/**
 * Card compacto de resposta do assistente no Modo Workflow.
 * Evita duplicar o documento exibido no painel principal: mostra apenas
 * um indicador + prévia da primeira linha, apontando para o documento.
 */
function WorkflowAnswerChip({ content, streaming }: { content: string; streaming?: boolean }) {
  const trimmed = (content || "").replace(/\*\*/g, "").trim();
  const firstLine = trimmed.split("\n").find((l) => l.trim().length > 0)?.trim() ?? "";
  const preview = firstLine.length > 96 ? firstLine.slice(0, 96) + "…" : firstLine;
  return (
    <div className="w-full">
      <div className="flex items-center gap-2 text-xs">
        <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
        <span className="font-medium text-foreground/80">
          {streaming ? "Gerando documento…" : "Documento gerado"}
        </span>
        <span className="ml-auto text-[10px] uppercase tracking-wider text-muted-foreground/70 shrink-0">
          Ver no documento →
        </span>
      </div>
      {!streaming && preview && (
        <p className="mt-1 text-xs text-muted-foreground/80 line-clamp-2 leading-relaxed break-words">
          {preview}
        </p>
      )}
    </div>
  );
}




export function AgentChat({ 
  agentName, 
  agentIcon, 
  agentColor,
  agentType,
  caseId,
  placeholder = "Digite sua mensagem...",
  initialOperadorAction,
  actionButtons = []
}: AgentChatProps) {
  const { toast } = useToast();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const pane = useAssistantPane();
  const { subscribed } = useSubscription();
  const reopenRef = useRef<string | null>(caseId ? null : (() => { try { return sessionStorage.getItem(`ms_open_chat:${agentType}`); } catch { return null; } })());
  const [message, setMessage] = useState("");
  // Assinantes: sem limite de caracteres. Cadastrados sem assinatura: 30.000.
  const FREE_CHAR_LIMIT = 30000;
  const charLimit = subscribed ? Infinity : FREE_CHAR_LIMIT;
  const overLimit = message.length > charLimit;
  const nearLimit = !subscribed && message.length >= FREE_CHAR_LIMIT * 0.9;


  const [validationAnnouncement, setValidationAnnouncement] = useState("");
  // Leitor de tela: avisa uma vez que a resposta terminou (não lê o texto inteiro)
  const [responseAnnouncement, setResponseAnnouncement] = useState("");
  const [currentConversation, setCurrentConversation] = useState<Conversation | null>(null);
  const [lastConversation, setLastConversation] = useState<Conversation | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [editingConversationId, setEditingConversationId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [cases, setCases] = useState<CaseOption[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string | undefined>(caseId);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [usePipeSeparator, setUsePipeSeparator] = useState(false);
  const [includeTime, setIncludeTime] = useState(true);
  const [onlyAltered, setOnlyAltered] = useState(false);
  const [clinicalImpression, setClinicalImpression] = useState(false);
  const [compactMode, setCompactMode] = useState(true);
  const [examSuggestMode, setExamSuggestMode] = useState(false);
  // Interpretador (Examinus) — modalidades de primeira classe: radiografia de tórax e ECG.
  // Exclusivo com o Consultor. A modalidade é sempre visível e corrigível antes do envio.
  const [radiologyInterpretMode, setRadiologyInterpretMode] = useState(false);
  const [radiologyAttachments, setRadiologyAttachments] = useState<RadiologyAttachment[]>([]);
  // Fotos do chat comum: vão direto para o modelo multimodal junto com a próxima mensagem.
  const [chatImages, setChatImages] = useState<ChatImage[]>([]);
  const [interpreterModality, setInterpreterModality] = useState<InterpreterModality>("radiografia");
  /** Verdadeiro quando o médico escolheu a modalidade no seletor: a detecção automática nunca sobrepõe. */
  const [modalityLocked, setModalityLocked] = useState(false);
  const objectUrlsRef = useRef<string[]>([]);
  const radiologyActive = agentType === "examinus" && radiologyInterpretMode;
  const ecgInExaminus = radiologyActive && interpreterModality === "ecg";
  const copy = interpreterCopy(interpreterModality);
  const radiologyHistoricalIds = !radiologyActive
    ? []
    : ecgInExaminus
      ? collectEcgEvidenceIds(currentConversation?.messages ?? [])
      : collectRadiologyEvidenceIds(currentConversation?.messages ?? []);


  // Ao abrir/reabrir uma conversa que já usou o Interpretador, respeita a modalidade persistida.
  const conversationModality = radiologyActive
    ? conversationInterpreterModality(currentConversation?.messages ?? [])
    : null;
  useEffect(() => {
    if (!conversationModality) return;
    setInterpreterModality(conversationModality);
    setModalityLocked(true);
  }, [conversationModality, currentConversation?.id]);

  /** Troca manual de modalidade: sempre permitida antes do envio; descarta a fila pendente. */
  const chooseInterpreterModality = (next: InterpreterModality) => {
    if (next === interpreterModality) {
      setModalityLocked(true);
      return;
    }
    setModalityLocked(true);
    setInterpreterModality(next);
    if (radiologyAttachments.length > 0) {
      for (const att of radiologyAttachments) URL.revokeObjectURL(att.previewUrl);
      objectUrlsRef.current = objectUrlsRef.current.filter((u) => !radiologyAttachments.some((a) => a.previewUrl === u));
      setRadiologyAttachments([]);
      toast({ description: `Modalidade alterada para ${INTERPRETER_MODALITY_LABEL[next]}. Anexe o exame novamente.` });
    }
  };

  const canSend = radiologyActive
    ? canSendRadiologyMessage({ text: message, pendingCount: radiologyAttachments.length, historicalCount: radiologyHistoricalIds.length })
    : message.trim().length > 0 || chatImages.length > 0;

  /** Liga/desliga Consultor e Interpretador mantendo a exclusividade mútua. */
  const setExaminusModes = (change: { consultor?: boolean; interpretador?: boolean }) => {
    const next = resolveExaminusModes({ examSuggestMode, radiologyInterpretMode }, change);
    setExamSuggestMode(next.examSuggestMode);
    setRadiologyInterpretMode(next.radiologyInterpretMode);
    if (!next.radiologyInterpretMode && radiologyAttachments.length > 0) {
      // Ao sair do Interpretador, descarta as imagens ainda não enviadas.
      setRadiologyAttachments([]);
    }
  };

  // Libera as object URLs das pré-visualizações ao desmontar.
  useEffect(() => {
    return () => {
      for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
      objectUrlsRef.current = [];
    };
  }, []);
  const [directAHEMode, setDirectAHEMode] = useState(false);
  const [aheTemplate, setAheTemplate] = useState<ClinicusContext>("enfermaria");
  const [reportMode, setReportMode] = useState(false);
  const [professorMode, setProfessorMode] = useState(false);
  const [professorStyle, setProfessorStyle] = useState<ProfessorStyle>("formal");
  const [reportType, setReportType] = useState<ClinicusReportType>("relatorio_medico");
  const [reportPurpose, setReportPurpose] = useState("geral");
  const [reportSpecialty, setReportSpecialty] = useState("auto");

  /** Teaching and documentation are mutually exclusive without changing other assistants. */
  const setClinicusModes = (change: { anamnese?: boolean; relatorio?: boolean; professor?: boolean }) => {
    if (isLoading) return;
    const next = resolveClinicusTeachingModes({ directAHEMode, reportMode, professorMode }, change);
    setDirectAHEMode(next.directAHEMode);
    setReportMode(next.reportMode);
    setProfessorMode(next.professorMode);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const restoreTeachingMode = (messages: Message[]) => {
    if (agentType !== "clinicus") return;
    const restored = restoreClinicusTeachingMode(messages);
    setDirectAHEMode(restored.directAHEMode);
    setReportMode(restored.reportMode);
    setProfessorMode(restored.professorMode);
    setProfessorStyle(restored.professorStyle);
  };

  const [bulaInteligenteMode, setBulaInteligenteMode] = useState(false);
  const [receitaMode, setReceitaMode] = useState(false);
  /** Prescriptus: o médico manda o caso e recebe a terapêutica sugerida com evidência. */
  const [casoTerapeuticoMode, setCasoTerapeuticoMode] = useState(false);
  const [directLIMode, setDirectLIMode] = useState(false);
  const [quickCIDMode, setQuickCIDMode] = useState(false);
  /** CODexus D.A.: CIDs do atestado + dias por tipo de trabalho. Exclusivo com o C.R. */
  const [afastamentoMode, setAfastamentoMode] = useState(false);
  const toggleQuickCID = (on: boolean) => { setQuickCIDMode(on); if (on) setAfastamentoMode(false); };
  const toggleAfastamento = (on: boolean) => { setAfastamentoMode(on); if (on) setQuickCIDMode(false); };
  const [mediscussMode, setMediscussMode] = useState("auto");
  const [mediscussSpecialty, setMediscussSpecialty] = useState("auto");
  const [legalisMode, setLegalisMode] = useState("auto");
  const [legalisScenario, setLegalisScenario] = useState("auto");
  const [legalisTopic, setLegalisTopic] = useState("auto");
  const [operadorAction, setOperadorAction] = useState(initialOperadorAction ?? DEFAULT_OPERADOR_ACTION);
  useEffect(() => {
    if (initialOperadorAction) setOperadorAction(initialOperadorAction);
  }, [initialOperadorAction]);
  // No Modo Operador, as linhas de indicação viram botões e ficam fora do texto copiado.
  // Clínicus: setas, travessões e símbolos viram texto simples (o texto vai para sistemas hospitalares).
  const visibleContent = (content: string) =>
    agentType === "operador"
      ? splitOperadorReferrals(content).body
      : agentType === "clinicus"
        ? cleanSpecialChars(splitDataAlert(content).document)
        : splitDataAlert(content).document;

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [inputExpanded, setInputExpanded] = useState(false);
  // Prompts longos enviados aparecem recolhidos; ids aqui ficam abertos
  const [expandedPrompts, setExpandedPrompts] = useState<Set<string>>(() => new Set());
  const [focusMode, setFocusMode] = useState(false);
  const [workflowMode, setWorkflowMode] = useState(false);
  const [readingMessage, setReadingMessage] = useState<Message | null>(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionsContent, setSuggestionsContent] = useState("");
  const [compressOpen, setCompressOpen] = useState(false);
  // Modo Workflow e leitura estruturada disponíveis para todos os assistentes (desktop)
  const workflowAvailable = !isMobile && !pane.split;
  // Sugestões para o caso: só no Clínicus e apenas quando já existe caso analisável
  const caseSuggestionsAvailable =
    agentType === "clinicus" &&
    (currentConversation?.messages ?? []).some(
      (m) => m.id !== "streaming-temp" && !!m.content?.trim(),
    );

  // Comprimir: age sempre sobre a ÚLTIMA resposta do assistente (só no Clínicus)
  const lastAssistantAnswer = [...(currentConversation?.messages ?? [])]
    .reverse()
    .find((m) => m.role === "assistant" && m.id !== "streaming-temp" && !!m.content?.trim());
  const compressAvailable = agentType === "clinicus" && !!lastAssistantAnswer;



  // Conteúdo enviado de outra tela (ex.: Modo Escuta). O assistente pode já estar aberto com outro paciente:
  // o texto chega em conversa nova, e um rascunho já digitado não é apagado.
  useEffect(() => {
    if (!pane.current) return;
    const prefill = sessionStorage.getItem("agent-prefill");
    if (!prefill) return;
    sessionStorage.removeItem("agent-prefill");
    reopenRef.current = null;
    if (!isLoading) setCurrentConversation(null);
    setMessage((prev) => joinDraft(prev, prefill));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pane.current]);

  // Texto levado do assistente ao lado: entra no campo, para o médico conferir e enviar.
  useEffect(() => {
    const onInsert = (e: Event) => {
      const { to, text } = (e as CustomEvent<InsertDetail>).detail;
      if (to !== agentType) return;
      setMessage((prev) => joinDraft(prev, text));
      requestAnimationFrame(() => {
        const ta = textareaRef.current;
        if (!ta) return;
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
        ta.scrollTop = ta.scrollHeight;
      });
    };
    window.addEventListener(INSERT_EVENT, onInsert);
    return () => window.removeEventListener(INSERT_EVENT, onInsert);
  }, [agentType]);
  const sendToPeer = (text: string) => {
    if (!pane.peer) return;
    window.dispatchEvent(new CustomEvent<InsertDetail>(INSERT_EVENT, { detail: { to: pane.peer.slug, text } }));
  };

  // Ao sair de vista ou dividir a tela, fecha o que fica por cima; a conversa segue como está.
  useEffect(() => {
    if (pane.active) return;
    setHistoryOpen(false);
    setReadingMessage(null);
    setSuggestionsOpen(false);
    setCompressOpen(false);
  }, [pane.active]);
  useEffect(() => {
    if (pane.split) { setFocusMode(false); setWorkflowMode(false); }
  }, [pane.split]);

  // ESC to exit focus mode

  useEffect(() => {
    if (!focusMode) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFocusMode(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusMode]);

  // Modo Workflow: só em telas grandes; sai com ESC
  useEffect(() => {
    if (!workflowAvailable && workflowMode) setWorkflowMode(false);
  }, [workflowAvailable, workflowMode]);

  useEffect(() => {
    if (!workflowMode) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setWorkflowMode(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [workflowMode]);



  // Auto-resize textarea based on content
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    const max = inputExpanded ? 400 : 200;
    ta.style.height = Math.min(ta.scrollHeight, max) + "px";
  }, [message, inputExpanded]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom();
  }, [currentConversation?.messages]);

  useEffect(() => {
    fetchCases();
    loadConversations();
    loadLastConversation();
  }, [agentType]);

  // Save current conversation to localStorage when it changes
  useEffect(() => {
    if (currentConversation && currentConversation.messages.length > 0) {
      const convToSave = {
        ...currentConversation,
        messages: currentConversation.messages.slice(-20) // Save only last 20 messages
      };
      localStorage.setItem(`${agentType}_last_conversation`, JSON.stringify(convToSave));
      setLastConversation(convToSave);
    }
  }, [currentConversation, agentType]);

  // Load last conversation from localStorage on mount
  const loadLastConversation = () => {
    const saved = localStorage.getItem(`${agentType}_last_conversation`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.messages && parsed.messages.length > 0) {
          setLastConversation(parsed);
        }
      } catch (e) {
        console.error("Error loading last conversation:", e);
      }
    }
  };

  const loadConversations = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("conversations")
      .select("*")
      .eq("user_id", user.id)
      .eq("agent_type", agentType)
      .order("updated_at", { ascending: false });

    if (!error && data) {
      setConversations(data.map(conv => ({
        ...conv,
        messages: []
      })));
    }
  };

  const fetchCases = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("cases")
      .select(`
        id,
        title,
        patients (name)
      `)
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("updated_at", { ascending: false })
      .limit(20);

    if (!error && data) {
      setCases(
        data.map((c: any) => ({
          id: c.id,
          title: c.title,
          patient_name: c.patients?.name || "Sem paciente",
        }))
      );
    }
  };

  const loadConversationMessages = async (conversationId: string) => {
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    if (!error && data) {
      return data.map(msg => ({
        ...msg,
        role: msg.role as "user" | "assistant"
      })) as Message[];
    }
    return [];
  };

  const createNewConversation = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Save current conversation as last conversation before creating new one
    if (currentConversation && currentConversation.messages.length > 0) {
      const convToSave = {
        ...currentConversation,
        messages: currentConversation.messages.slice(-20)
      };
      localStorage.setItem(`${agentType}_last_conversation`, JSON.stringify(convToSave));
      setLastConversation(convToSave);
    }

    const { data, error } = await supabase
      .from("conversations")
      .insert({
        user_id: user.id,
        agent_type: agentType,
        name: `Conversa ${conversations.length + 1}`,
        case_id: selectedCaseId || null
      })
      .select()
      .single();

    if (!error && data) {
      const newConv: Conversation = {
        ...data,
        messages: []
      };
      setConversations([newConv, ...conversations]);
      setCurrentConversation(newConv);
      restoreTeachingMode([]);
    }
  };

  const restoreLastConversation = () => {
    if (lastConversation) {
      setCurrentConversation(lastConversation);
      restoreTeachingMode(lastConversation.messages);
      setLastConversation(null);
    }
  };

  /**
   * Otimizar para caber (Clínicus, 22/12/2026): o médico escolhe o que abreviar, nenhuma opção
   * retira fato. Só títulos: feito no aparelho, sem IA. Com outras opções, a IA reescreve e
   * OptimizeLossWarning confere se todo número do original continua no texto.
   */
  const runOptimize = async (ids: OptimizeOptionId[]) => {
    if (isLoading || !lastAssistantAnswer || ids.length === 0 || !currentConversation) return;
    setCompressOpen(false);
    const original = visibleContent(lastAssistantAnswer.content);
    if (isLocalOnly(ids)) {
      const abbreviated = abbreviateTitles(original);
      if (abbreviated === original) {
        toast({ title: "Os títulos já estão abreviados." });
        return;
      }
      const { data, error } = await supabase
        .from("messages")
        .insert({ conversation_id: currentConversation.id, role: "assistant", content: abbreviated })
        .select()
        .single();
      if (error || !data) {
        toast({ title: "Não consegui salvar a versão abreviada.", description: "Tente de novo.", variant: "destructive" });
        return;
      }
      const msg: Message = { ...data, role: "assistant" };
      setCurrentConversation((prev) => (prev ? { ...prev, messages: [...prev.messages, msg] } : prev));
      return;
    }
    void sendMessage(buildOptimizePrompt(ids, original.length));
  };



  /**
   * Sugestões para o caso (Clínicus): análise crítica em painel lateral.
   * Não grava mensagem na conversa nem altera o documento gerado.
   */
  const runCaseSuggestions = async () => {
    if (suggestionsLoading || isLoading) return;
    const history = (currentConversation?.messages ?? []).filter(
      (m) => m.id !== "streaming-temp" && !!m.content?.trim(),
    );
    if (history.length === 0) return;

    setSuggestionsOpen(true);
    setSuggestionsLoading(true);
    setSuggestionsContent("");

    try {
      const session = await getActiveSession();
      if (!session) {
        toast({ title: "Sessão expirada", description: "Faça login novamente para continuar.", variant: "destructive" });
        navigate("/auth");
        return;
      }
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/agent-chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`,
          "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({
          messages: [
            ...history.map((m) => ({ role: m.role, content: m.content })),
            {
              role: "user",
              content:
                "Gere as SUGESTÕES PARA O CASO com base exclusivamente nas informações já enviadas nesta conversa.",
            },
          ],
          agentType,
          caseId: selectedCaseId,
          caseSuggestMode: true,
        }),
      });

      if (!response.ok || !response.body) throw new Error("Falha ao gerar sugestões");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";
      let acc = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") break;
          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (content) {
              acc += content;
              setSuggestionsContent(acc);
            }
          } catch {
            textBuffer = line + "\n" + textBuffer;
            break;
          }
        }
      }
    } catch {
      toast({
        title: "Não foi possível gerar as sugestões",
        description: "Tente novamente em instantes.",
        variant: "destructive",
      });
    } finally {
      setSuggestionsLoading(false);
    }
  };


  /**
   * Interpretador (Examinus): envia a(s) imagem(ns) ORIGINAL(is) ao motor multimodal da
   * modalidade selecionada — `radiograph-interpret` (radiografia) ou `ecg-interpret` (ECG).
   * Fluxo idêntico nas duas: upload no bucket privado → registro em `evidences`
   * → chamada com IDs (nunca base64) → streaming da leitura. Nunca passa por OCR.
   */
  const sendRadiologyMessage = async () => {
    if (isLoading) return;
    const isEcg = interpreterModality === "ecg";
    const cfg = isEcg
      ? {
          fn: ECG_FUNCTION_NAME,
          origin: ECG_ORIGIN,
          tags: ["ecg", "eletrocardiograma", "interpretador"],
          header: "X-Ecg-Output-Mode",
          normalize: normalizeEcgPrompt,
          storagePath: (userId: string, mime: string, i: number, stamp: number) => ecgStoragePath(userId, mime as EcgMime, i, stamp),
          evidenceMetadata: (mime: string) => ecgEvidenceMetadata(mime as EcgMime),
          userMetadata: ecgUserMessageMetadata,
          assistantMetadata: (ids: string[], mode: string) => ecgAssistantMessageMetadata(ids, mode as EcgOutputMode),
          selectIds: selectEcgEvidenceIdsForRequest,
          buildBody: buildEcgRequestBody,
        }
      : {
          fn: "radiograph-interpret",
          origin: RADIOLOGY_ORIGIN,
          tags: ["radiografia", "torax", "interpretador"],
          header: "X-Radiology-Output-Mode",
          normalize: normalizeRadiologyPrompt,
          storagePath: (userId: string, mime: string, i: number, stamp: number) => radiologyStoragePath(userId, mime as RadiologyMime, i, stamp),
          evidenceMetadata: (mime: string) => radiologyEvidenceMetadata(mime as RadiologyMime),
          userMetadata: radiologyUserMessageMetadata,
          assistantMetadata: (ids: string[], mode: string) => radiologyAssistantMessageMetadata(ids, mode as RadiologyOutputMode),
          selectIds: selectEvidenceIdsForRequest,
          buildBody: buildRadiologyRequestBody,
        };
    const pendingFiles = radiologyAttachments;
    const historicalIds = radiologyHistoricalIds;

    if (!canSendRadiologyMessage({ text: message, pendingCount: pendingFiles.length, historicalCount: historicalIds.length })) {
      const msg = copy.emptyError;
      setValidationAnnouncement("");
      setTimeout(() => setValidationAnnouncement(msg), 50);
      toast({ title: "Nenhum exame anexado", description: msg, variant: "destructive" });
      return;
    }
    setValidationAnnouncement("");

    const typedText = message;
    const messageContent = cfg.normalize(typedText);
    const baseConversation = currentConversation;

    // OPTIMISTIC UI
    const optimisticUserId = `optimistic-user-${Date.now()}`;
    const optimisticUserMessage: Message = {
      id: optimisticUserId,
      role: "user",
      content: messageContent,
      created_at: new Date().toISOString(),
      pending: true,
      attachments: pendingFiles.map((a) => ({ previewUrl: a.previewUrl, name: a.name })),
      metadata: pendingFiles.length > 0 ? cfg.userMetadata([], pendingFiles.length) : undefined,
    };
    const thinkingMessage: Message = {
      id: "streaming-temp",
      role: "assistant",
      content: pendingFiles.length > 0 ? copy.analyzing : "Pensando...",
      created_at: new Date().toISOString(),
    };
    const optimisticConversation: Conversation = baseConversation
      ? { ...baseConversation, messages: [...baseConversation.messages, optimisticUserMessage, thinkingMessage] }
      : {
          id: `optimistic-conv-${Date.now()}`,
          name: `Conversa ${conversations.length + 1}`,
          last_message: messageContent,
          updated_at: new Date().toISOString(),
          agent_type: agentType,
          case_id: selectedCaseId || null,
          messages: [optimisticUserMessage, thinkingMessage],
        };

    flushSync(() => {
      setMessage("");
      setRadiologyAttachments([]);
      setIsLoading(true);
      setResponseAnnouncement("");
      setCurrentConversation(optimisticConversation);
    });

    const session = await getActiveSession();
    const user = session?.user;
    if (!user || !session) {
      setCurrentConversation(baseConversation);
      setRadiologyAttachments(pendingFiles);
      setMessage((prev) => prev || typedText);
      setIsLoading(false);
      toast({ title: "Sessão expirada", description: "Faça login novamente para continuar a conversa.", variant: "destructive" });
      navigate("/auth");
      return;
    }

    let conversation = baseConversation;
    const uploadedPaths: string[] = [];
    let uploadsComplete = false;

    try {
      if (!conversation) {
        const { data, error } = await supabase
          .from("conversations")
          .insert({
            user_id: user.id,
            agent_type: agentType,
            name: `Conversa ${conversations.length + 1}`,
            case_id: selectedCaseId || null,
          })
          .select()
          .single();
        if (error) throw new Error("Não foi possível criar a conversa.");
        conversation = { ...data, messages: [] };
        setConversations((prev) => [conversation!, ...prev]);
        setCurrentConversation((prev) => ({
          ...conversation!,
          messages: prev?.messages ?? [optimisticUserMessage, thinkingMessage],
        }));
      }

      // 1) Upload das imagens originais para o bucket privado + registro em `evidences`
      const newIds: string[] = [];
      const batchStamp = Date.now();
      for (let i = 0; i < pendingFiles.length; i++) {
        const att = pendingFiles[i];
        const filePath = cfg.storagePath(user.id, att.mime, i, batchStamp);
        const { error: uploadError } = await supabase.storage
          .from("evidences")
          .upload(filePath, att.file, { contentType: att.mime, upsert: false });
        if (uploadError) {
          console.error("[interpretador] upload error:", uploadError.message);
          throw new Error(`Não foi possível enviar "${att.name}". Verifique sua conexão e tente novamente.`);
        }
        uploadedPaths.push(filePath);

        const { data: evidenceRow, error: evidenceError } = await supabase
          .from("evidences")
          .insert({
            user_id: user.id,
            case_id: selectedCaseId || null,
            type: "image",
            source_type: "upload",
            title: att.name,
            file_path: filePath,
            file_size: att.size,
            metadata: cfg.evidenceMetadata(att.mime),
            tags: cfg.tags,
            origin: cfg.origin,
            is_active: true,
          })
          .select("id")
          .single();
        if (evidenceError || !evidenceRow) {
          console.error("[interpretador] evidence insert error:", evidenceError?.message);
          throw new Error(`Não foi possível registrar "${att.name}". Tente novamente.`);
        }
        newIds.push(evidenceRow.id);
      }
      uploadsComplete = true;

      const evidenceIds = cfg.selectIds(newIds, historicalIds);
      const userMetadata = cfg.userMetadata(evidenceIds, newIds.length);

      // 2) Persiste a mensagem do usuário (com IDs, sem base64) — em segundo plano.
      // Importante: o builder do PostgREST é "thenable" e dispara a query a cada await/then.
      // Envolvemos em uma Promise única para evitar INSERT duplicado.
      const userInsertPromise = Promise.resolve(
        supabase
          .from("messages")
          .insert({
            conversation_id: conversation.id,
            role: "user",
            content: messageContent,
            metadata: userMetadata,
          })
          .select()
          .single(),
      );

      userInsertPromise.then(({ data: userMsgData, error: userError }) => {
        setCurrentConversation((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            messages: prev.messages.map((m) => {
              if (m.id !== optimisticUserId) return m;
              if (userError || !userMsgData) return { ...m, pending: false, metadata: userMetadata };
              return {
                ...userMsgData,
                role: userMsgData.role as "user" | "assistant",
                pending: false,
                attachments: m.attachments,
              };
            }),
          };
        });
      });

      const userMessage: Message = { ...optimisticUserMessage, metadata: userMetadata };

      // 3) Chamada ao motor multimodal (streaming)
      const body = cfg.buildBody({
        messages: [...conversation.messages, userMessage],
        evidenceIds,
        caseId: selectedCaseId,
        outputMode: "auto",
      });

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${cfg.fn}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok || !response.body) {
        let detail = "Falha ao conectar com o Interpretador.";
        try {
          const err = await response.json();
          if (typeof err?.error === "string" && err.error) detail = err.error;
        } catch { /* corpo não-JSON */ }
        throw new Error(detail);
      }

      const outputMode = response.headers.get(cfg.header) ?? "auto";

      const assistantContent = await readAssistantSSE(response.body, (accumulated) => {
        setCurrentConversation((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            messages: prev.messages.map((m) => (m.id === "streaming-temp" ? { ...m, content: accumulated } : m)),
          };
        });
      });

      if (!assistantContent.trim()) {
        throw new Error("O Interpretador não retornou uma leitura. Tente novamente.");
      }

      // 4) Persiste a resposta
      const { data: assistantMsgData, error: assistantError } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversation.id,
          role: "assistant",
          content: assistantContent,
          metadata: cfg.assistantMetadata(evidenceIds, outputMode),
        })
        .select()
        .single();
      if (assistantError) throw assistantError;

      const assistantMessage: Message = { ...assistantMsgData, role: assistantMsgData.role as "user" | "assistant" };
      const persistedUser = await userInsertPromise;
      const finalUserMessage: Message = persistedUser.data
        ? { ...persistedUser.data, role: "user", attachments: optimisticUserMessage.attachments }
        : { ...userMessage, pending: false };
      const finalMessages = [...conversation.messages, finalUserMessage, assistantMessage];

      const lastPreview = pendingFiles.length > 0
        ? `${copy.lastPreviewPrefix} (${pendingFiles.length}) · ${messageContent}`
        : messageContent;
      await supabase
        .from("conversations")
        .update({ last_message: lastPreview, updated_at: new Date().toISOString() })
        .eq("id", conversation.id);

      setCurrentConversation({ ...conversation, messages: finalMessages, last_message: lastPreview });
      setConversations((prev) =>
        prev.map((c) => (c.id === conversation!.id ? { ...c, last_message: lastPreview, updated_at: new Date().toISOString() } : c)),
      );
      setResponseAnnouncement("Resposta pronta");
    } catch (error: unknown) {
      console.error("[interpretador] error:", error);
      const errorMessage = error instanceof Error ? error.message : typeof (error as { message?: unknown })?.message === "string" ? String((error as { message: string }).message) : "";

      // Remove a resposta em andamento e a mensagem otimista quando nada foi persistido
      setCurrentConversation((prev) => {
        if (!prev) return prev;
        const kept = prev.messages.filter((m) => m.id !== "streaming-temp" && (uploadsComplete || m.id !== optimisticUserId));
        return { ...prev, messages: kept };
      });

      if (!uploadsComplete) {
        // Devolve as imagens à fila para o médico tentar de novo sem reanexar
        setRadiologyAttachments(pendingFiles);
        setMessage((prev) => prev || typedText);
        if (uploadedPaths.length > 0) {
          void supabase.storage.from("evidences").remove(uploadedPaths);
        }
      }

      toast({
        title: "Não foi possível interpretar",
        description: errorMessage || copy.failure,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };


  const sendMessage = async (preset?: unknown) => {
    if (isLoading) return;
    // `preset` só é considerado quando chamado programaticamente (não em onClick).
    const presetContent = typeof preset === "string" ? preset : undefined;
    if (!presetContent && radiologyActive) {
      await sendRadiologyMessage();
      return;
    }
    if (!presetContent && !message.trim() && chatImages.length === 0) {
      const msg = "Mensagem vazia. Digite algum texto antes de enviar.";
      setValidationAnnouncement("");
      // re-set on next tick so screen readers re-announce repeated attempts
      setTimeout(() => setValidationAnnouncement(msg), 50);
      toast({
        title: "Mensagem vazia",
        description: "Digite algo antes de enviar.",
        variant: "destructive",
      });
      return;
    }
    setValidationAnnouncement("");

    // Texto do campo: volta para o campo se o envio falhar. Envios prontos (ex.: Comprimir)
    // não usam nem limpam o campo, então não há o que devolver.
    const typedText = presetContent ? "" : message;
    // Fotos pendentes saem junto com esta mensagem; no histórico fica só o marcador.
    const sentImages = presetContent ? [] : chatImages;
    const messageContent = presetContent ?? messageWithImages(message, sentImages.length);
    if (sentImages.length) setChatImages([]);
    const restoreImages = () => { if (sentImages.length) setChatImages((prev) => (prev.length ? prev : sentImages)); };
    const baseConversation = currentConversation;
    const modeMetadata = agentType === "clinicus"
      ? clinicusModeMetadata({ directAHEMode, reportMode, professorMode }, professorStyle) : undefined;

    // OPTIMISTIC UI: clear input + show user bubble + thinking instantly
    // (BEFORE any await — so the first paint happens in the same frame as the click)
    const optimisticUserId = `optimistic-user-${Date.now()}`;
    const optimisticUserMessage: Message = {
      id: optimisticUserId,
      role: "user",
      content: messageContent,
      created_at: new Date().toISOString(),
      pending: true,
      metadata: modeMetadata,
    };
    const thinkingMessage: Message = {
      id: "streaming-temp",
      role: "assistant",
      content: "Pensando...",
      created_at: new Date().toISOString(),
      metadata: modeMetadata,
    };

    // Temporary local conversation shell so the bubble renders even before
    // the real conversation row is created in the backend.
    const optimisticConversation: Conversation = baseConversation
      ? {
          ...baseConversation,
          messages: [...baseConversation.messages, optimisticUserMessage, thinkingMessage],
        }
      : {
          id: `optimistic-conv-${Date.now()}`,
          name: `Conversa ${conversations.length + 1}`,
          last_message: messageContent,
          updated_at: new Date().toISOString(),
          agent_type: agentType,
          case_id: selectedCaseId || null,
          messages: [optimisticUserMessage, thinkingMessage],
        };

    flushSync(() => {
      if (!presetContent) setMessage("");
      setIsLoading(true);
      setResponseAnnouncement("");
      setCurrentConversation(optimisticConversation);
    });

    // Now do the async work (session check, persistence, AI call) — UI is already painted.
    const session = await getActiveSession();
    const user = session?.user;
    if (!user || !session) {
      // rollback optimistic UI
      setCurrentConversation(baseConversation);
      setMessage((prev) => prev || typedText); restoreImages();
      setIsLoading(false);
      toast({
        title: "Sessão expirada",
        description: "Faça login novamente para continuar a conversa.",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }

    let conversation = baseConversation;
    // Mensagem do médico gravada no banco (null = não gravou); lida no catch.
    let savedUserMessage: Promise<Message | null> | null = null;

    try {
      // Create conversation if it doesn't exist (background)
      if (!conversation) {
        const { data, error } = await supabase
          .from("conversations")
          .insert({
            user_id: user.id,
            agent_type: agentType,
            name: `Conversa ${conversations.length + 1}`,
            case_id: selectedCaseId || null,
          })
          .select()
          .single();

        if (error) throw new Error("Não foi possível criar a conversa.");

        conversation = { ...data, messages: [] };
        setConversations((prev) => [conversation!, ...prev]);
        setCurrentConversation((prev) => ({
          ...conversation!,
          messages: prev?.messages ?? [optimisticUserMessage, thinkingMessage],
        }));
      }

      // Persist user message in background; do NOT block UI
      // O builder do PostgREST é "thenable" e dispara a query a cada await/then:
      // Promise.resolve garante um único INSERT mesmo lendo o resultado de novo no catch.
      const userInsertPromise = Promise.resolve(
        supabase
          .from("messages")
          .insert({
            conversation_id: conversation.id,
            role: "user",
            content: messageContent,
            ...(modeMetadata && { metadata: modeMetadata }),
          })
          .select()
          .single(),
      );
      savedUserMessage = userInsertPromise.then(
        ({ data, error }) => (error || !data ? null : { ...data, role: data.role as "user" | "assistant" }),
        () => null,
      );

      // Reconcile optimistic ID once persisted (non-blocking) and clear pending state
      userInsertPromise.then(({ data: userMsgData, error: userError }) => {
        setCurrentConversation((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            messages: prev.messages.map((m) => {
              if (m.id !== optimisticUserId) return m;
              if (userError || !userMsgData) {
                return { ...m, pending: false };
              }
              return { ...userMsgData, role: userMsgData.role as "user" | "assistant", pending: false };
            }),
          };
        });
      });

      const userMessage: Message = optimisticUserMessage;


      // Call AI agent with streaming
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/agent-chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`,
          "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({
          messages: [...conversation.messages, userMessage].map(m => ({
            role: m.role,
            content: m.content,
          })),
          agentType,
          caseId: selectedCaseId,
          ...(sentImages.length > 0 && { images: sentImages.map((i) => i.dataUrl) }),
          ...(agentType === "examinus" && { usePipeSeparator, includeTime, onlyAltered, clinicalImpression, compactMode, examSuggestMode }),
          ...(agentType === "clinicus" && { directAHEMode, aheTemplate, reportMode, reportType, reportPurpose, reportSpecialty }),
          ...(agentType === "clinicus" && { professorMode, professorStyle }),
          ...(agentType === "prescriptus" && { bulaInteligenteMode, receitaMode, casoTerapeuticoMode }),
          ...(agentType === "gasometrus" && { directLIMode }),
          ...(agentType === "codexus" && { quickCIDMode, afastamentoMode }),
          ...(agentType === "mediscuss" && { mediscussMode, mediscussSpecialty }),
          ...(agentType === "legalis" && { legalisMode, legalisScenario, legalisTopic }),
          ...(agentType === "operador" && { operadorAction })

        }),
      });

      if (!response.ok || !response.body) {
        throw new Error("Falha ao conectar com o assistente");
      }

      // Process streaming response
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";
      let assistantContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        textBuffer += decoder.decode(value, { stream: true });

        // Process line-by-line
        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);

          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") break;

          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (content) {
              assistantContent += content;
              if (agentType === "clinicus") {
                assistantContent = assistantContent.replace(/\*\*/g, "");
              }
              // Update UI with new content
              setCurrentConversation(prev => {
                if (!prev) return prev;
                const updatedMessages = prev.messages.map(m => 
                  m.id === "streaming-temp" ? { ...m, content: assistantContent } : m
                );
                return { ...prev, messages: updatedMessages };
              });
            }
          } catch {
            // Incomplete JSON, put back and wait for more data
            textBuffer = line + "\n" + textBuffer;
            break;
          }
        }
      }

      // Save final assistant message to database
      const { data: assistantMsgData, error: assistantError } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversation.id,
          role: "assistant",
          content: assistantContent,
          ...(modeMetadata && { metadata: modeMetadata }),
        })
        .select()
        .single();

      if (assistantError) throw assistantError;

      const assistantMessage: Message = {
        ...assistantMsgData,
        role: assistantMsgData.role as "user" | "assistant"
      };

      // Replace streaming message with final saved message
      const finalMessages = [...conversation.messages, userMessage, assistantMessage];
      
      // Update conversation
      await supabase
        .from("conversations")
        .update({
          last_message: messageContent,
          updated_at: new Date().toISOString()
        })
        .eq("id", conversation.id);

      setCurrentConversation({ ...conversation, messages: finalMessages, last_message: messageContent });
      setConversations(conversations.map(c =>
        c.id === conversation.id
          ? { ...c, last_message: messageContent, updated_at: new Date().toISOString() }
          : c
      ));
      setResponseAnnouncement("Resposta pronta");

    } catch (error: any) {
      console.error("Error sending message:", error);

      if (conversation) {
        // Se a mensagem do médico foi gravada, ela continua visível (e copiável) na conversa;
        // senão, o texto volta para o campo. Assim não perde o texto nem duplica ao reenviar.
        let savedUser: Message | null = null;
        try {
          savedUser = savedUserMessage ? await savedUserMessage : null;
        } catch {
          savedUser = null;
        }
        const messagesWithoutStreaming = conversation.messages.filter(m => m.id !== "streaming-temp");
        setCurrentConversation({
          ...conversation,
          messages: savedUser ? [...messagesWithoutStreaming, savedUser] : messagesWithoutStreaming,
        });
        if (!savedUser) { setMessage((prev) => prev || typedText); restoreImages(); }
      } else {
        // A conversa nem chegou a ser criada: volta ao estado anterior e devolve o texto
        setCurrentConversation(baseConversation);
        setMessage((prev) => prev || typedText); restoreImages();
      }

      toast({
        title: "Erro ao enviar mensagem",
        description: error.message || "Não foi possível processar sua mensagem.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      // No celular, focar o campo abriria o teclado por cima da resposta
      if (!isMobile) requestAnimationFrame(() => textareaRef.current?.focus());
    }
  };

  const deleteConversation = async (conversationId: string) => {
    if (isLoading && currentConversation?.id === conversationId) throw new Error("A resposta ainda está chegando. Espere terminar para excluir.");
    const { error } = await supabase.from("conversations").delete().eq("id", conversationId);
    // Com a sessão vencida o banco não apaga nada e também não acusa erro: conferir se a linha saiu mesmo.
    const left = error ? null : await supabase.from("conversations").select("id").eq("id", conversationId);
    const { data: { session } } = await supabase.auth.getSession();
    if (error || !session || left?.error || left?.data?.length) throw new Error("Não consegui excluir agora. Confira a conexão e tente de novo.");
    setConversations((list) => list.filter((c) => c.id !== conversationId));
    if (currentConversation?.id === conversationId) {
      setCurrentConversation(null);
      restoreTeachingMode([]);
    }
    toast({ description: "Conversa excluída." });
  };

  const renameConversation = async (conversationId: string, newName: string) => {
    const { error } = await supabase
      .from("conversations")
      .update({ name: newName })
      .eq("id", conversationId);

    if (!error) {
      setConversations(conversations.map(c => 
        c.id === conversationId ? { ...c, name: newName } : c
      ));
      if (currentConversation?.id === conversationId) {
        setCurrentConversation({ ...currentConversation, name: newName });
      }
      setEditingConversationId(null);
    }
  };

  const loadConversation = async (conversation: Conversation) => {
    const messages = await loadConversationMessages(conversation.id);
    setCurrentConversation({ ...conversation, messages });
    restoreTeachingMode(messages);
    setHistoryOpen(false); // Close the history sidebar after loading
  };

  // "Continue de onde parou", na tela inicial: abre a conversa escolhida uma única vez.
  const { state: routeState, key: routeKey } = useLocation();
  const requestedConversation = pane.current ? (routeState as { openConversation?: string } | null)?.openConversation : undefined;
  const openedRequest = useRef<string | null>(null);
  useEffect(() => {
    if (!requestedConversation || openedRequest.current === routeKey) return;
    const target = conversations.find((c) => c.id === requestedConversation);
    if (!target) return;
    openedRequest.current = routeKey;
    reopenRef.current = null;
    void loadConversation(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedConversation, routeKey, conversations]);

  // Recarregar a página reabre a conversa em que o médico estava. Guarda só o código dela, e só nesta aba.
  useEffect(() => {
    const id = reopenRef.current;
    if (!id || !conversations.length) return;
    reopenRef.current = null;
    const target = conversations.find((c) => c.id === id);
    if (target && !currentConversation) void loadConversation(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations]);
  useEffect(() => {
    if (reopenRef.current) return;
    try {
      if (currentConversation?.id) sessionStorage.setItem(`ms_open_chat:${agentType}`, currentConversation.id);
      else sessionStorage.removeItem(`ms_open_chat:${agentType}`);
    } catch { /* ignore */ }
  }, [currentConversation?.id, agentType]);

  // Handle voice transcription
  const handleVoiceTranscription = (transcription: string, options?: VoiceDeliveryOptions) => {
    setMessage((prev) => applySpoken(prev, transcription, options?.replace));
  };

  /** Cópia sem marcar mensagem (caixa alta, "Copiar tudo"): só confirma se a cópia deu certo. */
  const copyTextWithToast = async (text: string, success: { title?: string; description: string }) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(success);
    } catch {
      toast({
        title: "Erro ao copiar",
        description: "Não foi possível copiar o texto.",
        variant: "destructive",
      });
    }
  };

  const copyToClipboard = async (text: string, messageId: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessageId(messageId);
      toast({
        title: "Copiado 👏",
        description: "Cole direto no prontuário.",
      });
      setTimeout(() => setCopiedMessageId(null), 2000);
    } catch (error) {
      toast({
        title: "Erro ao copiar",
        description: "Não foi possível copiar o texto.",
        variant: "destructive",
      });
    }
  };

  const exportConversation = () => {
    if (!currentConversation || currentConversation.messages.length === 0) {
      toast({
        title: "Nenhuma conversa",
        description: "Não há mensagens para exportar.",
        variant: "destructive",
      });
      return;
    }

    const messagesToExport = currentConversation.messages.map(m => ({
      ...m,
      timestamp: new Date(m.created_at)
    }));
    exportAgentConversationToPDF(agentName, messagesToExport);
    
    toast({
      title: "PDF gerado!",
      description: "A conversa foi exportada com sucesso.",
    });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      await processFiles(files);
    }
  };

  /** Ctrl+V de imagem: anexa direto no chat, como se tivesse sido arrastada. */
  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData?.items || []);
    const files = items
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter((f): f is File => !!f)
      .map((f) =>
        f.name && f.name !== "image.png"
          ? f
          : new File([f], `colado-${Date.now()}.${(f.type.split("/")[1] || "png").replace("jpeg", "jpg")}`, {
              type: f.type,
            })
      );

    if (files.length === 0) return;
    e.preventDefault();
    await processFiles(files);
  };


  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const files = Array.from(input.files || []);
    // Permite reselecionar o mesmo arquivo (ex.: após remover uma radiografia da fila)
    input.value = "";
    if (files.length > 0) {
      await processFiles(files);
    }
  };

  /**
   * PDF anexado a um Interpretador: as páginas são renderizadas como imagem ORIGINAL no
   * navegador e seguem para o modelo multimodal. Nunca passa por OCR.
   */
  const expandInterpreterFiles = async (files: File[], slots: number): Promise<File[]> => {
    const out: File[] = [];
    for (const file of files) {
      const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
      if (!isPdf) {
        out.push(file);
        continue;
      }
      try {
        const remaining = Math.max(1, slots - out.length);
        const pages = await pdfToImageFiles(file, { maxPages: remaining });
        if (pages.length === 0) throw new Error("PDF sem páginas legíveis");
        out.push(...pages);
      } catch (e) {
        console.error("[interpretador] pdf render error:", e);
        toast({
          title: "PDF não pôde ser convertido",
          description: `Não consegui renderizar "${file.name}". Envie o exame como JPEG, PNG ou WebP.`,
          variant: "destructive",
        });
      }
    }
    return out;
  };

  /**
   * Interpretador (Examinus): enfileira o exame ORIGINAL (radiografia ou ECG) para envio.
   * JPEG/PNG/WebP ou PDF (renderizado em imagem), até 50 MB por imagem, máximo 4. Não há OCR aqui.
   * A detecção automática de modalidade é auxiliar: só age com pista textual explícita e
   * nunca sobrepõe uma escolha manual do médico.
   */
  const addRadiologyAttachments = async (files: File[]) => {
    if (files.length === 0) return;

    const detection = detectInterpreterModality(files.map((f) => ({ name: f.name })), message);
    const applied = applyModalityDetection({ current: interpreterModality, locked: modalityLocked, detection });
    const modality = applied.modality;
    if (applied.changed) {
      setInterpreterModality(modality);
      toast({
        description: `Modalidade ajustada para ${INTERPRETER_MODALITY_LABEL[modality]} pelo nome do arquivo. Você pode corrigir no seletor antes de enviar.`,
      });
    }

    const expanded = await expandInterpreterFiles(files, Math.max(0, MAX_RADIOLOGY_IMAGES - radiologyAttachments.length));
    if (expanded.length === 0) return;

    const { accepted, rejected } =
      modality === "ecg"
        ? appendEcgFiles(radiologyAttachments.length, expanded)
        : appendRadiologyFiles(radiologyAttachments.length, expanded);
    const labels = interpreterCopy(modality);
    if (accepted.length > 0) {
      const stamp = Date.now();
      const next: RadiologyAttachment[] = accepted.map(({ file, mime }, i) => {
        const previewUrl = URL.createObjectURL(file);
        objectUrlsRef.current.push(previewUrl);
        return {
          id: `ix-${stamp}-${i}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          mime: mime as RadiologyMime,
          previewUrl,
          name: file.name,
          size: file.size,
        };
      });
      setRadiologyAttachments((prev) => [...prev, ...next]);
      toast({
        description: `${accepted.length} ${accepted.length === 1 ? labels.attachedOne : labels.attachedMany}. Confirme a modalidade (${labels.label}) e clique em enviar.`,
      });
    }
    if (rejected.length > 0) {
      toast({
        title: rejected.length === expanded.length ? "Arquivo não aceito" : "Alguns arquivos não foram aceitos",
        description: rejected.map((r) => r.reason).join(" "),
        variant: "destructive",
      });
    }
  };

  const removeRadiologyAttachment = (id: string) => {
    setRadiologyAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== target.previewUrl);
      }
      return prev.filter((a) => a.id !== id);
    });
  };


  const ocrImage = async (
    base64: string,
    mimeType: string,
    fileName: string
  ): Promise<string> => {
    const { data, error } = await supabase.functions.invoke('extract-file-text', {
      body: { file: base64, fileName, mimeType },
    });
    if (error) {
      let serverMessage = '';
      try {
        const ctx = (error as any)?.context;
        if (ctx && typeof ctx.json === 'function') {
          const body = await ctx.json();
          serverMessage = body?.error || '';
        }
      } catch {
        // ignora falha ao ler corpo do erro
      }
      throw new Error(serverMessage || error.message || `Erro ao extrair ${fileName}`);
    }
    if (!data?.text) {
      throw new Error(data?.error || `Não consegui ler ${fileName}`);
    }
    return data.text as string;
  };


  const fileToBase64 = (file: File): Promise<string> =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const processFiles = async (files: File[]) => {
    // Interpretador (Examinus): a imagem ORIGINAL vai para o bucket privado e para o modelo.
    // Nunca passa por OCR (extract-file-text) — retorno antes de qualquer extração.
    if (radiologyActive) {
      const { radiology } = routeExaminusFiles(files, { radiologyInterpretMode });
      await addRadiologyAttachments(radiology);
      return;
    }

    setUploadingFile(true);


    try {
      const sections: string[] = [];
      const imageFiles: File[] = [];

      // First pass: separate images for parallel batch OCR; handle PDFs/docs/text sequentially
      for (const file of files) {
        const fileExtension = file.name.split('.').pop()?.toLowerCase();
        const isImage = file.type.startsWith('image/');
        const isPdf = file.type === 'application/pdf' || fileExtension === 'pdf';
        const supportedDocFormats = ['doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx'];

        if (isImage) {
          imageFiles.push(file);
          continue;
        }

        if (isPdf) {
          toast({
            title: "Processando PDF",
            description: `Lendo ${file.name}...`,
          });

          // PDF digital: lê a camada de texto na hora (sem IA). Só as páginas escaneadas vão para o OCR.
          const { total, pages: layer } = await pdfTextPages(file, 30);
          const results: string[] = layer.map((t) => (t.length >= MIN_PDF_TEXT_CHARS ? t : ''));
          const scanned = results.flatMap((t, i) => (t ? [] : [i + 1]));
          if (scanned.length) {
            toast({
              title: "Lendo páginas",
              description: `${scanned.length} página${scanned.length > 1 ? 's' : ''} escaneada${scanned.length > 1 ? 's' : ''} de ${file.name}...`,
            });
            const pages = await pdfToImages(file, { scale: 2, quality: 0.88, maxPages: 30, only: scanned });
            const concurrency = 4;
            let cursor = 0;
            const workers = Array.from({ length: Math.min(concurrency, pages.length) }, async () => {
              while (cursor < pages.length) {
                const p = pages[cursor++];
                try {
                  results[p.pageNumber - 1] = await ocrImage(p.base64, p.mimeType, `${file.name}-p${p.pageNumber}.jpg`);
                } catch (err: any) {
                  console.error(`OCR page ${p.pageNumber} failed:`, err);
                  results[p.pageNumber - 1] = `[Erro ao processar página ${p.pageNumber}]`;
                }
              }
            });
            await Promise.all(workers);
          }

          const pdfText = results
            .map((t, i) => `===== PÁGINA ${i + 1} =====\n${t.trim()}`)
            .join('\n\n');

          sections.push(`📎 ${file.name} (${total} página${total > 1 ? 's' : ''})\n\n${pdfText}`);
          continue;
        }

        if (supportedDocFormats.includes(fileExtension || '')) {
          toast({
            title: "Processando documento",
            description: `Extraindo conteúdo de ${file.name}...`,
          });
          const base64 = await fileToBase64(file);
          const { data, error } = await supabase.functions.invoke('process-document', {
            body: { file: base64, fileName: file.name, mimeType: file.type },
          });
          if (error || !data?.text) throw new Error('Erro ao processar documento');
          sections.push(`📎 ${file.name}\n\n${data.text}`);
          continue;
        }

        if (fileExtension === 'txt' || fileExtension === 'md') {
          const text = await file.text();
          sections.push(`📎 ${file.name}\n\n${text}`);
          continue;
        }

        toast({
          title: "Formato não suportado",
          description: `.${fileExtension} não é suportado. Use imagens, PDF, DOCX, PPTX, XLSX, TXT ou MD.`,
          variant: "destructive",
        });
      }

      // Fotos e imagens: sem OCR. Comprimidas aqui e enviadas direto para o modelo
      // multimodal com a próxima mensagem, como no ChatGPT e no Gemini.
      if (imageFiles.length > 0) {
        const room = MAX_CHAT_IMAGES - chatImages.length;
        if (room <= 0) {
          toast({ title: "Limite de imagens", description: `Envie até ${MAX_CHAT_IMAGES} imagens por mensagem.`, variant: "destructive" });
        } else {
          const picked = imageFiles.slice(0, room);
          const done = await Promise.allSettled(picked.map((f) => compressImage(f)));
          const ok = done.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
          const failed = done.filter((r) => r.status === "rejected").length;
          if (ok.length) setChatImages((prev) => [...prev, ...ok].slice(0, MAX_CHAT_IMAGES));
          if (failed || imageFiles.length > picked.length) {
            toast({
              title: "Algumas imagens ficaram de fora",
              description: imageFiles.length > picked.length ? `Até ${MAX_CHAT_IMAGES} imagens por mensagem.` : "Não consegui abrir uma das imagens.",
              variant: "destructive",
            });
          }
          if (ok.length && sections.length === 0) textareaRef.current?.focus();
        }
      }

      if (sections.length > 0) {
        const combined = sections.join('\n\n---\n\n');
        // Soft cap to keep within 10k input limit
        const MAX = 9500;
        const fileMessage = combined.length > MAX
          ? `${combined.slice(0, MAX)}\n\n[Conteúdo truncado para brevidade]`
          : combined;

        setMessage(fileMessage);

        toast({
          title: "✓ Arquivos processados",
          description: `${files.length} arquivo${files.length > 1 ? 's' : ''} extraído${files.length > 1 ? 's' : ''}. Clique em enviar.`,
        });
      }
    } catch (error: any) {
      console.error('Error processing file:', error);
      toast({
        title: "Erro ao processar arquivo",
        description: error.message || "Não foi possível processar o arquivo.",
        variant: "destructive",
      });
    } finally {
      setUploadingFile(false);
    }
  };

  // O campo começa fino e cresce com o texto (os limites vêm do CSS min/max-height)
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [message, isMobile, inputExpanded, workflowMode]);

  return (
    <div 
      className={
        focusMode || workflowMode
          ? "glass-focus fixed inset-x-0 bottom-0 top-14 z-[60] flex flex-col p-4 md:p-6 overflow-hidden animate-fade-in"
          : "flex flex-col h-full px-3 pt-0 pb-1.5 md:p-4"
      }

      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onPaste={handlePaste}
    >


      {isDragging && (
        <div className="absolute inset-0 bg-primary/10 border-4 border-dashed border-primary rounded-lg flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="text-center">
            {radiologyActive && !ecgInExaminus ? (
              <ScanLine className="h-16 w-16 mx-auto mb-4 text-primary" />
            ) : ecgInExaminus ? (
              <Activity className="h-16 w-16 mx-auto mb-4 text-primary" />
            ) : (
              <Paperclip className="h-16 w-16 mx-auto mb-4 text-primary" />
            )}
            <p className="text-xl font-bold">{radiologyActive ? copy.dropTitle : "Solte o arquivo aqui"}</p>
            <p className="text-sm text-muted-foreground mt-2">
              {radiologyActive ? "JPEG, PNG, WebP ou PDF · até 4 imagens · sem DICOM" : "Imagens, PDF, DOCX, PPTX, XLSX, TXT, MD"}
            </p>
          </div>
        </div>
      )}
      
      <input
        ref={fileInputRef}
        type="file"
        accept={radiologyActive ? `${RADIOLOGY_ACCEPT_ATTR},application/pdf,.pdf` : "image/*,application/pdf,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md"}
        multiple
        onChange={handleFileSelect}
        className="hidden"
      />

      <>
      {pane.title && createPortal(
        <div className="flex min-w-0 items-center gap-2">
          <AssistantGlyph size="xs" className={cn("shrink-0", !pane.split && "max-md:hidden", agentColor)}>
            <span className="block [&>svg]:h-4 [&>svg]:w-4">{agentIcon}</span>
          </AssistantGlyph>
          <div className="min-w-0 max-w-[10rem] xl:max-w-[12rem]">
            <p className="truncate text-[0.95rem] font-semibold leading-tight tracking-tight text-foreground">{agentName.startsWith("Modo ") ? <><span className="max-sm:hidden">Modo </span>{agentName.slice(5)}</> : agentName}</p>
            {currentConversation && (
              <p className="hidden truncate text-xs leading-tight text-muted-foreground lg:block">{currentConversation.name}</p>
            )}
          </div>
        </div>,
        pane.title,
      )}
      {pane.tools && createPortal(
        <div className="chat-tools flex shrink-0 items-center rounded-full">
          {cases.length > 0 && !isMobile && (
            <Select
              value={selectedCaseId || "none"}
              onValueChange={(value) => setSelectedCaseId(value === "none" ? undefined : value)}
            >
              <SelectTrigger
                className={cn("chat-case h-9 w-9 justify-center gap-0 rounded-full border-0 px-0", selectedCaseId && "side-current")}
                aria-label="Vincular a um caso"
                title={cases.find((c) => c.id === selectedCaseId)?.title ?? "Vincular a um caso"}
              >
                <FolderOpen className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only"><SelectValue placeholder="Selecionar caso" /></span>
              </SelectTrigger>
              <SelectContent className="z-[80]">
                <SelectItem value="none">Sem caso específico</SelectItem>
                {cases.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    <div className="flex flex-col">
                      <span className="font-medium">{c.title}</span>
                      <span className="text-xs text-muted-foreground">{c.patient_name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <div className="flex shrink-0 items-center">
            {pane.openBeside && <SplitMenu self={agentType} peer={pane.peer?.slug} onPick={pane.openBeside} />}
            {workflowAvailable && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant={workflowMode ? "default" : "ghost"}
                    size="icon"
                    className="h-9 w-9 rounded-full"
                    onClick={() => { setWorkflowMode((value) => !value); setFocusMode(false); }}
                    aria-label={workflowMode ? "Sair do Workflow" : "Abrir Workflow"}
                  >
                    <LayoutPanelLeft className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{workflowMode ? "Sair do Workflow" : "Workflow"}</TooltipContent>
              </Tooltip>
            )}

            {!isMobile && !pane.split && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={focusMode ? "default" : "ghost"}
                  size="icon"
                  className="h-9 w-9 rounded-full"
                  onClick={() => setFocusMode((value) => !value)}
                  aria-label={focusMode ? "Sair do modo foco" : "Abrir modo foco"}
                >
                  {focusMode ? <Shrink className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{focusMode ? "Sair do foco" : "Foco"}</TooltipContent>
            </Tooltip>
            )}

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-full"
                  onClick={createNewConversation}
                  aria-label="Nova conversa"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Nova conversa</TooltipContent>
            </Tooltip>

            {isMobile && (
              <ChatMobileMenu
                focusMode={focusMode}
                onToggleFocus={() => setFocusMode((value) => !value)}
                onOpenHistory={() => setHistoryOpen(true)}
                cases={cases}
                selectedCaseId={selectedCaseId}
                onSelectCase={setSelectedCaseId}
              />
            )}

            <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
              {!isMobile && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full" aria-label="Histórico">
                      <History className="h-4 w-4" />
                    </Button>
                  </SheetTrigger>
                </TooltipTrigger>
                <TooltipContent>Histórico</TooltipContent>
              </Tooltip>
              )}
              <SheetContent className="w-full sm:max-w-md">
                <SheetHeader>
                  <SheetTitle>Histórico de Conversas</SheetTitle>
                </SheetHeader>
                <ScrollArea className="mt-4 h-[calc(100vh-8rem)]">
                  <div className="space-y-2">
                    {conversations.length === 0 ? (
                      <div className="py-12 text-center text-muted-foreground">
                        <FolderOpen className="mx-auto mb-4 h-12 w-12 opacity-30" />
                        <p>Nenhuma conversa ainda</p>
                        <p className="mt-1 text-sm">Crie uma nova conversa para começar</p>
                      </div>
                    ) : (
                      conversations.map((conv) => (
                        <Card
                          key={conv.id}
                          className={`cursor-pointer p-3 transition-colors hover:bg-accent ${currentConversation?.id === conv.id ? "bg-accent" : ""}`}
                          onClick={() => loadConversation(conv)}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              {editingConversationId === conv.id ? (
                                <Input
                                  value={editingName}
                                  onChange={(event) => setEditingName(event.target.value)}
                                  onBlur={() => renameConversation(conv.id, editingName)}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter") renameConversation(conv.id, editingName);
                                  }}
                                  className="mb-1 h-7"
                                  autoFocus
                                />
                              ) : (
                                <p className="truncate font-medium">{conv.name}</p>
                              )}
                              <p className="truncate text-xs text-muted-foreground">{conv.last_message || "Sem mensagens"}</p>
                              <p className="mt-1 text-xs text-muted-foreground">{new Date(conv.updated_at).toLocaleDateString()}</p>
                            </div>
                            <div className="flex gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setEditingConversationId(conv.id);
                                  setEditingName(conv.name);
                                }}
                                aria-label="Renomear conversa"
                              >
                                <Edit2 className="h-3 w-3" />
                              </Button>
                              <ConfirmDelete title="Excluir esta conversa?"
                                description={<>"{conv.name}" sai do seu histórico em todos os aparelhos. Não dá para desfazer.</>}
                                onConfirm={() => deleteConversation(conv.id)}
                                trigger={
                                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                                    onClick={(event) => event.stopPropagation()} aria-label="Excluir conversa">
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                } />
                            </div>
                          </div>
                        </Card>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </SheetContent>
            </Sheet>
          </div>
        </div>,
        pane.tools,
      )}

      {/* Action buttons if provided */}
      {actionButtons.length > 0 && (
        <div className="flex gap-2 py-3 border-b overflow-x-auto -mx-4 md:mx-0 px-4 md:px-0">
          {actionButtons.map((btn, idx) => (
            <Button
              key={idx}
              variant="outline"
              size="sm"
              onClick={btn.onClick}
              className="whitespace-nowrap shrink-0"
            >
              {btn.icon}
              {btn.label}
            </Button>
          ))}
        </div>
      )}

      {/* Área de trabalho: conversa (esquerda) + documento e ferramentas (Modo Workflow) */}
      <div className={workflowMode ? "flex-1 min-h-0 flex gap-4" : "contents"}>
      <div
        className={
          workflowMode
            ? "flex flex-col min-h-0 w-[33%] max-w-[440px] min-w-[300px] shrink-0 border-r border-border/40 pr-3"
            : "contents"
        }
      >
      {/* Chat messages */}

      <ScrollArea className="chat-area min-h-0 flex-1 [mask-image:linear-gradient(to_bottom,transparent,black_1.25rem,black_calc(100%-1.25rem),transparent)]">
        {!currentConversation || currentConversation.messages.length === 0 ? (
          <AgentIntro
            greeting={getAgentGreeting(agentType, agentName, agentType === "clinicus" && professorMode)}
            icon={agentIcon}
            suggestions={professorMode ? [] : getAgentSuggestions(agentType)}
            onPick={(text) => { setMessage(text); textareaRef.current?.focus(); }}
            onContinue={lastConversation ? restoreLastConversation : undefined}
          />
        ) : (
          <div className={workflowMode ? "space-y-4 px-1" : "mx-auto max-w-5xl space-y-5 px-1 py-4 md:px-2"}>
            {currentConversation.messages.map((msg) => {
              const isThinking = msg.role === "assistant" && msg.id === "streaming-temp" && (msg.content === "Pensando..." || msg.content === "");
              const isStreaming = msg.role === "assistant" && msg.id === "streaming-temp" && !isThinking;
              return (
              <div
                key={msg.id}
                className={`flex animate-fade-in ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`${
                    focusMode
                      ? "max-w-[97%] md:max-w-5xl"
                      : workflowMode && msg.role === "assistant"
                        ? "max-w-[96%] md:max-w-[96%]"
                        : msg.role === "assistant"
                          ? "max-w-[96%] md:max-w-[92%]"
                          : "max-w-[90%] md:max-w-[92%]"
                  } rounded-[1.4rem] px-4 relative group ${
                    msg.role === "user"
                      ? "glass-cta py-3"
                      : isThinking
                        ? "glass-flat py-3"
                        : workflowMode
                          ? "work-read py-2 px-3"
                          : "work-read msg-balao pt-5 md:pt-6 px-4 md:px-7 pb-14 md:pb-12"
                  }`}
                >
                  {msg.audioBlob && msg.audioUrl ? (
                    <AudioPlayer 
                      audioBlob={msg.audioBlob}
                      audioUrl={msg.audioUrl}
                      messageId={msg.id}
                      transcription={msg.transcription}
                      onTranscription={(text) => {
                        const updatedMessages = currentConversation!.messages.map(m =>
                          m.id === msg.id ? { ...m, transcription: text, content: text } : m
                        );
                        setCurrentConversation({ ...currentConversation!, messages: updatedMessages });
                      }}
                    />
                  ) : isThinking ? (
                    <ThinkingIndicator />
                  ) : workflowMode && msg.role === "assistant" ? (
                    <WorkflowAnswerChip content={msg.content} streaming={isStreaming} />
                  ) : msg.role === "assistant" ? (
                    <>
                      <StructuredResponse
                        content={visibleContent(msg.content)}
                        size={focusMode ? "focus" : "chat"}
                        trailing={isStreaming ? <StreamCursor /> : undefined}
                      />
                      {agentType === "clinicus" && !isStreaming && visibleContent(msg.content).length > 600 && (
                        <CharCounter
                          length={visibleContent(msg.content).length}
                          onOptimize={msg.id === lastAssistantAnswer?.id && !isLoading ? () => setCompressOpen(true) : undefined}
                        />
                      )}
                      {agentType === "clinicus" && !isStreaming && (
                        <OptimizeLossWarning messages={currentConversation.messages} messageId={msg.id} visible={visibleContent} />
                      )}
                      {!isStreaming && splitDataAlert(msg.content).alert && (
                        <div role="note" className="mt-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed text-foreground whitespace-pre-line">
                          {splitDataAlert(msg.content).alert}
                        </div>
                      )}
                      {agentType === "operador" && !isStreaming && (
                        <OperadorReferrals referrals={splitOperadorReferrals(msg.content).referrals} />
                      )}
                      {agentType === "codexus" && !isStreaming && isAfastamentoResponse(msg.content) && (() => {
                        const all = currentConversation.messages;
                        const idx = all.findIndex((m) => m.id === msg.id);
                        const caseText = all.slice(0, idx).reverse().find((m) => m.role === "user")?.content ?? "";
                        return <AtestusShortcut caseText={caseText} content={msg.content} />;
                      })()}
                    </>
                  ) : (
                    <>
                      {msg.role === "user" && (() => {
                        const rxInfo = describeRadiologyMessage(msg.metadata);
                        const ecgInfo = describeEcgMessage(msg.metadata);
                        const previews = (msg.attachments ?? []).filter((a) => !!a.previewUrl);
                        if (!rxInfo && !ecgInfo && previews.length === 0) return null;
                        const isEcgMsg = !!ecgInfo;
                        const label = ecgInfo
                          ? ecgChipLabel(ecgInfo)
                          : rxInfo
                            ? radiologyChipLabel(rxInfo)
                            : `${previews.length} ${previews.length === 1 ? "exame anexado" : "exames anexados"}`;
                        const ChipIcon = isEcgMsg ? Activity : ScanLine;
                        return (
                          <div className="mb-2 flex flex-wrap items-center gap-1.5">
                            {previews.map((a) => (
                              <img
                                key={a.previewUrl}
                                src={a.previewUrl}
                                alt={a.name}
                                loading="lazy"
                                className="h-14 w-14 md:h-16 md:w-16 rounded-lg object-cover border border-primary-foreground/30 md:border-primary/25 bg-black/20"
                              />
                            ))}
                            <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,currentColor_14%,transparent)] px-2 py-0.5 text-[11px] font-medium">
                              <ChipIcon className="h-3 w-3" />
                              {label}
                            </span>
                          </div>
                        );
                      })()}
                      {(() => {
                        const isLongPrompt =
                          msg.role === "user" &&
                          (msg.content.split("\n").length > 18 || msg.content.length > 1400);
                        const collapsed = isLongPrompt && !expandedPrompts.has(msg.id);
                        return (
                          <>
                            <p
                              className={`whitespace-pre-wrap leading-relaxed ${focusMode ? "text-base md:text-lg" : "text-sm"} ${
                                collapsed ? "max-h-[18rem] overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)]" : ""
                              }`}
                            >
                              {msg.content}
                              {isStreaming && <StreamCursor />}
                            </p>
                            {isLongPrompt && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedPrompts((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(msg.id)) next.delete(msg.id);
                                    else next.add(msg.id);
                                    return next;
                                  })
                                }
                                className="mt-1 inline-flex items-center gap-1 text-xs font-medium underline-offset-2 hover:underline"
                                aria-expanded={!collapsed}
                              >
                                {collapsed ? "Mostrar texto completo" : "Recolher"}
                              </button>
                            )}
                          </>
                        );
                      })()}
                    </>
                  )}

                  <p className="text-xs opacity-70 mt-1 flex items-center gap-1">
                    <span>
                      {new Date(msg.created_at).toLocaleTimeString("pt-BR", {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                    {msg.role === "user" && msg.pending && (
                      <span className="inline-flex items-baseline ml-1" aria-label="enviando">
                        <span className="animate-thinking-dot">.</span>
                        <span className="animate-thinking-dot [animation-delay:0.18s]">.</span>
                        <span className="animate-thinking-dot [animation-delay:0.36s]">.</span>
                      </span>
                    )}
                  </p>
                  {msg.role === "assistant" && !workflowMode && (
                    <div className={cn("msg-actions absolute bottom-2 right-2 flex gap-1 transition-opacity", !pane.split && "md:opacity-0 md:focus-within:opacity-100 md:group-hover:opacity-100")}>
                      {pane.peer && !isStreaming && (
                        <Button size="sm" onClick={() => sendToPeer(visibleContent(msg.content))} className="h-9 gap-1.5 rounded-full px-3.5 text-xs" title={`Coloca esta resposta no campo do ${pane.peer.title}`}>
                          <ArrowRightLeft className="h-3.5 w-3.5" /> Levar ao {pane.peer.title}
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setReadingMessage(msg)}
                        className="h-11 min-w-11 md:h-7 md:min-w-0 px-2 gap-1.5 text-xs"
                        title="Abrir em leitura ampliada"
                      >
                        <BookOpen className="h-3 w-3" />
                        <span className="sr-only md:not-sr-only">Ler</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          copyTextWithToast(visibleContent(msg.content).toUpperCase(), {
                            description: "Texto em caixa alta copiado!",
                          })
                        }
                        className="h-11 min-w-11 md:h-7 md:min-w-0 px-2 gap-1.5 text-xs"
                        title="Copiar em caixa alta"
                      >
                        <FileUp className="h-3 w-3" />
                        <span className="sr-only md:not-sr-only">Maiúscula</span>
                      </Button>
                      {agentType === "clinicus" && (
                        <CustomizeReplyButton
                          content={visibleContent(msg.content)}
                          assistantLabel={agentName}
                          returnTo={window.location.pathname}
                        />
                      )}
                      <SaveToVaultButton content={visibleContent(msg.content)} assistantLabel={agentName} />
                      <SaveToPatientButton content={visibleContent(msg.content)} assistantLabel={agentName} />
                      {/* Ação principal: copiar para o prontuário (rótulo visível também no celular) */}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => copyToClipboard(visibleContent(msg.content), msg.id)}
                        className="h-11 min-w-11 md:h-7 md:min-w-0 px-2 gap-1.5 text-xs"
                        title="Copiar texto"
                      >
                        {copiedMessageId === msg.id ? (
                          <>
                            <Check className="h-3 w-3 text-primary" />
                            <span className="text-primary">Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copiar</span>
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </ScrollArea>

      {/* Input area */}
      <div className={cn("sticky bottom-0 z-10 w-full pb-[env(safe-area-inset-bottom)] pt-1.5 md:static md:pb-0 md:pt-3", !workflowMode && "mx-auto max-w-5xl")}>
        {/* Interpretador (Examinus): modalidade sempre visível e corrigível antes do envio */}
        {radiologyActive && (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-muted-foreground">Modalidade:</span>
            <div className="inline-flex rounded-full border border-border/70 bg-muted/40 p-0.5" role="group" aria-label="Modalidade do Interpretador">
              {INTERPRETER_MODALITIES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => chooseInterpreterModality(m)}
                  disabled={isLoading}
                  aria-pressed={interpreterModality === m}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                    interpreterModality === m
                      ? "bg-cyan-500/20 text-cyan-700 dark:text-cyan-300"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {INTERPRETER_MODALITY_LABEL[m]}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-muted-foreground">{INTERPRETER_MODALITY_HINT[interpreterModality]}</span>
          </div>
        )}
        {/* Interpretador (Examinus): exames pendentes antes do envio */}
        {radiologyActive && radiologyAttachments.length > 0 && (
          <div className="mb-2 flex items-start gap-2.5 overflow-x-auto pb-1 -mx-1 px-1 animate-fade-in" aria-label={copy.pendingAria}>
            {radiologyAttachments.map((att) => (
              <div key={att.id} className="relative shrink-0 w-16 md:w-20">
                <img
                  src={att.previewUrl}
                  alt={att.name}
                  className="h-16 w-16 md:h-20 md:w-20 rounded-xl object-cover border border-border/60 bg-muted"
                />
                <button
                  type="button"
                  onClick={() => removeRadiologyAttachment(att.id)}
                  disabled={isLoading}
                  aria-label={`Remover ${att.name}`}
                  title="Remover imagem"
                  className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-background border border-border shadow-sm inline-flex items-center justify-center text-muted-foreground hover:text-destructive hover:border-destructive/60 transition-colors disabled:opacity-50"
                >
                  <X className="h-3 w-3" />
                </button>
                <span className="mt-1 block truncate text-[10px] text-muted-foreground" title={att.name}>
                  {att.name}
                </span>
              </div>
            ))}
            <p className="shrink-0 self-center pl-1 text-[11px] text-muted-foreground">
              {radiologyAttachments.length}/{MAX_RADIOLOGY_IMAGES} · {formatBytes(radiologyAttachments.reduce((acc, a) => acc + a.size, 0))}
            </p>
          </div>
        )}
        {/* Fotos do chat comum: vão direto para a IA com a próxima mensagem */}
        {!radiologyActive && chatImages.length > 0 && (
          <div className="mb-2 flex items-start gap-2.5 overflow-x-auto pb-1 -mx-1 px-1 animate-fade-in" aria-label="Imagens que vão com a próxima mensagem">
            {chatImages.map((img) => (
              <div key={img.id} className="relative shrink-0 w-16 md:w-20">
                <img src={img.dataUrl} alt={img.name} className="h-16 w-16 md:h-20 md:w-20 rounded-xl object-cover border border-border/60 bg-muted" />
                <button
                  type="button"
                  onClick={() => setChatImages((prev) => prev.filter((x) => x.id !== img.id))}
                  disabled={isLoading}
                  aria-label={`Remover ${img.name}`}
                  title="Remover imagem"
                  className="absolute -top-2 -right-2 h-7 w-7 md:h-5 md:w-5 rounded-full bg-background border border-border shadow-sm inline-flex items-center justify-center text-muted-foreground hover:text-destructive hover:border-destructive/60 transition-colors disabled:opacity-50"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            <p className="shrink-0 self-center pl-1 text-[11px] text-muted-foreground">
              {chatImages.length}/{MAX_CHAT_IMAGES} · a IA vê a imagem
            </p>
          </div>
        )}
        {radiologyActive && radiologyAttachments.length === 0 && radiologyHistoricalIds.length > 0 && (
          <p className="mb-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            {ecgInExaminus ? (
              <Activity className="h-3 w-3 shrink-0 text-cyan-700 dark:text-cyan-300" />
            ) : (
              <ScanLine className="h-3 w-3 shrink-0 text-cyan-700 dark:text-cyan-300" />
            )}
            Perguntas seguirão sobre {radiologyHistoricalIds.length === 1 ? copy.followUpNoticeOne : copy.followUpNoticeMany(radiologyHistoricalIds.length)} nesta conversa. Anexe outro exame para trocar.
          </p>
        )}

        {/* Mobile: Examinus toggles row above input */}
        {isMobile && agentType === "examinus" && (
          <div className="flex items-center gap-1.5 mb-2 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1 pr-6 [mask-image:linear-gradient(to_right,black_calc(100%-28px),transparent)]">
            <Toggle
              pressed={examSuggestMode}
              onPressedChange={(v) => setExaminusModes({ consultor: v })}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-violet-500/20 data-[state=on]:text-violet-600 dark:data-[state=on]:text-violet-400"
              title="Consultor: sugestão de exames, contraindicações e explicações"
            >
              <Lightbulb className="w-3 h-3 mr-1" />
              <span>Consultor</span>
            </Toggle>
            <Toggle
              pressed={radiologyInterpretMode}
              onPressedChange={(v) => setExaminusModes({ interpretador: v })}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-cyan-500/20 data-[state=on]:text-cyan-700 dark:data-[state=on]:text-cyan-300"
              title="Interpretador: segunda leitura de radiografia de tórax ou abdome, ou de ECG, a partir da imagem original"
            >
              <ScanLine className="w-3 h-3 mr-1" />
              <span>Interpretador</span>
            </Toggle>
            {!examSuggestMode && !radiologyInterpretMode && (<>
            <Toggle
              pressed={usePipeSeparator}
              onPressedChange={setUsePipeSeparator}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))]"
              title="Separar com |"
            >
              <SeparatorVertical className="w-3 h-3 mr-1" />
              <span>Separar</span>
            </Toggle>
            <Toggle
              pressed={includeTime}
              onPressedChange={setIncludeTime}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))]"
              title="Mostrar horário da coleta"
            >
              <Clock className="w-3 h-3 mr-1" />
              <span>Hora</span>
            </Toggle>
            <Toggle
              pressed={onlyAltered}
              onPressedChange={setOnlyAltered}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-amber-500/20 data-[state=on]:text-amber-600 dark:data-[state=on]:text-amber-400"
              title="Só alterados"
            >
              <AlertTriangle className="w-3 h-3 mr-1" />
              <span>Alterados</span>
            </Toggle>
            <Toggle
              pressed={clinicalImpression}
              onPressedChange={setClinicalImpression}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-blue-500/20 data-[state=on]:text-blue-600 dark:data-[state=on]:text-blue-400"
              title="Impressão clínica"
            >
              <Stethoscope className="w-3 h-3 mr-1" />
              <span>Impressão</span>
            </Toggle>
            <Toggle
              pressed={compactMode}
              onPressedChange={setCompactMode}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-emerald-500/20 data-[state=on]:text-emerald-600 dark:data-[state=on]:text-emerald-400"
              title="Modo compacto: omite VCM, HCM, CHCM, RDW e diferencial"
            >
              <Minimize2 className="w-3 h-3 mr-1" />
              <span>Compacto</span>
            </Toggle>
            </>)}
          </div>
        )}

        {/* Mobile: Other agent toggles row */}
        {isMobile && agentType === "clinicus" && (
          <div className="flex items-center gap-1.5 mb-2 flex-wrap">
            <Toggle
              pressed={directAHEMode}
              onPressedChange={(v) => setClinicusModes({ anamnese: v })}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1"
              title="Gerar anamnese estruturada direto"
            >
              <FileDown className="h-3 w-3" />
              <span>Anamnese</span>
            </Toggle>
            {directAHEMode && (
              <Select value={aheTemplate} onValueChange={(v) => setAheTemplate(v as ClinicusContext)}>
                <SelectTrigger className="h-7 w-auto gap-1 rounded-full text-xs px-2.5 shrink-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[80]">
                  {CLINICUS_CONTEXTS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Toggle
              pressed={reportMode}
              onPressedChange={(v) => setClinicusModes({ relatorio: v })}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1"
              title="Relatório médico ou passagem de caso"
            >
              <ClipboardList className="h-3 w-3" />
              <span>Relatório</span>
            </Toggle>
            <ProfessorControls active={professorMode} style={professorStyle} compact disabled={isLoading}
              onActiveChange={(v) => setClinicusModes({ professor: v })}
              onStyleChange={(v) => { setProfessorStyle(v); requestAnimationFrame(() => textareaRef.current?.focus()); }} />
            {reportMode && (
              <>
                <Select value={reportType} onValueChange={(v) => setReportType(v as ClinicusReportType)}>
                  <SelectTrigger className="h-7 w-auto gap-1 rounded-full text-xs px-2.5 shrink-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[80]">
                    {CLINICUS_REPORT_TYPES.map((r) => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {reportType === "relatorio_medico" && (
                  <Select value={reportPurpose} onValueChange={setReportPurpose}>
                    <SelectTrigger className="h-7 w-auto gap-1 rounded-full text-xs px-2.5 shrink-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[80]">
                      {CLINICUS_REPORT_PURPOSES.map((p) => (
                        <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {reportType === "passagem_caso" && (
                  <Select value={reportSpecialty} onValueChange={setReportSpecialty}>
                    <SelectTrigger className="h-7 w-auto gap-1 rounded-full text-xs px-2.5 shrink-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[80]">
                      {CLINICUS_HANDOFF_TARGETS.map((s) => (
                        <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </>
            )}
          </div>
        )}
        {isMobile && agentType === "prescriptus" && (
          <div className="flex items-center gap-1.5 mb-2">
            <Toggle
              pressed={bulaInteligenteMode}
              onPressedChange={(v) => { setBulaInteligenteMode(v); if (v) { setReceitaMode(false); setCasoTerapeuticoMode(false); } }}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1"
              title="Modo B.I."
            >
              <Pill className="h-3 w-3" />
              <span>B.I.</span>
            </Toggle>
            <Toggle
              pressed={casoTerapeuticoMode}
              onPressedChange={(v) => { setCasoTerapeuticoMode(v); if (v) { setBulaInteligenteMode(false); setReceitaMode(false); } }}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1"
              title="Prescrição por caso"
            >
              <Stethoscope className="h-3 w-3" />
              <span>Por caso</span>
            </Toggle>
            <Toggle
              pressed={receitaMode}
              onPressedChange={(v) => { setReceitaMode(v); if (v) { setBulaInteligenteMode(false); setCasoTerapeuticoMode(false); } }}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1"
              title="Modo Receita"
            >
              <ScrollText className="h-3 w-3" />
              <span>Receita</span>
            </Toggle>
          </div>
        )}
        {isMobile && agentType === "gasometrus" && (
          <div className="flex items-center gap-1.5 mb-2">
            <Toggle
              pressed={directLIMode}
              onPressedChange={setDirectLIMode}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1"
              title="Modo L.I."
            >
              <ListChecks className="h-3 w-3" />
              <span>L.I.</span>
            </Toggle>
          </div>
        )}
        {isMobile && agentType === "codexus" && (
          <div className="flex items-center gap-1.5 mb-2">
            <Toggle
              pressed={quickCIDMode}
              onPressedChange={toggleQuickCID}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1"
              title="Modo C.R.: CID Rápido — sugere até 10 CIDs sem perguntas"
            >
              <Zap className="h-3 w-3" />
              <span>C.R.</span>
            </Toggle>
            <Toggle
              pressed={afastamentoMode}
              onPressedChange={toggleAfastamento}
              size="sm"
              className="h-7 px-2 text-xs rounded-full shrink-0 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1"
              title="Modo D.A.: Dias & Afastamento — CID do atestado e dias para trabalho administrativo e braçal"
            >
              <CalendarDays className="h-3 w-3" />
              <span>D.A.</span>
            </Toggle>
          </div>
        )}
        {isMobile && agentType === "mediscuss" && (
          <div className="flex items-center gap-1.5 mb-2 flex-wrap">
            <Select value={mediscussMode} onValueChange={setMediscussMode}>
              <SelectTrigger className="h-7 w-auto gap-1 rounded-full text-xs px-2.5 shrink-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[80]">
                {MEDISCUSS_MODES.map((m) => (
                  <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={mediscussSpecialty} onValueChange={setMediscussSpecialty}>
              <SelectTrigger className="h-7 w-auto gap-1 rounded-full text-xs px-2.5 shrink-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[80]">
                {MEDISCUSS_SPECIALTIES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {isMobile && agentType === "legalis" && (
          <div className="flex items-center gap-1.5 mb-2 flex-wrap">
            <Select value={legalisMode} onValueChange={setLegalisMode}>
              <SelectTrigger className="h-7 w-auto gap-1 rounded-full text-xs px-2.5 shrink-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[80]">
                {LEGALIS_MODES.map((m) => (
                  <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={legalisScenario} onValueChange={setLegalisScenario}>
              <SelectTrigger className="h-7 w-auto gap-1 rounded-full text-xs px-2.5 shrink-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[80]">
                {LEGALIS_SCENARIOS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={legalisTopic} onValueChange={setLegalisTopic}>
              <SelectTrigger className="h-7 w-auto gap-1 rounded-full text-xs px-2.5 shrink-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[80]">
                {LEGALIS_TOPICS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}




        {agentType === "operador" && (
          <OperadorActionBar value={operadorAction} onChange={setOperadorAction} compact={isMobile} />
        )}

        {/* Barra de ajustes de saída (desktop) */}
        {!isMobile && AGENTS_WITH_CONTROLS.has(agentType) && (
          <div
            aria-label="Ajustes de saída"
            className="flex flex-nowrap gap-1.5 items-center mb-2 px-0.5 py-0.5 overflow-x-auto scrollbar-none [&>button]:h-9 [&>button]:px-3.5 [&>button]:text-sm [&>button_span]:text-sm [&>button:not([role=combobox]):not([data-state=on])]:bg-[var(--glass-fill-in)]"
          >

            {agentType === "clinicus" && (
              <>
                <Toggle
                  pressed={directAHEMode}
                  onPressedChange={(v) => setClinicusModes({ anamnese: v })}
                  size="sm"
                  className="shrink-0 h-8 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1 rounded-full"
                  title="Gerar anamnese hospitalar estruturada diretamente"
                >
                  <FileDown className="h-4 w-4" />
                  <span className="text-xs">Anamnese</span>
                </Toggle>
                {directAHEMode && (
                  <Select value={aheTemplate} onValueChange={(v) => setAheTemplate(v as ClinicusContext)}>
                    <SelectTrigger className="shrink-0 h-8 w-auto gap-1.5 rounded-full text-xs px-3">
                      <span className="text-muted-foreground">Contexto:</span>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[80]">
                      {CLINICUS_CONTEXTS.map((c) => (
                        <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Toggle
                  pressed={reportMode}
                  onPressedChange={(v) => setClinicusModes({ relatorio: v })}
                  size="sm"
                  className="shrink-0 h-8 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1 rounded-full"
                  title="Transformar informações soltas em relatório médico ou passagem de caso"
                >
                  <ClipboardList className="h-4 w-4" />
                  <span className="text-xs">Relatório</span>
                </Toggle>
                <ProfessorControls active={professorMode} style={professorStyle} disabled={isLoading}
                  onActiveChange={(v) => setClinicusModes({ professor: v })}
                  onStyleChange={(v) => { setProfessorStyle(v); requestAnimationFrame(() => textareaRef.current?.focus()); }} />
                {reportMode && (
                  <>
                    <Select value={reportType} onValueChange={(v) => setReportType(v as ClinicusReportType)}>
                      <SelectTrigger className="shrink-0 h-8 w-auto gap-1.5 rounded-full text-xs px-3">
                        <span className="text-muted-foreground">Tipo:</span>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="z-[80]">
                        {CLINICUS_REPORT_TYPES.map((r) => (
                          <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {reportType === "relatorio_medico" && (
                      <Select value={reportPurpose} onValueChange={setReportPurpose}>
                        <SelectTrigger className="shrink-0 h-8 w-auto gap-1.5 rounded-full text-xs px-3">
                          <span className="text-muted-foreground">Finalidade:</span>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[80]">
                          {CLINICUS_REPORT_PURPOSES.map((p) => (
                            <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    {reportType === "passagem_caso" && (
                      <Select value={reportSpecialty} onValueChange={setReportSpecialty}>
                        <SelectTrigger className="shrink-0 h-8 w-auto gap-1.5 rounded-full text-xs px-3">
                          <span className="text-muted-foreground">Destino:</span>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[80]">
                          {CLINICUS_HANDOFF_TARGETS.map((s) => (
                            <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </>
                )}
              </>
            )}
            {agentType === "prescriptus" && (
              <>
              <Toggle
                pressed={bulaInteligenteMode}
                onPressedChange={(v) => { setBulaInteligenteMode(v); if (v) { setReceitaMode(false); setCasoTerapeuticoMode(false); } }}
                size="sm"
                className="shrink-0 h-8 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1 rounded-full"
                title="Modo B.I.: Bula Inteligente"
              >
                <Pill className="h-4 w-4" />
                <span className="text-xs">B.I.</span>
              </Toggle>
              <Toggle
                pressed={casoTerapeuticoMode}
                onPressedChange={(v) => { setCasoTerapeuticoMode(v); if (v) { setBulaInteligenteMode(false); setReceitaMode(false); } }}
                size="sm"
                className="shrink-0 h-8 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1 rounded-full"
                title="Prescrição por caso: descreva o paciente e receba a terapêutica sugerida com evidência"
              >
                <Stethoscope className="h-4 w-4" />
                <span className="text-xs">Por caso</span>
              </Toggle>
              <Toggle
                pressed={receitaMode}
                onPressedChange={(v) => { setReceitaMode(v); if (v) { setBulaInteligenteMode(false); setCasoTerapeuticoMode(false); } }}
                size="sm"
                className="shrink-0 h-8 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1 rounded-full"
                title="Modo Receita: saída pronta para o receituário"
              >
                <ScrollText className="h-4 w-4" />
                <span className="text-xs">Receita</span>
              </Toggle>
              </>
            )}
            {agentType === "gasometrus" && (
              <Toggle
                pressed={directLIMode}
                onPressedChange={setDirectLIMode}
                size="sm"
                className="shrink-0 h-8 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1 rounded-full"
                title="Modo L.I.: Leitura Sistemática"
              >
                <ListChecks className="h-4 w-4" />
                <span className="text-xs">L.I.</span>
              </Toggle>
            )}
            {agentType === "codexus" && (
              <>
                <Toggle
                  pressed={quickCIDMode}
                  onPressedChange={toggleQuickCID}
                  size="sm"
                  className="shrink-0 h-8 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1 rounded-full"
                  title="Modo C.R.: CID Rápido"
                >
                  <Zap className="h-4 w-4" />
                  <span className="text-xs">C.R.</span>
                </Toggle>
                <Toggle
                  pressed={afastamentoMode}
                  onPressedChange={toggleAfastamento}
                  size="sm"
                  className="shrink-0 h-8 data-[state=on]:bg-[hsl(var(--glass-cta))] data-[state=on]:text-[hsl(var(--glass-cta-ink))] gap-1 rounded-full"
                  title="Modo D.A.: Dias & Afastamento — CID do atestado e dias para trabalho administrativo e braçal"
                >
                  <CalendarDays className="h-4 w-4" />
                  <span className="text-xs">D.A.</span>
                </Toggle>
              </>
            )}
            {agentType === "mediscuss" && (
              <>
                <Select value={mediscussMode} onValueChange={setMediscussMode}>
                  <SelectTrigger className="shrink-0 h-8 w-auto gap-1.5 rounded-full text-xs px-3">
                    <span className="text-muted-foreground">Modo:</span>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[80]">
                    {MEDISCUSS_MODES.map((m) => (
                      <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={mediscussSpecialty} onValueChange={setMediscussSpecialty}>
                  <SelectTrigger className="shrink-0 h-8 w-auto gap-1.5 rounded-full text-xs px-3">
                    <span className="text-muted-foreground">Especialidade:</span>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[80]">
                    {MEDISCUSS_SPECIALTIES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}
            {agentType === "legalis" && (
              <>
                <Select value={legalisMode} onValueChange={setLegalisMode}>
                  <SelectTrigger className="shrink-0 h-8 w-auto gap-1.5 rounded-full text-xs px-3">
                    <span className="text-muted-foreground">Modo:</span>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[80]">
                    {LEGALIS_MODES.map((m) => (
                      <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={legalisScenario} onValueChange={setLegalisScenario}>
                  <SelectTrigger className="shrink-0 h-8 w-auto gap-1.5 rounded-full text-xs px-3">
                    <span className="text-muted-foreground">Cenário:</span>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[80]">
                    {LEGALIS_SCENARIOS.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={legalisTopic} onValueChange={setLegalisTopic}>
                  <SelectTrigger className="shrink-0 h-8 w-auto gap-1.5 rounded-full text-xs px-3">
                    <span className="text-muted-foreground">Tema:</span>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[80]">
                    {LEGALIS_TOPICS.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}

            {agentType === "examinus" && (
              <>
                <div className="w-px h-6 bg-border/70 mx-0.5 shrink-0" />
                <OutputControl
                  compact
                  icon={Lightbulb}
                  tone="violet"
                  label="Consultor"
                  info="Sugere exames complementares, aponta contraindicações e explica exames e procedimentos a partir do caso."
                  pressed={examSuggestMode}
                  onPressedChange={(v) => setExaminusModes({ consultor: v })}
                />
                <OutputControl
                  compact
                  icon={ScanLine}
                  tone="cyan"
                  label="Interpretador"
                  info="Segunda leitura de radiografia de tórax ou de abdome (incluindo abdome agudo) e de ECG: escolha a modalidade, envie o exame (JPEG, PNG, WebP ou PDF, até 4) e receba achados, impressão com grau de confiança e limitações. A imagem original vai direto ao modelo, sem OCR."
                  pressed={radiologyInterpretMode}
                  onPressedChange={(v) => setExaminusModes({ interpretador: v })}
                />
                {!examSuggestMode && !radiologyInterpretMode && (<>
                <OutputControl
                  compact
                  icon={SeparatorVertical}
                  tone="primary"
                  label="Separar com |"
                  info="Organiza os resultados em linha contínua separada por barra vertical — pronto para colar na evolução."
                  pressed={usePipeSeparator}
                  onPressedChange={setUsePipeSeparator}
                />
                <OutputControl
                  compact
                  icon={Clock}
                  tone="primary"
                  label="Incluir horário"
                  info="Mostra o horário de coleta ao lado de cada exame, útil para acompanhar a evolução no plantão."
                  pressed={includeTime}
                  onPressedChange={setIncludeTime}
                />
                <div className="w-px h-6 bg-border/70 mx-0.5 shrink-0" />
                <OutputControl
                  compact
                  icon={AlertTriangle}
                  tone="amber"
                  label="Só alterados"
                  info="Exibe apenas os valores fora da referência, ocultando os resultados normais."
                  pressed={onlyAltered}
                  onPressedChange={setOnlyAltered}
                />
                <OutputControl
                  compact
                  icon={Stethoscope}
                  tone="blue"
                  label="Impressão clínica"
                  info="Acrescenta uma leitura interpretativa das alterações encontradas ao final do resumo."
                  pressed={clinicalImpression}
                  onPressedChange={setClinicalImpression}
                />
                <OutputControl
                  compact
                  icon={Minimize2}
                  tone="green"
                  label="Compacto"
                  info="Resumo enxuto: omite índices hematimétricos (VCM, HCM, CHCM, RDW) e detalhes secundários."
                  pressed={compactMode}
                  onPressedChange={setCompactMode}
                />
                </>)}
              </>
            )}

          </div>
        )}

        {/* Composer */}
        {isMobile ? (
          /* Celular: uma única cápsula — anexar, texto que cresce, ditar e enviar */
          <div
            className={`glass flex items-end gap-0.5 rounded-[1.7rem] border px-1.5 py-1.5 transition-colors ${
              (message.length > 0 && !message.trim()) || overLimit
                ? "border-destructive"
                : "border-transparent focus-within:border-primary/70"
            }`}
          >
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 h-9 w-9 rounded-full hover:bg-primary/10"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingFile}
              title="Anexar arquivo"
              aria-label="Anexar foto, PDF ou documento"
            >
              {uploadingFile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Paperclip className="h-[18px] w-[18px] text-primary" />
              )}
            </Button>
            <Textarea
              ref={textareaRef}
              value={message}
              onChange={(e) => setMessage(subscribed ? e.target.value : e.target.value.slice(0, FREE_CHAR_LIMIT))}
              // Celular: Enter quebra linha (casos clínicos têm vários parágrafos); envio só pelo botão
              placeholder={radiologyActive
                ? copy.placeholder
                : agentType === "examinus" && examSuggestMode
                  ? "Peça um painel ou cole um caso"
                  : currentConversation?.messages.length ? "Escreva…" : "Escreva ou dite o caso…"}
              maxLength={subscribed ? undefined : FREE_CHAR_LIMIT}
              rows={1}
              enterKeyHint="enter"
              aria-invalid={(message.length > 0 && !message.trim()) || overLimit}
              className="min-h-[36px] max-h-[40vh] flex-1 resize-none rounded-none border-0 bg-transparent px-1.5 py-[7px] text-base leading-snug shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
              disabled={isLoading}
            />
            {pane.active && <AgentVoiceInput
              onTranscription={handleVoiceTranscription}
              disabled={isLoading}
              context={agentType}
              compact
            />}
            {caseSuggestionsAvailable && (
              <Button
                variant="ghost"
                size="icon"
                onClick={runCaseSuggestions}
                disabled={isLoading || suggestionsLoading}
                className="shrink-0 h-9 w-9 rounded-full hover:bg-primary/10"
                title="Sugestões para o caso"
                aria-label="Sugestões para o caso"
              >
                {suggestionsLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                ) : (
                  <Lightbulb className="h-4 w-4 text-primary" />
                )}
              </Button>
            )}
            {compressAvailable && (
              <Popover open={compressOpen} onOpenChange={setCompressOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isLoading}
                    className="shrink-0 h-9 w-9 rounded-full hover:bg-primary/10"
                    title="Otimizar para caber"
                    aria-label="Otimizar para caber"
                  >
                    <BroomIcon className="h-4 w-4 text-red-600" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent side="top" align="end" className="w-80 p-2">
                    <OptimizePanel currentLength={lastAssistantAnswer ? visibleContent(lastAssistantAnswer.content).length : 0} onApply={runOptimize} titlesPreview={lastAssistantAnswer ? abbreviateTitles(visibleContent(lastAssistantAnswer.content)).length : 0} />
                  </PopoverContent>
              </Popover>
            )}
            <Button
              onClick={sendMessage}
              disabled={!canSend || isLoading || overLimit}
              size="icon"
              className="shrink-0 h-9 w-9 rounded-full"
              title={!canSend ? (radiologyActive ? copy.sendEmptyTitle : "Digite uma mensagem para enviar") : radiologyActive ? copy.sendTitle : "Enviar mensagem"}
              aria-label="Enviar mensagem"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        ) : (
          /* Desktop: campo compacto que cresce com o texto, ações numa linha fina abaixo */
          <div
            className={`glass relative group rounded-[1.75rem] border-2 transition-colors duration-200 ${
              (message.length > 0 && !message.trim()) || overLimit
                ? "border-destructive"
                : "border-transparent focus-within:border-primary/70"
            }`}
          >
            <Textarea
              ref={textareaRef}
              value={message}
              onChange={(e) => setMessage(subscribed ? e.target.value : e.target.value.slice(0, FREE_CHAR_LIMIT))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={radiologyActive
                ? "Envie uma radiografia de tórax ou de abdome (JPEG, PNG ou WebP) e, se quiser, descreva o contexto clínico. Peça \"avaliação rápida\" ou \"laudo completo\"."
                : agentType === "examinus" && examSuggestMode
                  ? "Peça um painel, cole um caso ou pergunte sobre um exame"
                  : placeholder}
              maxLength={subscribed ? undefined : FREE_CHAR_LIMIT}
              aria-invalid={(message.length > 0 && !message.trim()) || overLimit}
              rows={1}
              className={`w-full resize-none rounded-2xl border-0 bg-transparent shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 leading-relaxed pl-5 pr-12 pt-4 pb-1 ${
                workflowMode
                  ? "min-h-[44px] max-h-44 text-sm"
                  : inputExpanded
                    ? "min-h-[240px] max-h-[45vh] text-base"
                    : "min-h-[56px] max-h-[40vh] text-base"
              }`}
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => setInputExpanded((v) => !v)}
              className="absolute right-2.5 top-2.5 h-7 w-7 rounded-lg inline-flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
              title={inputExpanded ? "Reduzir campo" : "Expandir campo"}
              aria-label={inputExpanded ? "Reduzir campo de mensagem" : "Expandir campo de mensagem"}
            >
              {inputExpanded ? <ChevronDown className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5">
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFile || isLoading}
                className="h-9 w-9 shrink-0 rounded-full hover:bg-primary/10 transition-colors duration-200"
                title="Anexar foto, PDF ou documento"
                aria-label="Anexar foto, PDF ou documento"
              >
                {uploadingFile ? (
                  <Loader2 className="h-[18px] w-[18px] animate-spin text-primary" />
                ) : (
                  <Paperclip className="h-[18px] w-[18px] text-primary" />
                )}
              </Button>
              {pane.active && <AgentVoiceInput
                onTranscription={handleVoiceTranscription}
                disabled={isLoading}
                context={agentType}
                compact
              />}
            </div>
            <div className="flex items-center gap-2">
              {caseSuggestionsAvailable && (
                <Button
                  variant="outline"
                  onClick={runCaseSuggestions}
                  disabled={isLoading || suggestionsLoading}
                  className="h-11 px-4 rounded-full text-sm font-medium hover:bg-primary/10 hover:border-primary/50"
                  title="Analisar o caso: lacunas da história, hipóteses diagnósticas e sugestões de conduta"
                >
                  {suggestionsLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  ) : (
                    <>
                      <Lightbulb className="h-4 w-4 mr-1.5 text-primary" />
                      Sugestões para o caso
                    </>
                  )}
                </Button>
              )}
              {compressAvailable && (
                <Popover open={compressOpen} onOpenChange={setCompressOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      disabled={isLoading}
                      className="h-11 px-4 rounded-full text-sm font-medium hover:bg-primary/10 hover:border-primary/50"
                      title="Otimizar para caber: abreviar sem retirar dados do caso"
                    >
                      <BroomIcon className="h-4 w-4 mr-1.5 text-red-600" />
                      Otimizar
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent side="top" align="end" className="w-80 p-2">
                    <OptimizePanel currentLength={lastAssistantAnswer ? visibleContent(lastAssistantAnswer.content).length : 0} onApply={runOptimize} titlesPreview={lastAssistantAnswer ? abbreviateTitles(visibleContent(lastAssistantAnswer.content)).length : 0} />
                  </PopoverContent>
                </Popover>
              )}
              <Button
                onClick={sendMessage}
                disabled={!canSend || isLoading || overLimit}
                className="h-11 px-6 rounded-full font-semibold transition-[opacity,box-shadow] duration-200 hover:opacity-90 active:scale-95"
                title={!canSend ? (radiologyActive ? copy.sendEmptyTitle : "Digite uma mensagem para enviar") : radiologyActive ? copy.sendTitle : "Enviar mensagem"}
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5 mr-1.5" />
                    Enviar
                  </>
                )}
              </Button>
            </div>
            </div>
          </div>
        )}

        {/* Celular: a linha de contagem só aparece quando há algo a avisar */}
        <div
          className={
            isMobile && !((message.length > 0 && !message.trim()) || overLimit || nearLimit || (!subscribed && message.length > 0))
              ? "sr-only"
              : "flex items-center justify-between gap-2 mt-1.5 md:mt-2"
          }
        >
          <div className="min-w-0 flex-1">
            {message.length > 0 && !message.trim() ? (
              <p
                className="text-xs text-destructive truncate"
                role="alert"
                aria-live="assertive"
              >
                A mensagem contém apenas espaços. Digite algum texto para enviar.
              </p>
            ) : !isMobile ? (
              <p className="text-xs text-muted-foreground truncate">
                Pressione Enter para enviar, Shift+Enter para quebrar linha
              </p>
            ) : null}
            {/* SR-only live region for blocked send attempts */}
            <span role="status" aria-live="assertive" className="sr-only">
              {validationAnnouncement}
            </span>
            {/* SR-only: avisa uma vez que a resposta terminou de chegar */}
            <span aria-live="polite" className="sr-only">
              {responseAnnouncement}
            </span>
          </div>
          <span
            className={`text-xs tabular-nums shrink-0 ${
              overLimit
                ? "text-destructive font-medium"
                : nearLimit
                ? "text-amber-600 dark:text-amber-400"
                : "text-muted-foreground"
            }`}
          >
            {subscribed
              ? `${message.length.toLocaleString("pt-BR")} caracteres · sem limite`
              : `${message.length.toLocaleString("pt-BR")}/30.000`}
          </span>

        </div>
      </div>
      {/* Fim da coluna de conversa */}
      </div>

      {/* Modo Workflow: documento em destaque + trilha de ferramentas */}
      {workflowMode && (() => {
        const lastAnswer = [...(currentConversation?.messages ?? [])]
          .reverse()
          .find((m) => m.role === "assistant" && !!m.content?.trim());
        const isLive = lastAnswer?.id === "streaming-temp" && lastAnswer.content !== "Pensando...";
        return (
          <>
            <div className="work-read flex-1 min-w-0 min-h-0 flex flex-col rounded-[1.5rem] overflow-hidden animate-fade-in">
              <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-2.5 border-b border-border/40 bg-muted/30">
                <div className="min-w-0 flex items-center gap-2.5">
                  <span className={`h-2 w-2 rounded-full shrink-0 ${isLive ? "bg-primary animate-pulse" : "bg-muted-foreground/40"}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">Documento</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {currentConversation?.name || "Resposta mais recente do assistente"}
                    </p>
                  </div>
                </div>
                {lastAnswer && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        copyTextWithToast(visibleContent(lastAnswer.content).replace(/\*\*/g, "").toUpperCase(), {
                          title: "Texto em caixa alta copiado",
                          description: "Documento pronto para colar no prontuário.",
                        })
                      }
                      title="Copiar tudo em MAIÚSCULAS"
                    >
                      <FileUp className="h-4 w-4" />
                      <span className="ml-2">Maiúscula</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        copyTextWithToast(visibleContent(lastAnswer.content).replace(/\*\*/g, ""), {
                          title: "Texto copiado",
                          description: "Documento pronto para colar no prontuário.",
                        })
                      }
                    >
                      <Copy className="h-4 w-4" />
                      <span className="ml-2">Copiar tudo</span>
                    </Button>
                  </div>
                )}
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-6">
                {lastAnswer ? (
                  <StructuredResponse content={visibleContent(lastAnswer.content)} size="reading"  className="mx-auto" />
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground gap-2">
                    <LayoutPanelLeft className="h-8 w-8 opacity-30" />
                    <p className="text-sm max-w-sm">
                      Envie o caso na coluna ao lado. A resposta aparece aqui em formato documento, pronta para leitura e cópia.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <aside className="hidden xl:flex w-56 shrink-0 flex-col glass gap-2 rounded-[1.5rem] p-3">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground px-1">Estação de trabalho</p>
              <Button variant="outline" size="sm" className="justify-start" onClick={createNewConversation}>
                <Plus className="h-4 w-4" />
                <span className="ml-2">Nova conversa</span>
              </Button>
              <Button variant="outline" size="sm" className="justify-start" onClick={() => setHistoryOpen(true)}>
                <History className="h-4 w-4" />
                <span className="ml-2">Histórico</span>
              </Button>
              {lastAnswer && (
                <Button variant="outline" size="sm" className="justify-start" onClick={() => setReadingMessage(lastAnswer)}>
                  <Expand className="h-4 w-4" />
                  <span className="ml-2">Leitura ampliada</span>
                </Button>
              )}
              <div className="mt-auto space-y-2">
                {selectedCaseId && (
                  <p className="text-[11px] text-muted-foreground px-1 leading-relaxed">
                    Caso vinculado: {cases.find((c) => c.id === selectedCaseId)?.title || "selecionado"}
                  </p>
                )}
                <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => setWorkflowMode(false)}>
                  <Shrink className="h-4 w-4" />
                  <span className="ml-2">Sair do Workflow</span>
                </Button>
              </div>
            </aside>
          </>
        );
      })()}
      </div>
      </>

      {/* Painel lateral de sugestões para o caso (Clínicus) */}
      <CaseSuggestionsPanel
        open={suggestionsOpen}
        onOpenChange={setSuggestionsOpen}
        content={suggestionsContent}
        loading={suggestionsLoading}
        onAsk={(question) => {
          setMessage(question);
          setTimeout(() => textareaRef.current?.focus(), 60);
        }}
      />

      {/* Reading dialog: per-message expanded view */}
      <Dialog open={!!readingMessage} onOpenChange={(o) => !o && setReadingMessage(null)}>
        <DialogContent className="max-w-[min(1200px,96vw)] w-[96vw] h-[92vh] sm:h-[92vh] flex flex-col p-4 md:p-6 gap-3">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" />
              Leitura ampliada
            </DialogTitle>
          </DialogHeader>
          {readingMessage && (
            <>
              <div className="flex-1 min-h-0 overflow-y-auto pr-2 rounded-lg bg-muted/30 p-4 md:p-6">
                <StructuredResponse content={visibleContent(readingMessage.content)} size="reading"  className="mx-auto" />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    copyTextWithToast(visibleContent(readingMessage.content).toUpperCase(), {
                      description: "Texto em caixa alta copiado!",
                    })
                  }
                  className="gap-1.5"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  Maiúscula
                </Button>
                <Button
                  size="sm"
                  onClick={() => copyToClipboard(visibleContent(readingMessage.content), readingMessage.id)}
                  className="gap-1.5"
                >
                  {copiedMessageId === readingMessage.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  Copiar
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
