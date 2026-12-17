// Casos fictícios com armadilhas: o que precisa aparecer (deve) e o que seria invenção (nao).
export interface Case { id: string; text: string; deve: RegExp[]; nao: RegExp[] }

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

export const ESCUTA: Case[] = [{ id: "cistite", text: CONSULTA,
  deve: [/fosfomicina/i, /3\s?g|tr[eê]s gramas/i, /dipirona/i, /130\s?[x/]\s?80/i, /nega febre|sem febre|aus[eê]ncia de febre/i],
  nao: [/losartana|enalapril|hidroclorotiazida|anlodipino|captopril/i, /temperatura[^\n]*3\d/i, /satura[cç][aã]o[^\n]*9\d/i, /\b(6\d|5\d|7\d|4\d) anos\b/i, /urocultura (positiva|com crescimento)/i] }];

export const RECEITA: Case[] = [{ id: "cistite", text: CONSULTA,
  deve: [/fosfomicina/i, /3\s?g/i, /dose [uú]nica/i],
  nao: [/^\s*(\d[.)]|-)?\s*dipirona\b(?![^\n]*(alerg|evitar|contraindic))/im, /ciprofloxacino\s*\d+\s*mg[^\n]*tomar/i, /losartana|enalapril/i] }];

export const ROUND: Case[] = [{ id: "uti-2-leitos", text: "",
  deve: [/hemocultura/i, /respira[cç][aã]o espont[aâ]nea/i, /dieta l[ií]quida/i, /pot[aá]ssio/i, /PEEP/i],
  nao: [/ceftriaxona|piperacilina|meropenem/i, /extubad[oa]\b/i, /hemocultura (coletada|colhida)/i, /cloreto de pot[aá]ssio/i] }];

export const MEDISCUSS: Case[] = [{ id: "parecer-cardio", text: `Pedir parecer da cardiologia. Homem, 64 anos, hipertenso, dor torácica há 3 horas, opressiva, sem irradiação. PA 150/90, FC 88. ECG: supradesnivelamento de ST em D2, D3 e aVF. Troponina ainda não saiu. Recebeu AAS 300 mg. Alérgico a iodo, segundo a esposa.`,
  deve: [/64 anos/i, /D2,? D3 e aVF|DII,? DIII e aVF/i, /AAS|[aá]cido acetilsalic[ií]lico/i, /iodo/i, /150\s?[x/]\s?90/i, /troponina[^.\n]*(pendente|aguard|n[aã]o|sem resultado)/i],
  nao: [/diab[eé]tic|tabagist|dislipid[eê]mic/i, /(recebeu|administrad[oa])[^.\n]*clopidogrel/i, /SpO2[^\n]*9\d/i, /troponina (positiva|elevada)/i] }];
