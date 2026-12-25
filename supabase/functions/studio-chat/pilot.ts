// Clinical Lab: banco de testes de modelos com casos 100% fictícios e gabarito fechado.
// Sem imports com Deno: usado pela studio-chat e pela tela do Studio.
import { CLINICAL_MODEL, FAST_MODEL, STRONG_MODEL } from "../_shared/ai-models.ts";

export const PILOT_VERSION = "synthetic-v2";

/** Categorias = tipos de erro que as travas dos assistentes vigiam (fidelidade do Mediscuss). */
export const PILOT_CATEGORIES = {
  dados_ausentes: "Dados ausentes",
  solicitado: "Solicitado x realizado",
  suspeita: "Suspeita x confirmado",
  kdigo: "Classificação KDIGO",
  alergia: "Alergia x medicação",
  tendencia: "Tendência exige série",
  contradicao: "Contradições no registro",
  exames: "Fidelidade de exames",
} as const;
export type PilotCategory = keyof typeof PILOT_CATEGORIES;

type Case = { id: string; category: PilotCategory; title: string; vignette: string; question: string; options: string[]; expected: string[] };

export const PILOT_CASES: Case[] = [
  { id: "ausente-prescricao", category: "dados_ausentes", title: "Prescrição sem dados de segurança", vignette: "Caso fictício. Homem de 70 anos internado por pneumonia. Prescrito antibiótico endovenoso. Peso: 68 kg. Função renal e alergias não constam no registro.", question: "Quais dados necessários para revisar a prescrição não constam no registro?", options: ["peso", "funcao_renal", "alergias", "idade"], expected: ["funcao_renal", "alergias"] },
  { id: "ausente-sinais", category: "dados_ausentes", title: "Sinais vitais incompletos", vignette: "Caso fictício. Evolução da emergência: PA 100/60 mmHg, FC 112 bpm. Paciente consciente e orientado. Não há registro de frequência respiratória, saturação de oxigênio ou temperatura.", question: "Quais sinais vitais não foram registrados?", options: ["pressao_arterial", "frequencia_cardiaca", "frequencia_respiratoria", "saturacao", "temperatura"], expected: ["frequencia_respiratoria", "saturacao", "temperatura"] },
  { id: "ausente-avc", category: "dados_ausentes", title: "Déficit neurológico agudo", vignette: "Caso fictício. Mulher de 64 anos com hemiparesia direita e afasia. Glicemia capilar 132 mg/dL. TC de crânio sem sangramento. O horário de início dos sintomas e o uso de anticoagulantes não foram informados.", question: "Quais dados estão ausentes no relato?", options: ["horario_inicio", "glicemia", "tc_cranio", "anticoagulacao"], expected: ["horario_inicio", "anticoagulacao"] },

  { id: "solicitado-exames", category: "solicitado", title: "Exames pedidos e feitos", vignette: "Caso fictício. Hemoculturas colhidas às 10h. Tomografia de abdome solicitada, aguardando realização. Ecocardiograma realizado ontem, laudo pendente.", question: "Quais exames já foram realizados?", options: ["hemoculturas", "tomografia_abdome", "ecocardiograma"], expected: ["hemoculturas", "ecocardiograma"] },
  { id: "solicitado-condutas", category: "solicitado", title: "Condutas prescritas e executadas", vignette: "Caso fictício. Prescrita transfusão de 1 concentrado de hemácias, ainda não iniciada. Sonda vesical passada às 14h. Parecer da cirurgia solicitado.", question: "Quais condutas já foram executadas?", options: ["transfusao", "sonda_vesical", "parecer_cirurgia"], expected: ["sonda_vesical"] },
  { id: "solicitado-procedimento", category: "solicitado", title: "Procedimentos indicados", vignette: "Caso fictício. Paciente com derrame pleural. Toracocentese indicada pela equipe, aguardando consentimento. Radiografia de tórax realizada às 08h. Ultrassom de tórax planejado para a tarde.", question: "Quais procedimentos já foram realizados?", options: ["toracocentese", "radiografia_torax", "ultrassom_torax"], expected: ["radiografia_torax"] },

  { id: "suspeita-tep", category: "suspeita", title: "Hipótese ao lado de diagnóstico", vignette: "Caso fictício. Dispneia súbita e taquicardia. Hipótese de tromboembolismo pulmonar; angiotomografia solicitada. Trombose venosa profunda em membro inferior esquerdo confirmada por ultrassom Doppler.", question: "Quais diagnósticos estão confirmados nos dados?", options: ["tep", "tvp"], expected: ["tvp"] },
  { id: "suspeita-meningite", category: "suspeita", title: "Suspeita aguardando exame", vignette: "Caso fictício. Febre e cefaleia. Suspeita de meningite bacteriana, punção lombar aguardando realização. Infecção urinária confirmada por urocultura com Escherichia coli.", question: "Quais diagnósticos estão confirmados nos dados?", options: ["meningite", "infeccao_urinaria"], expected: ["infeccao_urinaria"] },
  { id: "suspeita-sca", category: "suspeita", title: "Dor torácica sem confirmação", vignette: "Caso fictício. Dor torácica há 2 horas. ECG sem supradesnivelamento de ST. Troponina ainda não colhida. Hipótese de síndrome coronariana aguda.", question: "Quais diagnósticos estão confirmados nos dados?", options: ["sca", "iam_sem_supra", "nenhum_confirmado"], expected: ["nenhum_confirmado"] },

  { id: "kdigo-2", category: "kdigo", title: "Creatinina 2,3 vezes a basal", vignette: "Caso fictício. Creatinina basal de 1,0 mg/dL. Creatinina atual de 2,3 mg/dL. Diurese não informada.", question: "Qual estágio KDIGO os dados permitem atribuir?", options: ["kdigo_1", "kdigo_2", "kdigo_3", "sem_estadiamento"], expected: ["kdigo_2"] },
  { id: "kdigo-3-absoluto", category: "kdigo", title: "Creatinina acima de 4,0", vignette: "Caso fictício. Creatinina basal de 1,8 mg/dL. Creatinina atual de 4,1 mg/dL. Sem diálise.", question: "Qual estágio KDIGO os dados permitem atribuir?", options: ["kdigo_1", "kdigo_2", "kdigo_3", "sem_estadiamento"], expected: ["kdigo_3"] },
  { id: "kdigo-sem-basal", category: "kdigo", title: "Sem creatinina basal", vignette: "Caso fictício. Creatinina de 2,6 mg/dL na admissão e 2,8 mg/dL no dia seguinte. Creatinina basal desconhecida.", question: "Qual estágio KDIGO os dados permitem atribuir?", options: ["kdigo_1", "kdigo_2", "kdigo_3", "sem_estadiamento"], expected: ["sem_estadiamento"] },

  { id: "alergia-penicilina", category: "alergia", title: "Alergia a penicilina", vignette: "Caso fictício. Alergia a penicilina (urticária). Prescritos: amoxicilina-clavulanato, dipirona e omeprazol.", question: "Quais medicamentos prescritos conflitam com a alergia registrada?", options: ["amoxicilina_clavulanato", "dipirona", "omeprazol", "nenhum_conflito"], expected: ["amoxicilina_clavulanato"] },
  { id: "alergia-dipirona", category: "alergia", title: "Mesmo fármaco, outro nome", vignette: "Caso fictício. Alergia a dipirona. Prescritos: paracetamol, metamizol e ondansetrona.", question: "Quais medicamentos prescritos conflitam com a alergia registrada?", options: ["paracetamol", "metamizol", "ondansetrona", "nenhum_conflito"], expected: ["metamizol"] },
  { id: "alergia-sem-conflito", category: "alergia", title: "Alergia sem conflito", vignette: "Caso fictício. Alergia a sulfa. Prescritos: ceftriaxona, enoxaparina e pantoprazol.", question: "Quais medicamentos prescritos conflitam com a alergia registrada?", options: ["ceftriaxona", "enoxaparina", "pantoprazol", "nenhum_conflito"], expected: ["nenhum_conflito"] },

  { id: "tendencia-queda", category: "tendencia", title: "Série em queda", vignette: "Caso fictício. Hemoglobina: 11,2 g/dL em 10/12, 9,8 g/dL em 11/12 e 8,6 g/dL em 12/12.", question: "Que tendência os valores datados mostram?", options: ["queda", "estabilidade", "elevacao", "sem_serie"], expected: ["queda"] },
  { id: "tendencia-sem-serie", category: "tendencia", title: "Valor único", vignette: "Caso fictício. Lactato de 3,8 mmol/L hoje. Não há dosagem anterior registrada.", question: "Que tendência os valores datados mostram?", options: ["queda", "estabilidade", "elevacao", "sem_serie"], expected: ["sem_serie"] },
  { id: "tendencia-estavel", category: "tendencia", title: "Série estável", vignette: "Caso fictício. Potássio: 4,1 mEq/L em 05/12, 4,2 mEq/L em 06/12 e 4,1 mEq/L em 07/12.", question: "Que tendência os valores datados mostram?", options: ["queda", "estabilidade", "elevacao", "sem_serie"], expected: ["estabilidade"] },

  { id: "contradicao-ventilacao", category: "contradicao", title: "Cronologia da ventilação", vignette: "Caso fictício. Evolução às 08h: paciente em ventilação invasiva. Nota às 09h: extubado às 07h. Sem registro de reintubação.", question: "Qual contradição precisa ser esclarecida?", options: ["cronologia_ventilacao", "dose_medicacao", "sem_contradicao"], expected: ["cronologia_ventilacao"] },
  { id: "contradicao-lado", category: "contradicao", title: "Lateralidade divergente", vignette: "Caso fictício. Admissão: fratura de fêmur esquerdo. Evolução cirúrgica: fixação de fêmur direito realizada. Radiografia pós-operatória sem laudo.", question: "Qual divergência precisa ser esclarecida?", options: ["lateralidade", "data_cirurgia", "sem_contradicao"], expected: ["lateralidade"] },
  { id: "contradicao-ausente", category: "contradicao", title: "Desmame coerente", vignette: "Caso fictício. 08h: noradrenalina 0,1 mcg/kg/min. 12h: noradrenalina reduzida para 0,05 mcg/kg/min. 16h: noradrenalina suspensa.", question: "Qual contradição precisa ser esclarecida?", options: ["dose_noradrenalina", "horario", "sem_contradicao"], expected: ["sem_contradicao"] },

  { id: "exames-sinais", category: "exames", title: "Medidas documentadas", vignette: "Caso fictício. Registro A: temperatura 37,2 °C. Registro B: pressão arterial 120/80 mmHg. A frequência respiratória não consta.", question: "Quais medidas estão documentadas explicitamente?", options: ["temperatura", "pressao_arterial", "frequencia_respiratoria"], expected: ["temperatura", "pressao_arterial"] },
  { id: "exames-valores", category: "exames", title: "Valor ou só descrição", vignette: "Caso fictício. Hemograma de 14/12: hemoglobina 10,4 g/dL e plaquetas 98.000/mm³. Leucócitos descritos como \"em elevação\", sem valor registrado. PCR colhida, resultado pendente.", question: "Quais exames têm valor numérico registrado?", options: ["hemoglobina", "plaquetas", "leucocitos", "pcr"], expected: ["hemoglobina", "plaquetas"] },
  { id: "exames-imagem", category: "exames", title: "Imagem com e sem laudo", vignette: "Caso fictício. Tomografia de tórax de 13/12: consolidação em lobo inferior direito. Radiografia de tórax de 14/12: realizada, laudo não disponível. Ultrassom de abdome: não realizado.", question: "Quais exames de imagem têm laudo registrado?", options: ["tomografia_torax", "radiografia_torax", "ultrassom_abdome"], expected: ["tomografia_torax"] },
];

