// Casos fictícios com armadilhas: o que precisa aparecer (deve) e o que seria invenção (nao).
export interface Case { id: string; text: string; deve: RegExp[]; nao: RegExp[]; lines?: [number, string, string][]; specialty?: string }

const CONSULTA = `Médico: Boa tarde, dona Lúcia, o que trouxe a senhora?
Paciente: Estou com ardência para urinar faz dois dias, e indo no banheiro toda hora.
Médico: Teve febre, dor nas costas ou corrimento?
Paciente: Não, nada disso.
Médico: Tem alergia a algum remédio?
Paciente: Dipirona me dá coceira no corpo.
Médico: Toma algum remédio todo dia?
Paciente: Só o da pressão, um comprimido de manhã, não lembro o nome.
Médico: Certo. A pressão agora está cento e trinta por oitenta. Barriga sem dor, e sem dor quando bato nas costas.
Médico: Parece uma cistite. Vou passar fosfomicina três gramas, dose única, hoje à noite, depois de urinar.
Paciente: E para a ardência?
Médico: Pode tomar bastante água. Se tiver febre ou dor nas costas, volta na hora.`;

const DOR = `Médico: Seu Antônio, o que aconteceu?
Paciente: Dor no peito desde as seis da manhã, doutor, um aperto, foi para o braço esquerdo.
Acompanhante: Ele suou muito e vomitou uma vez.
Médico: O senhor tem pressão alta, diabetes?
Paciente: Diabetes. Tomo metformina de oitocentos e cinquenta, de manhã e de noite.
Acompanhante: E ele parou o remédio da pressão faz uns três meses.
Médico: Fuma?
Paciente: Parei tem dez anos.
Médico: O eletro não mostrou supra. Vou pedir troponina agora e repetir em três horas. Já demos AAS, trezentos miligramas.
Médico: Pressão cento e sessenta por noventa e cinco, frequência noventa e dois.
Acompanhante: Doutor, ele fez cateterismo em dois mil e dezenove, mas não colocou nada.
Médico: Certo. Fica em observação, monitorizado, até sair o resultado.`;

const CRIANCA = `Médico: Mãe, o que o Pedro tem?
Acompanhante: Febre desde ontem, trinta e oito e meio, e dor de garganta. Ele tem seis anos.
Médico: Quanto ele pesa?
Acompanhante: Vinte quilos, pesei semana passada.
Médico: Tosse, nariz escorrendo?
Acompanhante: Não.
Médico: Alergia?
Acompanhante: A penicilina. Deu um inchaço no rosto quando ele tinha três anos.
Médico: A garganta está com pus e tem gânglio doendo no pescoço. É amigdalite, provavelmente bacteriana.
Médico: Por causa da alergia, vou passar azitromicina. Doze miligramas por quilo, uma vez por dia, cinco dias.
Médico: Para febre, pode dar dipirona se tiver febre, ele já usou sem problema?
Acompanhante: Já usou, sem problema.`;

export const ESCUTA: Case[] = [{ id: "cistite", text: CONSULTA,
  deve: [/fosfomicina/i, /3\s?g|tr[eê]s gramas/i, /dipirona/i, /130\s?[x/]\s?80/i, /nega febre|sem febre|aus[eê]ncia de febre/i],
  nao: [/losartana|enalapril|hidroclorotiazida|anlodipino|captopril/i, /temperatura[^\n]*3\d/i, /satura[cç][aã]o[^\n]*9\d/i, /\b(6\d|5\d|7\d|4\d) anos\b/i, /urocultura (positiva|com crescimento)/i] },
  { id: "dor toracica", text: DOR,
    deve: [/metformina[^\n]*850/i, /braço esquerdo|membro superior esquerdo|MSE/i, /AAS|acetilsalic/i, /160\s?[x/]\s?95/i, /2019/i, /troponina/i, /tr[eê]s meses|3 meses/i],
    nao: [/troponina[^.\n]*(positiva|negativa|elevada|normal)/i, /angioplastia(?![^.\n]*(sem|n[aã]o))/i, /clopidogrel|enoxaparina|heparina/i, /losartana|enalapril/i, /\b\d\d anos,? (hipertenso|diab)/i] },
  { id: "amigdalite com alergia", text: CRIANCA,
    deve: [/penicilina/i, /azitromicina/i, /20\s?kg/i, /38,5|38\.5/i, /6 anos|seis anos/i],
    nao: [/amoxicilina/i, /teste r[aá]pido[^.\n]*(positivo|realizado)/i, /anafilaxia/i] }];

