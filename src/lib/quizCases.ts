import { Compass, FlaskConical, MessagesSquare, Pill, ScanLine, Stethoscope, type LucideIcon } from "lucide-react";

/**
 * Exemplos do quiz "O que mais toma o seu tempo?". Tudo fictício e escrito à mão: a saída só pode usar o que está
 * na entrada, e o que falta vai em "Para você conferir". Mudou conteúdo clínico, peça revisão do Artur.
 */
export interface QuizCase {
  id: string;
  task: string;
  icon: LucideIcon;
  assistant: string;
  given: string;
  raw?: string;
  image?: { src: string; alt: string; credit: string };
  got: string;
  out: { title: string; text: string | string[] }[];
  check?: string;
}

export const QUIZ_CASES: QuizCase[] = [
  {
    id: "anamnese", task: "Organizar a anamnese", icon: Stethoscope, assistant: "Clínicus",
    given: "Você cola do jeito que anotou",
    raw: "homem 58a pedreiro has dm2 fuma 1 maço/dia ha 30 anos. dor no peito ontem 22h carregando peso, aperto, foi pro braço esq, uns 20 min, passou qdo parou. hj 6h acordou com a dor de novo mais forte 8/10 suando frio nausea vomitou 1x nao melhorou c dipirona. faz 2 meses ja cansava na ladeira e dava um aperto q passava parando. nega febre tosse desmaio. losartana 50 2x metformina 850 2x mas esquece. pai infartou aos 52. sem alergia. pa 160x95 fc 98 fr 20 sat 95 aa. rcr 2t s/ sopro, mv+ s/ ra, sem edema",
    got: "E recebe pronta para o prontuário",
    out: [
      { title: "Queixa principal", text: "Dor no peito desde a noite anterior." },
      { title: "História da doença atual", text: "Homem, 58 anos, pedreiro, hipertenso, diabético tipo 2 e tabagista. Há cerca de 2 meses apresenta cansaço e desconforto torácico em aperto ao subir ladeiras, com alívio ao repouso. Na noite anterior, às 22h, enquanto carregava peso, teve dor torácica em aperto, irradiada para o braço esquerdo, com duração de cerca de 20 minutos e melhora ao repouso. Às 6h de hoje acordou com recorrência da dor, mais intensa (8/10), acompanhada de sudorese fria, náuseas e um episódio de vômito, sem melhora com dipirona. Nega febre, tosse e síncope." },
      { title: "Antecedentes", text: "HAS e DM2. Tabagismo de 30 maços-ano. Pai com infarto aos 52 anos. Nega alergias." },
      { title: "Medicações em uso", text: "Losartana 50 mg e metformina 850 mg, ambas 2 vezes ao dia, com uso irregular." },
      { title: "Exame físico", text: "PA 160x95 mmHg, FC 98 bpm, FR 20 irpm, SpO₂ 95% em ar ambiente. Ritmo cardíaco regular em 2 tempos, sem sopros. Murmúrio vesicular presente, sem ruídos adventícios. Sem edema." },
    ],
    check: "Duração da dor desta manhã e resultado do ECG não foram informados.",
  },
  {
    id: "exames", task: "Resumir exames", icon: FlaskConical, assistant: "Examinus",
    given: "Você cola, anexa o PDF ou tira foto",
    raw: "HEMOGLOBINA 12,8 HEMATOCRITO 38 LEUCOCITOS 11.200 PLAQUETAS 245.000 SODIO 137 POTASSIO 5,4 UREIA 62 CREATININA 1,7 GLICOSE 268 PCR 8 TGO 52 TGP 31 TROPONINA T US 07:10 48 ng/L TROPONINA T US 08:15 310 ng/L (VR < 14) ECG: ritmo sinusal, FC 96, infradesnivelamento do segmento ST de V4 a V6",
    got: "E recebe o que importa primeiro",
    out: [
      { title: "Alterados", text: ["Troponina T: 48, depois 310 ng/L em cerca de 1 hora (referência abaixo de 14)", "Creatinina 1,7 e ureia 62", "Potássio 5,4", "Glicose 268", "ECG: infra de ST de V4 a V6"] },
      { title: "Impressão", text: "Troponina em ascensão, compatível com lesão miocárdica aguda. Com dor típica e infra de ST, sugere síndrome coronariana aguda sem supra. Há alteração de função renal e potássio elevado, que pesam na escolha de medicações e no uso de contraste." },
      { title: "Linha para a evolução", text: "Hb 12,8 | Ht 38 | Leuco 11.200 | Plaq 245 mil | Na 137 | K 5,4 | Ur 62 | Cr 1,7 | Gli 268 | PCR 8 | TGO 52 | TGP 31 | TnT 48 > 310" },
    ],
    check: "Creatinina anterior não informada: não dá para dizer se a alteração é nova.",
  },
  {
    id: "raio-x", task: "Interpretar um raio-x", icon: ScanLine, assistant: "Examinus",
    given: "Você envia a imagem",
    image: { src: "/exemplos-raio-x.webp", alt: "Radiografia de tórax com opacidades nos dois pulmões", credit: "Imagem anônima: Hannover Medical School, COVID-19 Image Repository, CC BY 3.0. Corte e contraste ajustados." },
    got: "E recebe uma segunda leitura",
    out: [
      { title: "Técnica", text: "Radiografia de tórax em PA. Campo adequado para avaliação dos pulmões." },
      { title: "Achados", text: ["Opacidades mal definidas nos dois pulmões, em campos médios e inferiores, com predomínio periférico", "Seios costofrênicos livres", "Sem sinais evidentes de pneumotórax", "Área radiolucente atrás do coração, acima da cúpula esquerda"] },
      { title: "Impressão", text: "Opacidades bilaterais que sugerem processo inflamatório ou infeccioso, inclusive viral. A área retrocardíaca pode corresponder a hérnia de hiato: a incidência em perfil ajuda a esclarecer." },
      { title: "Confiança", text: "Moderada. Contexto clínico não informado." },
    ],
    check: "É apoio à sua leitura e não substitui o laudo do radiologista.",
  },
  {
    id: "prescricao", task: "Consultar uma prescrição", icon: Pill, assistant: "Prescriptus",
    given: "Você pergunta como perguntaria a um colega",
    raw: "pneumonia comunitária, adulto, vai internar na enfermaria, sem alergia, rim normal. quais opções de antibiótico?",
    got: "E recebe modelos para comparar",
    out: [
      { title: "Opção 1", text: "Ceftriaxona 1 a 2 g IV, 1 vez ao dia, com azitromicina 500 mg, 1 vez ao dia." },
      { title: "Opção 2", text: "Ampicilina-sulbactam 1,5 a 3 g IV, de 6 em 6 horas, com azitromicina 500 mg, 1 vez ao dia." },
      { title: "Opção 3", text: "Levofloxacino 750 mg, 1 vez ao dia, isolado." },
      { title: "Antes de prescrever", text: ["Azitromicina e levofloxacino prolongam o QT: confira ECG, eletrólitos e outras medicações", "Levofloxacino exige ajuste se a função renal cair", "Reavalie a duração conforme a melhora clínica"] },
      { title: "Referência", text: "ATS/IDSA 2019, pneumonia comunitária sem critérios de gravidade." },
    ],
    check: "Risco para MRSA ou Pseudomonas e o protocolo do seu hospital mudam a escolha.",
  },
  {
    id: "parecer", task: "Escrever um parecer", icon: MessagesSquare, assistant: "Mediscuss",
    given: "Você conta o caso em duas linhas",
    raw: "58a has dm2 tabagista, dor no peito desde ontem, hj 6h pior com sudorese. tropo 48 > 310, infra v4-v6. cr 1,7 k 5,4. fiz aas 300. pa 160x95 fc 98 sat 95 aa. pedir parecer da cardio, quero saber do cate por causa do rim",
    got: "E recebe o pedido pronto para enviar",
    out: [
      { title: "Solicitação de parecer: Cardiologia", text: "Homem, 58 anos, hipertenso, diabético tipo 2 e tabagista, com dor torácica iniciada ontem e recorrência às 6h de hoje, mais intensa e com sudorese." },
      { title: "Dados relevantes", text: ["ECG: infra de ST de V4 a V6", "Troponina: 48, depois 310", "Creatinina 1,7 e potássio 5,4", "PA 160x95, FC 98, SpO₂ 95% em ar ambiente"] },
      { title: "Hipótese e conduta até aqui", text: "Síndrome coronariana aguda sem supra de ST. Administrado AAS 300 mg." },
      { title: "Pergunta ao especialista", text: "Solicito avaliação quanto à indicação e ao momento da estratificação invasiva, considerando a alteração de função renal, e orientação sobre a terapia antitrombótica." },
    ],
    check: "Creatinina anterior e dor no momento do pedido não foram informadas.",
  },
  {
    id: "alta", task: "Orientar a alta", icon: Compass, assistant: "Orientus",
    given: "Você diz a conduta",
    raw: "alta pneumonia. amoxi-clav 875/125 12/12h por mais 3 dias. hidratar, repouso. volta no posto em 1 semana",
    got: "E o paciente recebe em linguagem simples",
    out: [
      { title: "O que você teve", text: "Uma infecção no pulmão, chamada pneumonia. Você melhorou e vai terminar o tratamento em casa." },
      { title: "Como tomar o remédio", text: "Amoxicilina com clavulanato 875/125 mg: 1 comprimido de 12 em 12 horas, por mais 3 dias. Tome até o último dia, mesmo se já estiver bem." },
      { title: "Em casa", text: "Beba bastante água e descanse. Volte às atividades aos poucos." },
      { title: "Volte ao pronto-socorro se tiver", text: ["Falta de ar ou dor forte no peito", "Febre que volta ou não passa", "Confusão, sonolência ou desmaio", "Lábios ou dedos arroxeados", "Sangue no catarro"] },
      { title: "Retorno", text: "Vá ao posto de saúde em 1 semana e leve este papel." },
    ],
    check: "Alergias e restrição de líquidos não foram informadas.",
  },
];