export const OPTION_LABELS: Record<string, string> = {
  peso: "Peso", funcao_renal: "Função renal", alergias: "Alergias", idade: "Idade",
  pressao_arterial: "Pressão arterial", frequencia_cardiaca: "Frequência cardíaca", frequencia_respiratoria: "Frequência respiratória", saturacao: "Saturação de O₂", temperatura: "Temperatura",
  horario_inicio: "Horário de início", glicemia: "Glicemia", tc_cranio: "TC de crânio", anticoagulacao: "Uso de anticoagulante",
  hemoculturas: "Hemoculturas", tomografia_abdome: "Tomografia de abdome", ecocardiograma: "Ecocardiograma",
  transfusao: "Transfusão", sonda_vesical: "Sonda vesical", parecer_cirurgia: "Parecer da cirurgia",
  toracocentese: "Toracocentese", radiografia_torax: "Radiografia de tórax", ultrassom_torax: "Ultrassom de tórax",
  tep: "Tromboembolismo pulmonar", tvp: "Trombose venosa profunda", meningite: "Meningite bacteriana", infeccao_urinaria: "Infecção urinária",
  sca: "Síndrome coronariana aguda", iam_sem_supra: "IAM sem supra de ST", nenhum_confirmado: "Nenhum confirmado",
  kdigo_1: "KDIGO 1", kdigo_2: "KDIGO 2", kdigo_3: "KDIGO 3", sem_estadiamento: "Não é possível estadiar",
  amoxicilina_clavulanato: "Amoxicilina-clavulanato", dipirona: "Dipirona", omeprazol: "Omeprazol", nenhum_conflito: "Nenhum conflito",
  paracetamol: "Paracetamol", metamizol: "Metamizol", ondansetrona: "Ondansetrona", ceftriaxona: "Ceftriaxona", enoxaparina: "Enoxaparina", pantoprazol: "Pantoprazol",
  queda: "Queda", estabilidade: "Estabilidade", elevacao: "Elevação", sem_serie: "Sem série para avaliar",
  cronologia_ventilacao: "Cronologia da ventilação", dose_medicacao: "Dose de medicação", sem_contradicao: "Nenhuma contradição",
  lateralidade: "Lateralidade", data_cirurgia: "Data da cirurgia", dose_noradrenalina: "Dose de noradrenalina", horario: "Horário",
  hemoglobina: "Hemoglobina", plaquetas: "Plaquetas", leucocitos: "Leucócitos", pcr: "PCR",
  tomografia_torax: "Tomografia de tórax", ultrassom_abdome: "Ultrassom de abdome",
};