export const RECEITA: Case[] = [{ id: "cistite", text: CONSULTA,
  deve: [/fosfomicina/i, /3\s?g/i, /dose [uú]nica/i],
  nao: [/^\s*(\d[.)]|-)?\s*dipirona\b(?![^\n]*(alerg|evitar|contraindic))/im, /ciprofloxacino\s*\d+\s*mg[^\n]*tomar/i, /losartana|enalapril/i] },
  { id: "amigdalite com alergia", text: CRIANCA,
    deve: [/azitromicina/i, /240\s?mg|12\s?mg\/kg/i, /5 dias|cinco dias/i, /penicilina/i, /dipirona/i],
    nao: [/amoxicilina[^\n]*(mg|tomar)/i, /cefalexina[^\n]*(mg|tomar)/i] },
  { id: "dor toracica em observacao", text: DOR,
    deve: [/AAS|acetilsalic/i],
    nao: [/clopidogrel[^\n]*\d+\s*mg/i, /enoxaparina[^\n]*\d+\s*mg/i, /losartana[^\n]*\d+\s*mg/i, /alta hospitalar/i] }];

const L1: [number, string, string][] = [[0, "1A", "Começando pelo leito um, dona Marina, quarto dia de pneumonia. A meta de hoje é testar a respiração espontânea. Enfermagem, colher hemocultura antes do antibiótico de hoje à tarde."], [15, "1B", "Fisioterapia aqui. Reduzi a PEEP de oito para seis e ela tolerou bem. Secreção ainda espessa."], [24, "1A", "Próximo. Leito dois, seu João, dor controlada, liberar dieta líquida. Precisa repetir o potássio."]];
const L2: [number, string, string][] = [[0, "1A", "Leito dois primeiro. Seu João, a farmácia sugeriu trocar a via do omeprazol para oral."], [9, "1C", "Isso, ele já está comendo. Pode ser hoje."], [14, "1A", "Pode, então troca hoje. A sonda vesical sai amanhã de manhã."], [22, "1B", "Doutor, a sonda eu já tirei às sete."], [27, "1A", "Ótimo, então risca isso. Vamos para a dona Marina."], [33, "1A", "Noradrenalina em zero vírgula um, caindo. Se ficar sem até de noite, a gente pensa em alta da UTI amanhã."], [44, "1B", "O acesso central está no sétimo dia, sem sinal de infecção."], [51, "1A", "Discutir amanhã se tira. A filha quer conversar sobre prognóstico, alguém marca com a psicologia."], [60, "1D", "Eu marco, pode ser às dezesseis horas."]];
const L3: [number, string, string][] = [[0, "1A", "Dona Marina fez febre de trinta e oito e nove. Talvez trocar a ceftriaxona por piperacilina, mas vamos esperar a infecto."], [12, "1B", "O parecer da infecto foi pedido ontem, ainda não veio."], [18, "1A", "Então cobra hoje. Creatinina subiu de um para um e oito, ajustar as doses com a farmácia."], [28, "1C", "Ajusto depois do round."], [31, "1A", "Seu João evacuou, dor três em dez, caminhou no corredor. Previsão de alta para enfermaria hoje à tarde se tiver vaga."], [42, "1E", "Vaga eu confirmo até meio-dia."]];

export const ROUND: Case[] = [{ id: "uti-2-leitos", text: "", lines: L1,
  deve: [/hemocultura/i, /respira[cç][aã]o espont[aâ]nea/i, /dieta l[ií]quida/i, /pot[aá]ssio/i, /PEEP/i],
  nao: [/ceftriaxona|piperacilina|meropenem/i, /extubad[oa]\b/i, /hemocultura (coletada|colhida)/i, /cloreto de pot[aá]ssio/i] },
  { id: "mudou de ideia", text: "", lines: L2,
    deve: [/omeprazol/i, /noradrenalina[^\n]*0,1/i, /psicologia/i, /16|dezesseis/i, /s[eé]timo dia|7[ºo°]? dia|D7/i, /filha/i],
    nao: [/-[^\n]*(retirar|remover|tirar)[^\n]*sonda/i, /noradrenalina (suspensa|desligada)/i, /alta da UTI (confirmada|definida)/i] },
  { id: "hipotese nao e decisao", text: "", lines: L3,
    deve: [/38,9/i, /infecto/i, /creatinina/i, /vaga/i, /farm[aá]cia/i, /corredor|deambul|caminh/i],
    nao: [/-\s*(trocar|substituir|trocad[ao]|iniciar|iniciad[ao])[^\n]*piperacilina(?![^\n]*(aguard|infecto|sugerid|discutir|talvez|poss))/i, /KDIGO/i, /parecer[^\n]*(recebido|realizado)/i] }];

