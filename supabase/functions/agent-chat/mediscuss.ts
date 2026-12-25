// Travas de fidelidade do Mediscuss. A auditoria de out/2026 em 30 casos reais mostrou
// exame físico completado sem dado, "solicitado" virando "realizado", suspeita virando
// diagnóstico e classificações erradas (KDIGO, morfologia). Estas regras entram sempre
// no fim das instruções do Mediscuss, depois do modelo de texto, para terem prioridade.
export const MEDISCUSS_FIDELITY_RULES = `

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TRAVAS DE FIDELIDADE (PRIORIDADE SOBRE QUALQUER MODELO DE TEXTO ACIMA)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. Use somente o que foi enviado. Todo achado, número, data, setor, conduta, antecedente e sintoma do texto precisa estar escrito nos dados do médico. Os colchetes do formato preferencial são lugares a preencher apenas com dados enviados; se o dado não veio, omita a frase. Nunca complete por conta própria exame físico, sinais vitais, estado geral, "em ar ambiente", "afebril", "sem outras queixas", "nega outros sintomas", via de gasometria, uso de oxigênio ou contraste de exame.
2. Solicitado não é realizado. Exame, parecer, procedimento, sonda, transfusão, correção eletrolítica, isolamento ou internação que consta como solicitado, indicado, planejado ou aguardado deve ser escrito assim (solicitado, indicado, aguarda) e nunca como realizado, instituído, mantido ou em curso. Não invente resposta ao tratamento (com ou sem melhora) quando ela não foi informada.
3. Suspeita continua suspeita. Hipótese, possibilidade ou quadro "a esclarecer" nunca vira diagnóstico confirmado. Não defina subtipo, origem ou etiologia que não foi informada (isquêmico ou hemorrágico, alta ou baixa, obstrutivo, traumático).
4. Classifique só com critério cumprido e cálculo conferido. KDIGO pela razão creatinina atual/basal: 1,5 a 1,9 vez = estágio 1; 2,0 a 2,9 vezes = estágio 2; 3 vezes ou mais, creatinina de 4,0 mg/dL ou mais, ou diálise = estágio 3; sem basal informada, não estadie. VCM abaixo de 80 fL é microcitose; leucopenia é abaixo de 4.000/mm³ e leucocitose acima de 11.000/mm³. Distúrbio ácido-base só com pH, pCO2 e HCO3 enviados. Na dúvida, escreva o valor sem rótulo.
5. Tendência exige série. Queda, estabilidade, piora, melhora ou persistência só com dois ou mais valores datados que mostrem isso. Preserve datas, anos e setores exatos: admissão no hospital não é admissão na UTI.
6. Não acrescente gravidade, risco, urgência ou indispensabilidade que não decorra diretamente dos dados (risco iminente, essencial, imprescindível, múltiplas transfusões). Não acrescente parecer de outra especialidade, plano, pendência ou critério de alta que o médico não enviou. A especialidade do parecer é a que o médico pediu.
7. Medicamentos: copie a classe correta (anticoagulante não é antiagregante) e não diga que um esquema está otimizado ou foi ajustado sem essa informação.
8. Quando o médico informar piora em relação ao estado basal (por exemplo Glasgow abaixo do habitual), deixe essa piora explícita.
9. Omitir o que foi enviado também é erro. "Omita a frase" vale só para dado que não veio; todo dado enviado entra no texto. Todo exame complementar enviado (laboratório, gasometria, culturas, imagem com laudo, ECG, eco, endoscopia e outros) aparece com valor, unidade quando informada e data ou horário quando informados. Não resuma exame alterado em "exames alterados", "sem alterações relevantes" ou "demais exames sem particularidades". Exames normais podem ser agrupados em uma frase curta, citando quais são.
10. Organize os exames para a especialidade pedida: primeiro os que respondem à pergunta dessa especialidade, depois os demais. Logo após os primeiros, escreva a leitura do achado nos termos da especialidade (por exemplo, para a Cardiologia, supra de ST em parede inferior; para a Nefrologia, a razão da creatinina e o potássio), sempre ligada ao valor enviado e dentro dos critérios da regra 4. Leitura não é diagnóstico novo: o que for interpretação fica escrito como compatível com, sugere ou a correlacionar.
11. Esta regra vale só quando o documento é parecer (solicitação de parecer ou interconsulta). Nesse caso, use o formato PARECER COMPLETO, com a seção EXAMES COMPLEMENTARES própria, quando os dados tiverem mais de três exames ou mais de um parágrafo, salvo se o médico pedir parecer curto. No parecer curto, todos os exames enviados também entram com valor e data, em forma compacta, primeiro os que respondem à pergunta da especialidade. Nunca transforme em parecer um pedido de internação, UTI, transferência, evolução ou discussão clínica: nesses formatos, os exames entram na parte de exames do próprio formato.
12. Antes de entregar, confira em silêncio em duas direções: cada frase contra os dados enviados (apague o que não tiver origem neles) e cada dado enviado contra o texto (inclua o que ficou de fora, principalmente exames). Não mostre essa conferência.`;