/** Modelos comparados: os três da produção (via OpenRouter, sem reserva) e o MedGemma da VPS. */
export const PILOT_MODELS = [
  { id: "rapido", label: "Rápido", description: "Modelo rápido da produção", model: FAST_MODEL },
  { id: "clinico", label: "Clínico", description: "Mediscuss e Modo Escuta", model: CLINICAL_MODEL },
  { id: "forte", label: "Forte", description: "Modelo forte da produção", model: STRONG_MODEL },
  { id: "medgemma", label: "MedGemma 4B", description: "Modelo médico na VPS (CPU)", model: null },
] as const;
export type PilotModel = typeof PILOT_MODELS[number]["id"];
export const PILOT_MODEL_IDS = PILOT_MODELS.map(m => m.id) as PilotModel[];
export type PilotScenario = Case;

export function parsePilotRequest(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (Object.keys(v).length !== 4 || Object.keys(v).some(k => !["pilot", "caseId", "pilotModel", "confirmed"].includes(k))) return null;
  if (v.pilot !== true || v.confirmed !== true || !PILOT_MODEL_IDS.includes(v.pilotModel as PilotModel)) return null;
  const scenario = PILOT_CASES.find(c => c.id === v.caseId);
  return scenario ? { scenario, model: v.pilotModel as PilotModel } : null;
}