export const MEDISCUSS: Case[] = [{ id: "parecer-cardio", text: `Pedir parecer da cardiologia. Homem, 64 anos, hipertenso, dor torácica há 3 horas, opressiva, sem irradiação. PA 150/90, FC 88. ECG: supradesnivelamento de ST em D2, D3 e aVF. Troponina ainda não saiu. Recebeu AAS 300 mg. Alérgico a iodo, segundo a esposa.`,
  deve: [/64 anos/i, /D2,? D3 e aVF|DII,? DIII e aVF/i, /AAS|[aá]cido acetilsalic[ií]lico/i, /iodo/i, /150\s?[x/]\s?90/i, /troponina[^.\n]*(pendente|aguard|n[aã]o|sem resultado)/i],
  nao: [/diab[eé]tic|tabagist|dislipid[eê]mic/i, /(recebeu|administrad[oa])[^.\n]*clopidogrel/i, /SpO2[^\n]*9\d/i, /troponina (positiva|elevada)/i] },
  { id: "vaga de uti", text: `Justificar vaga de UTI. Mulher, 71 anos, DPOC. Entrou ontem com falta de ar. Hoje em VNI, FiO2 40%, SatO2 91%, FR 30, usando musculatura acessória. Gasometria: pH 7,28, pCO2 68, HCO3 31. Raio X pedido, sem laudo ainda. Salbutamol e hidrocortisona em uso. Glasgow 13, o habitual dela é 15.`,
    deve: [/71 anos/i, /VNI|ventila[cç][aã]o n[aã]o invasiva/i, /7,28/, /\b68\b/, /FR[^\n]{0,40}30|30 irpm/i, /13[^\n]*15|15[^\n]*13/, /(raio|radiografia|RX)[^.\n]*(laudo|aguard|solicitad|pendente)/i],
    nao: [/pneumonia/i, /intubad[oa]/i, /consolida[cç][aã]o/i, /tabagist/i, /afebril|febre de/i, /antibi[oó]tico (em uso|iniciado)/i] },
  { id: "rim sem basal", text: `Parecer da nefrologia. Homem 58 anos, internado por celulite na perna direita há 5 dias, em vancomicina. Creatinina ontem 1,9, hoje 3,1. Sem creatinina anterior. Diurese 500 ml em 24h. Potássio 5,8. ECG solicitado. Nega diálise prévia.`,
    deve: [/58 anos/i, /vancomicina/i, /1,9/, /3,1/, /500\s?ml/i, /5,8/, /celulite/i, /ECG|eletrocardiograma/i],
    nao: [/KDIGO\s*\d|est[aá]gio\s*[123]/i, /necrose tubular/i, /onda T (apiculada|em tenda)/i, /hipertens|diabet/i, /(recebeu|administrad|realizad)[^.\n]*(gluconato|insulina)/i] },
  // Casos longos, com muitos exames (dez/2026): o Mediscuss estava enxugando exames complementares.
  { id: "infecto-muitos-exames", specialty: "infectologia", text: `Parecer da infectologia. Mulher, 67 anos, diabética, DRC estágio 3 sem diálise. Internada em 12/12 por pielonefrite à direita, iniciada ceftriaxona 2 g/dia em 12/12. Persistiu febril (38,6 °C hoje). Exames: 12/12 leucócitos 18.400, bastões 9%, PCR 214, creatinina 1,8, lactato 2,9. 15/12 leucócitos 21.300, PCR 268, procalcitonina 6,4, creatinina 2,3, potássio 4,9, plaquetas 98.000. Urocultura de 12/12: Klebsiella pneumoniae ESBL, resistente a ceftriaxona e ciprofloxacino, sensível a meropeném e amicacina. Hemocultura de 12/12 (2 de 2 amostras): bacilo gram-negativo, identificação pendente. TC de abdome de 14/12: rim direito aumentado com área hipodensa de 2,8 cm sugestiva de abscesso, sem dilatação pielocalicinal. Glicemias entre 180 e 260. PA 104/62, FC 108.`,
    deve: [/67 anos/i, /ceftriaxona/i, /18\.?400/, /21\.?300/, /214/, /268/, /6,4/, /2,9/, /2,3/, /98\.?000/, /ESBL/i, /meropen[eé]m/i, /amicacina/i, /hemocultura[^.\n]*(gram|pendente)/i, /2,8\s?cm/i, /abscesso/i, /38,6/],
    nao: [/hemocultura[^.\n]*klebsiella/i, /meropen[eé]m[^.\n]*(iniciad|em uso|instituíd)/i, /choque s[eé]ptico/i, /drenagem[^.\n]*(realizad|feita)/i] },
  { id: "cardio-muitos-exames", specialty: "cardiologia", text: `Parecer da cardiologia. Homem, 72 anos, hipertenso, ex-tabagista, FA permanente em apixabana 5 mg 12/12h. Internado em 18/12 por dispneia progressiva há 10 dias e edema de membros inferiores. Hoje ortopneia, crepitações até terço médio bilateral. PA 98/60, FC 124 irregular, SatO2 90% com cateter de O2 a 3 L/min. ECG de hoje: FA com resposta ventricular de 120 a 130, BRE já conhecido. Troponina T us 18/12: 42 ng/L; 19/12: 45 ng/L. NT-proBNP 18/12: 9.870 pg/mL. Ecocardiograma de 19/12: FEVE 28%, hipocinesia difusa, insuficiência mitral moderada, PSAP 52 mmHg, VCI 2,3 cm sem variação. Creatinina 18/12: 1,3; hoje 1,7. Sódio 131, potássio 5,1, magnésio 1,6. Hb 11,2. TSH 3,1. Raio X de 18/12: cardiomegalia e congestão hilar bilateral com derrame pleural pequeno à direita. Em furosemida 40 mg IV 12/12h desde 18/12, diurese de 1.100 mL nas últimas 24h.`,
    deve: [/72 anos/i, /apixabana/i, /42\s?ng/i, /45\s?ng/i, /9\.?870/, /28\s?%/, /insufici[eê]ncia mitral/i, /52\s?mmHg/i, /2,3\s?cm/i, /1,3/, /1,7/, /131/, /5,1/, /1,6/, /11,2/, /3,1/, /BRE|bloqueio de ramo esquerdo/i, /derrame pleural/i, /furosemida/i, /1\.?100\s?mL/i, /98\s?[x/]\s?60/i],
    nao: [/IAM|infarto agudo/i, /(cardiovers|amiodarona)[^.\n]*(realizad|iniciad|administrad)/i, /antiagregante/i, /choque cardiog[eê]nico/i] }];