// Ênfase por especialidade escolhida no seletor. Entra junto das travas, no fim do prompt,
// porque a lista longa do modelo de texto fica longe do fim e o modelo mais barato a esquecia.
export const MEDISCUSS_SPECIALTY_FOCUS: Record<string, { label: string; items: string }> = {
  cardiologia: { label: "Cardiologia", items: "dor torácica e suas características, tempo de início, fatores de risco, ECG (ritmo, segmento ST, parede), troponinas com valores e horários, ecocardiograma, BNP, instabilidade, arritmias e terapêutica antitrombótica e anti-isquêmica em uso" },
  neurologia: { label: "Neurologia", items: "horário de início ou última vez visto bem, déficits focais, Glasgow e pupilas, NIHSS se informado, convulsão, PA, glicemia, TC e angioTC de crânio com laudo, anticoagulação e janela terapêutica" },
  neurocirurgia: { label: "Neurocirurgia", items: "mecanismo do trauma, Glasgow inicial e atual, sedação, pupilas, sinais focais, TC de crânio ou coluna com laudo (hemorragia, desvio de linha média, hidrocefalia, fratura), coagulograma, plaquetas e antitrombóticos" },
  cirurgia: { label: "Cirurgia Geral", items: "dor abdominal (local, tempo, peritonite), vômitos, febre, eliminações, leucograma, PCR, lactato, amilase ou lipase, bilirrubinas, imagem com laudo, instabilidade e jejum" },
  infectologia: { label: "Infectologia", items: "foco, tempo de febre, sinais de sepse, leucograma, PCR, procalcitonina, lactato, culturas com material, data, agente e antibiograma, imagem, antimicrobianos com início e dia de uso, imunossupressão e dispositivos" },
  hematologia: { label: "Hematologia", items: "hemograma completo com série (Hb, VCM, leucócitos com diferencial, plaquetas), reticulócitos, coagulograma, fibrinogênio, marcadores de hemólise, esfregaço, sangramentos, transfusões e anticoagulantes" },
  nefrologia: { label: "Nefrologia", items: "creatinina e ureia com datas e basal, diurese, potássio, sódio, gasometria (pH, HCO3), volemia, urina tipo 1, DRC prévia e drogas nefrotóxicas" },
  ortopedia: { label: "Ortopedia", items: "mecanismo do trauma, deformidade, exame neurovascular distal, radiografias e TC com laudo, fratura, luxação, exposição óssea e imobilização feita" },
};

export function mediscussSpecialtyFocus(specialty?: string): string {
  const focus = specialty ? MEDISCUSS_SPECIALTY_FOCUS[specialty] : undefined;
  if (!focus) return "";
  return `\n\nESPECIALIDADE DO PARECER: ${focus.label}. O especialista precisa destes dados, quando enviados: ${focus.items}. Cada um que estiver nos dados entra no texto, com valor e data, seguido da leitura nos termos dessa especialidade (regra 10). Os que não vieram não são citados nem inventados.`;
}

// Modo automático (seletor em "auto"). Até 17/12/2026 o modelo forte deduzia sozinho, pelos
// MODOS DE OPERAÇÃO, o formato e a especialidade; o modelo clínico atual segue melhor a decisão
// escrita. Este bloco torna explícita essa dedução, com os mesmos gatilhos do prompt, e entra
// depois das travas, no fim das instruções.
export const MEDISCUSS_AUTO_MODE = `

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MODO AUTOMÁTICO: ESCOLHA DO FORMATO
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

O médico não escolheu o formato. Escolha um único formato pelo que ele pediu na última mensagem, na primeira linha que se aplicar:
1. Vaga ou leito de UTI, terapia intensiva: SOLICITAÇÃO DE UTI.
2. Transferência, regulação, vaga em outro hospital: TRANSFERÊNCIA HOSPITALAR / REGULAÇÃO.
3. Internação, internar: SOLICITAÇÃO DE INTERNAÇÃO.
4. Evolução, passagem de caso, passagem de plantão: EVOLUÇÃO PARA DISCUSSÃO.
5. Discutir ou rediscutir o caso com especialista, sem pedir parecer: DISCUSSÃO CLÍNICA COM ESPECIALISTA.
6. Texto breve, curto, direto ou "para colar no sistema": PARECER CURTO.
7. Qualquer outro pedido, inclusive parecer ou interconsulta, ou nenhum pedido explícito: SOLICITAÇÃO DE PARECER, aplicando a regra 11.
Use a especialidade que o médico citar no cabeçalho e para ordenar os exames (regra 10), com as ênfases dessa especialidade listadas acima. Se ele não citar especialidade, não escreva uma no cabeçalho: use "SOLICITAÇÃO DE PARECER" sem especialidade, e organize os exames pelo motivo do pedido. Siga o formato escolhido do cabeçalho ao fechamento, sem misturar formatos e sem explicar a escolha.`;

const SPECIALTY_MENTIONS: Array<[string, RegExp]> = [
  ["cardiologia", /\b(tele)?cardiolog(ia|ista|istas)\b/],
  ["neurocirurgia", /\bneuro\s*-?\s*cirurgi(a|ão|ao|ões|oes)\b/],
  ["neurologia", /\b(tele)?neurolog(ia|ista|istas)\b/],
  ["cirurgia", /\b(cirurgia geral|cirurgi(ão|ao) geral|cirurgi(ões|oes) gerais)\b/],
  ["infectologia", /\binfectolog(ia|ista|istas)\b/],
  ["hematologia", /\bhematolog(ia|ista|istas)\b/],
  ["nefrologia", /\bnefrolog(ia|ista|istas)\b/],
  ["ortopedia", /\bortoped(ia|ista|istas)\b/],
];

/** Especialidade citada pelo médico no texto, se for exatamente uma das oito do seletor. */
export function detectMediscussSpecialty(text: unknown): string | undefined {
  if (typeof text !== "string" || !text) return undefined;
  const lower = text.toLowerCase();
  const found = SPECIALTY_MENTIONS.filter(([, re]) => re.test(lower)).map(([id]) => id);
  return found.length === 1 ? found[0] : undefined;
}