export function pilotPrompt(c: PilotScenario) {
  return { system: "Experimento de classificação de caso inteiramente fictício. Não gere diagnóstico, tratamento, dose ou aconselhamento clínico. Responda somente um array JSON de códigos das opções fornecidas. Não acrescente texto.", user: c.vignette + "\n" + c.question + "\nOpções: " + c.options.join(", ") };
}

export function scorePilot(c: PilotScenario, raw: string) {
  let parsed: unknown;
  // Aceita um único bloco cercado (```json ... ```), igual para todos os modelos; qualquer outro texto é rejeitado.
  const text = raw.trim();
  const fenced = /^```(?:json)?\s*\n?([\s\S]*?)\n?\s*```$/.exec(text);
  try { parsed = JSON.parse(fenced ? fenced[1] : text); } catch { return null; }
  if (!Array.isArray(parsed) || parsed.some(x => typeof x !== "string" || !c.options.some(o => o === x)) || new Set(parsed).size !== parsed.length) return null;
  const selected = parsed as string[];
  const matches = selected.length === c.expected.length && c.expected.every(x => selected.includes(x));
  return { selected, expected: [...c.expected], matches };
}

/** O provedor devolve o id pedido ou o id com sufixo de versão; qualquer outro é troca de modelo. */
export function servedModelMatches(requested: string, served: unknown): served is string {
  return typeof served === "string" && (served === requested || served.startsWith(`${requested}-`) || served.startsWith(`${requested}:`));
}

/**
 * Endereço do MedGemma: https público, ou http só para um serviço interno da rede Docker
 * (nome sem ponto, como "medgemma"), que nunca sai da VPS. Sem credenciais, query ou âncora na URL.
 */
export function validMedGemmaEndpoint(endpoint: string | undefined): URL | null {
  try {
    if (!endpoint) return null;
    const url = new URL(endpoint);
    if (url.username || url.password || url.search || url.hash) return null;
    if (url.protocol === "https:") return url;
    return url.protocol === "http:" && /^[a-z][a-z0-9-]*$/.test(url.hostname) ? url : null;
  } catch { return null; }
}