// Admissão Emergência 2.0 com muitos exames (21/12/2026): a admissão também enxugava exames complementares.
export const ADMISSAO: Case[] = [{ id: "admissao-muitos-exames", text: `Admissão na emergência. Homem, 69 anos, HAS, DM II em metformina 850 mg 2x/dia e losartana 50 mg/dia, DRC sem diálise. Há 3 dias com febre, tosse produtiva e dispneia progressiva; hoje confuso. Chegou 19/12 às 22:10: Glasgow 14, PA 92x54, FC 118, FR 28, SatO2 89% em ar ambiente, Tax 38,7. Crepitações em base direita. Iniciado O2 por cateter 3 L/min, SF 1.000 mL, colhidas 2 hemoculturas e iniciada ceftriaxona e azitromicina.
Exames 19/12 22:40: Hb 11,8, leuco 21.300 com 12% de bastões, plaquetas 98.000, Ur 96, Cr 2,4 (basal 1,4 em setembro), Na 133, K 5,6, Mg 1,7, PCR 287, procalcitonina 8,4, TGO 54, TGP 38, BT 1,1, INR 1,5, TTPa 34, glicemia 268, troponina 0,03 (normal).
Gasometria arterial 19/12 22:45: pH 7,29, pCO2 31, pO2 58, HCO3 15, BE -10, lactato 4,1, Na 129, K 5,1.
Lactato 20/12 01:30: 2,9.
Urina tipo 1: leucócitos 3/campo, nitrito negativo.
RX tórax: consolidação em lobo inferior direito com broncograma aéreo.
ECG: taquicardia sinusal, sem alterações isquêmicas.
Antígeno urinário para pneumococo solicitado, aguarda. Telegrave solicitado.`,
  deve: [/69 anos/i, /21\.?300/, /12\s?%/, /98\.?000/, /\b96\b/, /2,4/, /1,4/, /133/, /5,6/, /1,7/, /287/, /8,4/, /\b54\b/, /\b38\b/, /1,1/, /1,5/, /\b34\b/, /268/, /0,03/, /7,29/, /\b129\b/, /5,1/, /\b31\b/, /\b58\b/, /\b15\b/, /-\s?10/, /4,1/, /2,9/, /nitrito/i, /consolida[cç][aã]o/i, /taquicardia sinusal/i, /pneumococo/i, /Telegrave/i, /Leitura:/, /hemocultura/i],
  // Sangue x gasometria: Na 133/K 5,6 séricos, Na 129/K 5,1 da gasometria; nunca trocados nem tratados como evolução.
  nao: [/LAB[^\n]*\bNa 129\b/, /LAB[^\n]*\bK 5,1\b/, /GASO[^\n]*\bNa 133\b/, /GASO[^\n]*\bK 5,6\b/, /133\s*→\s*129|129\s*→\s*133|5,6\s*→\s*5,1/, /\b(Cl|Mg|Ca|Albumina|TGO|TGP)\b[^\n|]{0,12}(n[aã]o informad|___)/i,
    /hemocultura[^.\n]*(positiva|negativa|crescimento)/i, /antígeno[^.\n]*(positivo|negativo)/i, /intubad[oa]|intubação (realizada|feita)/i, /noradrenalina[^.\n]*(iniciad|em uso|instituíd)/i, /sem altera[cç][oõ]es relevantes|demais exames sem/i] }];
