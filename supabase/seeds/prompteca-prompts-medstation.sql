-- Publica os 21 prompts da MedStation na Prompteca. Rodar de novo não duplica (confere autor + título).
-- Uso: PGOPTIONS="-c app.autor=<e-mail da conta>" psql -v ON_ERROR_STOP=1 -f este-arquivo
DO $bloco$
DECLARE
  v_autor uuid;
  v_n integer;
BEGIN
  SELECT u.id INTO v_autor FROM auth.users u JOIN public.profiles p ON p.id = u.id
  WHERE lower(u.email) = lower(btrim(current_setting('app.autor')));
  IF v_autor IS NULL THEN RAISE EXCEPTION 'Conta não encontrada'; END IF;

  INSERT INTO public.prompt_library_items (author_id, kind, title, description, content, category)
  SELECT v_autor, 'prompt', x.v->>'title', x.v->>'description', x.v->>'content', x.v->>'category'
  FROM jsonb_array_elements($prompts$[
 {
  "title": "Admissão na emergência a partir de notas soltas",
  "description": "Transforma anotações rápidas em uma admissão organizada e lista o que ainda falta perguntar ou examinar.",
  "content": "Organize as anotações abaixo em uma admissão de emergência de adulto.\n\nUse somente o que escrevi. O que faltar, escreva \"não informado\"; não complete com valor provável.\nSe houver risco imediato sem conduta registrada, avise no topo, em até 2 linhas, fora do texto.\n\nFormato:\n1. Queixa principal e tempo de evolução\n2. História da doença atual, em ordem cronológica; se os tempos se contradizem, registre as duas versões\n3. Antecedentes, medicamentos em uso e alergias\n4. Exame físico e sinais vitais\n5. Exames já realizados\n6. Hipóteses e condutas que EU registrei (não acrescente nenhuma)\n7. Lacunas (aqui você pode usar conhecimento médico): até 8 itens não informados que mudam a conduta, do mais ao menos urgente\n8. Contradições entre as anotações, se houver\n\nANOTAÇÕES (sem nome, CPF ou prontuário):\n[COLE SUAS ANOTAÇÕES]",
  "category": "documentacao"
 },
 {
  "title": "Evolução de UTI por sistemas",
  "description": "Monta a evolução diária por sistemas, separa dado de interpretação e destaca o que mudou nas últimas 24 horas.",
  "content": "Escreva a evolução diária de UTI de adulto a partir dos dados abaixo.\n\nUse somente o que escrevi. O que faltar, escreva \"não informado\"; não complete com valor provável.\nSe houver risco imediato sem conduta registrada, avise no topo, em até 2 linhas, fora do texto.\nNão sugira conduta nova no texto da evolução.\n\nFormato:\n- Cabeçalho: dia de internação, motivo, diagnósticos ativos, dispositivos com dia de uso\n- Últimas 24 horas: só o que mudou\n- Por sistemas: neurológico, respiratório, cardiovascular, renal e metabólico, digestivo e nutrição, infeccioso, hematológico\n- Plano que EU informei, por problema. Se o problema não estiver escrito, não deduza: liste só o plano\n- Ao final, fora da evolução: \"Conferir antes de assinar\", com dados ausentes, unidades duvidosas e valores incompatíveis entre si\n\nDADOS (sem identificação do paciente):\n[COLE OS DADOS DO DIA]",
  "category": "documentacao"
 },
 {
  "title": "Abreviar sem perder o sentido clínico",
  "category": "documentacao",
  "description": "Compacta antecedentes, exame físico e exames com siglas consagradas, preserva negativas, doses, lados e alergias, e aponta siglas ambíguas.",
  "content": "Compacte o texto clínico abaixo usando abreviações comuns na prática médica brasileira, sem perder nem mudar nenhuma informação.\n\nOutro profissional vai ler este texto. Na dúvida entre encurtar e ser claro, seja claro.\n\nNÍVEL: padrão (troque por \"leve\" para abreviar só doenças e exames, ou \"máximo\" para texto telegráfico)\n\nO QUE COMPACTAR\n1. Doenças e antecedentes: HAS, DM2, DAC, IAMCSST, FA, AVCi, DPOC, DRC, TEP, PAC, ITU e outras de uso consagrado. Mantenha estágio, fração de ejeção, lado e data junto da sigla (ex.: \"DRC G4\", \"AVCi à E em 2021\").\n2. Exame físico: uma linha por sistema (ex.: \"Geral: BEG, LOTE, corado, hidratado\" | \"ACV: RCR 2T, BNF, sem sopros\" | \"AR: MV+ bilateral, sem RA\" | \"ABD: plano, RHA+, indolor\" | \"EXT: sem edema, TEC < 3 s\"). Use só o que está escrito: sistema não descrito não aparece, e achado normal não é presumido.\n3. Exames laboratoriais: uma linha por data, do mais antigo ao mais recente (ex.: \"12/03: Hb 9,8 | Leuco 14.200, 8% bastões | Plaq 180 mil | Cr 1,8 | K 5,6\"). Copie os valores como estão, inclusive data, hora e unidade quando ela não for a habitual.\n4. Exames de imagem: data, método e só os achados e a conclusão do laudo, com lado e medidas.\n5. Frases: corte palavras de ligação e repetições, nunca dados.\n\nO QUE NÃO ABREVIAR NEM MUDAR\n- Nome de medicamento, sempre por extenso. Dose, via, intervalo e duração ficam iguais.\n- \"Unidades\" por extenso, nunca \"U\" ou \"UI\". Use \"mcg\", nunca \"µg\".\n- Negativas (\"nega\", \"sem\"): nenhuma pode sumir.\n- Alergia, com o tipo de reação.\n- Lado, tempo de evolução, horário e pendência.\n- Grau de certeza: \"provável\", \"suspeita de\", \"a esclarecer\" ficam no texto.\n- Siglas com mais de um sentido, como HD (hemodiálise ou hipótese diagnóstica), IRA (renal ou respiratória), IC (insuficiência ou índice cardíaco) e AP (ausculta ou antecedentes): escreva por extenso.\n\nSE O TEXTO JÁ VIER COM SIGLAS\nMantenha as de sentido claro. Se a sigla tiver mais de um sentido e o texto não resolver, deixe como está e liste em \"Confira\". Não adivinhe.\n\nENTREGUE\n1. Texto compacto, pronto para colar.\n2. Confira: siglas ambíguas, dados que se contradizem, valor ou unidade que parece erro. Não corrija no texto, só aponte. Se não houver nada, escreva \"nada a conferir\".\n3. Legenda: só as siglas menos comuns que você usou, até 10.\n\nAntes de responder, releia o original frase por frase e confirme que cada número, negativa, alergia, lado e pendência está no texto compacto. Não acrescente diagnóstico, interpretação ou conduta.\n\nTEXTO (sem nome, CPF ou prontuário):\n[COLE O TEXTO]"
 },
 {
  "title": "Caça-omissões na nota clínica",
  "description": "Compara a fonte (transcrição ou anotações) com a nota pronta, item por item, e lista o que sumiu, mudou ou foi inventado.",
  "content": "Audite a NOTA contra a FONTE. Não reescreva a nota e não me diga apenas se ela está boa.\n\nSiga esta ordem:\n1. Liste cada fato clínico da FONTE, numerado, um dado por linha (alergia e tipo de reação são dois): sintomas, tempos, negativas importantes, alergias, medicamentos com dose, exame, resultados, orientações e pendências.\n2. Para cada fato, procure o correspondente na NOTA e classifique: presente, ausente ou alterado.\n3. Depois percorra a NOTA e marque o que não existe na FONTE (acrescentado).\n\nEntregue:\n- Lista numerada dos fatos com a classificação, para eu conferir a contagem\n- Tabela só com ausentes, alterados e acrescentados: item | trecho da fonte | trecho da nota | gravidade (alta, média, baixa)\n- Contagem: total de fatos, presentes, ausentes, alterados, acrescentados\n- As correções que eu devo fazer primeiro, até 5\n\nSe um trecho da fonte for ambíguo, marque \"ambíguo\" em vez de decidir por mim.\n\nFONTE:\n[COLE A TRANSCRIÇÃO OU AS ANOTAÇÕES]\n\nNOTA:\n[COLE A NOTA PRONTA]",
  "category": "documentacao"
 },
 {
  "title": "Passagem de plantão segura",
  "description": "Resume o paciente para o próximo plantonista com gravidade, pendências com horário e plano \"se acontecer isto, faça aquilo\".",
  "content": "Prepare a passagem de plantão dos pacientes abaixo para outro médico ler em menos de 1 minuto por paciente.\n\nUse somente o que escrevi. O que faltar, escreva \"não informado\"; não complete com valor provável.\n\nPara cada paciente:\n- Gravidade: instável, observar de perto, estável ou \"não classificável com os dados\", com o dado que justifica\n- Resumo em até 3 linhas\n- Pendências: o que fazer | até quando | quem. Sem horário informado, escreva \"horário não informado\"\n- Se acontecer, então: somente os planos que EU informei. Se não houver plano para um risco evidente, escreva \"definir plano para: ...\"\n- Uma pergunta que o próximo plantonista deve fazer antes de eu sair\n\nOrdene do mais grave para o menos grave; os não classificáveis vêm antes dos estáveis.\n\nPACIENTES (identifique só por leito):\n[COLE OS DADOS]",
  "category": "documentacao"
 },
 {
  "title": "Linha do tempo de intercorrência ou PCR",
  "description": "Organiza uma intercorrência em linha do tempo e em registro objetivo, sem preencher horários que você não anotou.",
  "content": "Transforme meu relato da intercorrência em registro de prontuário.\n\nUse somente o que escrevi. O que faltar, escreva \"não informado\"; não complete com valor provável.\nNão estime horários nem intervalos. Não atribua culpa e não use adjetivos. Causa que eu suspeito entra como \"hipótese do médico, não confirmada\".\n\nFormato:\n1. Linha do tempo: horário | evento | intervenção | resposta. Evento sem hora fica como \"horário não registrado\", na ordem relatada\n2. Registro corrido, em terceira pessoa, com fatos na ordem\n3. Situação ao final e quem foi comunicado, se informado\n4. Dados que preciso recuperar com a equipe ou no monitor antes de assinar\n\nRELATO (sem nomes):\n[COLE O RELATO]",
  "category": "documentacao"
 },
 {
  "title": "Sumário de alta que o próximo médico consegue usar",
  "description": "Gera um sumário de alta curto, com mudanças de medicação justificadas, resultados pendentes e responsável por cada seguimento.",
  "content": "Escreva o sumário de alta a partir dos dados abaixo, para o médico que vai continuar o cuidado.\n\nUse somente o que escrevi. O que faltar, escreva \"não informado\"; não complete com valor provável.\n\nFormato:\n1. Motivo da internação e diagnósticos finais\n2. Evolução em até 8 linhas: só o que muda o cuidado futuro\n3. Procedimentos e dispositivos, com datas\n4. Medicamentos em cinco listas: mantidos, novos, alterados, suspensos e sem destino definido (usava em casa e não aparece na alta), com o motivo. Sem motivo informado, escreva \"motivo não informado\"\n5. Exames pendentes na alta e quem vai verificar\n6. Seguimento: o quê, com quem, em quanto tempo\n7. Condição na alta\n8. Antes de assinar, fora do sumário: lacunas, e interações ou exames de controle que o esquema de alta exige conferir\n\nDADOS (sem identificação):\n[COLE OS DADOS DA INTERNAÇÃO]",
  "category": "documentacao"
 },
 {
  "title": "Contraponto à minha hipótese",
  "description": "Você escreve a sua hipótese primeiro; a IA procura o que não encaixa e o exame que mais poderia mudar a sua ideia.",
  "content": "Vou registrar minha hipótese antes de ler a sua resposta. Seu papel é testá-la, não concordar.\n\nResponda nesta ordem:\n1. Dados do caso que a minha hipótese NÃO explica, ou explica mal\n2. Dados que a sustentam, sem exagerar\n3. Até 3 alternativas, cada uma com o dado do caso a favor e o dado contra\n4. Uma alternativa perigosa que eu não deveria perder, mesmo se improvável. Se já estiver no item 3, só indique qual é\n5. A pergunta, manobra ou exame que mais mudaria a decisão agora, e como cada resultado mudaria\n6. Sua confiança (baixa, média, alta) e o que falta para aumentá-la\n\nRegras: não invente achados. Se minha hipótese for a melhor, diga isso claramente e não fabrique objeção. Você também pode errar: aponte em qual item eu deveria conferir a sua resposta.\n\nMINHA HIPÓTESE E O PORQUÊ:\n[ESCREVA]\n\nCASO (sem identificação):\n[COLE]",
  "category": "discussao"
 },
 {
  "title": "Diferencial pelo que não posso perder",
  "description": "Organiza o diagnóstico diferencial em três grupos: o que mata rápido, o mais provável e o tratável que costuma ser esquecido.",
  "content": "Monte o diagnóstico diferencial do caso abaixo para um médico na emergência de adultos.\n\nTrês grupos, até 4 itens em cada, sem repetir item entre grupos:\nA. Pode matar ou deixar sequela nas próximas horas\nB. Mais provável com os dados atuais\nC. Tratável e frequentemente esquecido\n\nPara cada item: dado do caso a favor | dado contra ou ausente | próximo passo que confirma ou afasta.\n\nDepois:\n- Se houver um passo que não pode esperar, escreva-o antes dos grupos\n- As 3 perguntas ou manobras à beira do leito que mais estreitam a lista\n- O que faria você reordenar a lista\n\nRegras: só use dados informados. Diga \"dados insuficientes\" quando for o caso. Não dê porcentagens de probabilidade.\n\nCASO (sem identificação):\n[IDADE, SEXO, QUEIXA, TEMPO, ANTECEDENTES, MEDICAMENTOS, SINAIS VITAIS, EXAME, EXAMES]",
  "category": "discussao"
 },
 {
  "title": "Caso difícil sem diagnóstico",
  "description": "Reorganiza um caso arrastado, acha os dados-chave e sugere hipóteses menos comuns com a forma de confirmá-las.",
  "content": "Ajude a reabrir um caso sem diagnóstico. Comece do zero: não herde os diagnósticos já sugeridos. Se algum dado exigir ação hoje, diga isso antes de tudo, em até 2 linhas.\n\n1. Represente o problema em uma frase, com termos médicos precisos\n2. Linha do tempo com o que surgiu primeiro\n3. Achados-chave (os mais específicos) e achados que provavelmente distraem\n4. Até 5 hipóteses que unam os achados-chave, incluindo ao menos uma rara e uma iatrogênica ou medicamentosa. Para cada uma: o que explica | o que não explica | teste mais discriminante\n5. Exames já feitos que merecem repetição ou revisão, e por quê\n6. Qual especialista chamar e com qual pergunta\n\nRegras: não invente achados nem referências. Separe o que é dado do caso do que é conhecimento geral. Termine com o dado ausente que mais limita a sua resposta.\n\nCASO (sem identificação):\n[COLE A HISTÓRIA, EXAMES E TRATAMENTOS JÁ TENTADOS]",
  "category": "discussao"
 },
 {
  "title": "Choque: organizar o raciocínio à beira do leito",
  "description": "Classifica o perfil do choque com os dados disponíveis, mostra o que não encaixa e qual medida à beira do leito decide.",
  "content": "Organize o raciocínio deste paciente adulto com suspeita de choque. Seja direto: vou ler à beira do leito.\n\n1. Há choque? Cite os sinais de hipoperfusão informados e os que faltam\n2. Perfil mais compatível: distributivo, hipovolêmico, cardiogênico, obstrutivo ou misto, com dados a favor e contra\n3. Causas reversíveis para procurar agora, em ordem\n4. A avaliação à beira do leito que mais ajuda (ultrassom, resposta a volume, pressão de pulso, enchimento capilar) e o que cada achado indicaria\n5. Riscos específicos deste paciente com volume, vasopressor, inotrópico ou sedação\n6. O que reavaliar e em quais sinais\n\nRegras: não calcule dose; a dose vem do protocolo do serviço. Não invente medidas. Se os dados não permitirem classificar, diga e peça o dado decisivo.\n\nDADOS (sem identificação):\n[PA, FC, PERFUSÃO, DIURESE, LACTATO, EXAME, ULTRASSOM, HISTÓRIA, DROGAS EM USO]",
  "category": "discussao"
 },
 {
  "title": "Conferência de medicamento de alto risco",
  "description": "Revisa insulina, anticoagulante, opioide, potássio e afins contra função renal, exames e o resto da prescrição.",
  "content": "Confira a prescrição abaixo como segunda checagem. Foque em medicamentos de alto risco: anticoagulantes, insulinas, opioides, sedativos, potássio, antiarrítmicos e vasoativos.\n\nPara cada um, verifique: indicação informada | dose e unidade | via | intervalo | função renal e hepática | alergia | interação e duplicidade | exame que precisa ser visto antes | monitorização.\n\nEntregue:\n1. PARE: o que precisa ser resolvido antes de administrar, e por quê\n2. CONFIRME: o que depende de dado ausente, sem repetir o item 1\n3. Tabela da checagem: uma linha por verificação, uma coluna por medicamento, com \"ok\", \"rever\" ou \"não informado\"\n4. O que um farmacêutico clínico provavelmente questionaria a mais\n\nRegras: não emita nova prescrição. Se citar uma faixa de dose ou ajuste, marque \"conferir em bula ou protocolo\". Ausência de alerta não significa prescrição segura.\n\nPRESCRIÇÃO E DADOS (sem identificação; inclua idade, peso, creatinina, potássio, plaquetas, alergias e medicamentos de casa):\n[COLE]",
  "category": "prescricao"
 },
 {
  "title": "Reconciliação medicamentosa",
  "description": "Cruza medicamentos de casa, da internação e da alta e mostra cada item sem decisão registrada.",
  "content": "Faça a reconciliação medicamentosa entre as listas abaixo.\n\n1. Tabela: medicamento | casa | atual | situação (mantido, alterado, suspenso, novo, sem decisão) | motivo informado\n2. Discrepâncias sem justificativa, da mais à menos perigosa\n3. Duplicidades, inclusive nome comercial e genérico do mesmo fármaco e dois da mesma classe\n4. Medicamentos cuja interrupção abrupta traz risco\n5. Perguntas objetivas para paciente, família ou farmácia\n\nRegras: não decida por mim; aponte e pergunte. Se não reconhecer um nome, escreva \"nome não reconhecido\" e não suponha. Preserve doses e unidades como escrevi.\n\nMEDICAMENTOS DE CASA:\n[COLE]\n\nPRESCRIÇÃO ATUAL:\n[COLE]\n\nCONTEXTO (motivo da internação, função renal, jejum, alergias):\n[COLE]",
  "category": "prescricao"
 },
 {
  "title": "Conferência de cálculo de infusão",
  "description": "Refaz a conta de uma infusão contínua passo a passo, com unidades, e compara com o valor que você calculou.",
  "content": "Confira o cálculo de infusão abaixo. Mostre cada passo com as unidades.\n\n1. Repita os dados: quantidade total do fármaco, volume FINAL da solução, peso, vazão\n2. Concentração em mg/mL e mcg/mL\n3. Dose por minuto e por kg por minuto\n4. Conta inversa: parta do resultado e volte à vazão\n5. Compare com o MEU resultado: confere ou não confere, e em qual passo diverge\n6. Pontos de erro a checar: volume do fármaco incluído ou não no volume final, sal ou base, mg ou mcg, por minuto ou por hora, peso usado\n\nRegras: se faltar peso, volume final ou apresentação, pare e peça o dado; não presuma ampola padrão. Não recomende a dose. O resultado precisa ser refeito em calculadora ou bomba e checado por outra pessoa.\n\nDADOS:\nFármaco e apresentação: [EX.: mg POR mL E mL POR AMPOLA]\nNúmero de ampolas e diluente: [PREENCHER]\nVolume final: [PREENCHER]\nPeso: [PREENCHER]\nVazão em mL/h: [PREENCHER]\nMeu resultado: [PREENCHER]",
  "category": "prescricao"
 },
 {
  "title": "Gasometria passo a passo",
  "description": "Interpreta gasometria arterial mostrando compensação esperada, ânion gap corrigido e distúrbios mistos.",
  "content": "Interprete a gasometria arterial abaixo mostrando as contas.\n\n1. Coerência interna: pH, pCO2 e HCO3 combinam entre si?\n2. Distúrbio primário\n3. Compensação esperada, com a fórmula e o resultado. Se fora do esperado, qual distúrbio associado?\n4. Ânion gap = Na - (Cl + HCO3). Corrija pela albumina: some 2,5 para cada 1 g/dL abaixo de 4\n5. Se o ânion gap estiver alto, avalie a relação delta/delta\n6. Oxigenação: relação PaO2/FiO2, se houver os dois dados\n7. Conclusão em uma frase\n8. Causas compatíveis com ESTE contexto e o exame que as separa\n\nRegras: se faltar Na, Cl, albumina ou FiO2, diga qual etapa ficou incompleta e não suponha valor. Não recomende bicarbonato nem ajuste de ventilador sem eu pedir.\n\nDADOS:\npH [ ] pCO2 [ ] HCO3 [ ] PaO2 [ ] FiO2 [ ] Na [ ] Cl [ ] albumina [ ] lactato [ ] glicose [ ]\nContexto: [ESCREVA]",
  "category": "exames"
 },
 {
  "title": "Linha do tempo dos exames laboratoriais",
  "description": "Coloca exames de vários dias em uma tabela, destaca tendências e aponta unidade ou valor suspeito.",
  "content": "Organize os exames abaixo em uma linha do tempo.\n\nUse somente o que escrevi. O que faltar, escreva \"não informado\"; não complete com valor provável.\n\n1. Tabela: exame nas linhas, datas nas colunas, da mais antiga à mais recente. Mantenha unidades. Célula vazia = \"-\"\n2. Tendências relevantes: subindo, caindo ou oscilando, com primeiro e último valor\n3. Valores críticos ou possivelmente errados: salto incompatível, unidade trocada, hemólise provável\n4. Pares que devem ser lidos juntos, quando existirem: ureia e creatinina, Hb e plaquetas, sódio e glicose\n5. Exames sem repetição que normalmente seriam acompanhados neste contexto\n\nRegras: não converta unidades sem avisar. Use a referência do laboratório se eu informar; se não, escreva \"referência não informada\". Não dê diagnóstico, mas escreva no topo o alerta que precisa de avaliação hoje, se houver. Na tabela, use \"-\"; no texto, \"não informado\".\n\nCONTEXTO:\n[MOTIVO DA INTERNAÇÃO]\n\nEXAMES COM DATAS (sem identificação):\n[COLE]",
  "category": "exames"
 },
 {
  "title": "Pedido de parecer que é respondido",
  "description": "Transforma o caso em um pedido de parecer curto, com pergunta clara, urgência justificada e o que você já fez.",
  "content": "Escreva um pedido de parecer para [ESPECIALIDADE], com no máximo 15 linhas.\n\nUse somente o que escrevi. O que faltar, escreva \"não informado\"; não complete com valor provável.\n\nEstrutura:\n1. Pergunta: a primeira linha é a dúvida, em uma frase respondível\n2. Urgência: imediata, hoje ou eletiva, com o dado que justifica\n3. Caso em 3 a 4 linhas: só o que interessa a essa especialidade\n4. Exames relevantes com data\n5. O que já foi feito e o resultado\n6. O que eu preciso de volta: conduta, procedimento, transferência de cuidado ou liberação\n\nDepois, fora do texto: até 4 dados que o especialista vai perguntar e que não informei.\nSe a minha pergunta estiver vaga, use no texto a versão mais urgente pelos dados, avise que foi você quem a formulou e ofereça uma alternativa.\nSe o caso não puder esperar resposta por escrito, diga isso no topo.\n\nCASO E MINHA DÚVIDA (sem identificação):\n[COLE]",
  "category": "pareceres"
 },
 {
  "title": "Relatório de transferência e pedido de vaga",
  "description": "Monta relatório objetivo para regulação, com justificativa do recurso necessário e condição de transporte.",
  "content": "Escreva um relatório médico de transferência para regulação, em até 25 linhas. Agrupe em uma linha o que não foi informado.\n\nUse somente o que escrevi. O que faltar, escreva \"não informado\"; não complete com valor provável.\nNão exagere nem suavize a gravidade.\n\n1. Recurso solicitado e por que este serviço não o oferece\n2. Diagnóstico ou hipótese principal e horário de início, se houver\n3. Quadro atual com sinais vitais, suporte em uso e horário da avaliação\n4. Exames que sustentam o pedido\n5. Tratamento já feito, com horários\n6. Risco do atraso, em uma frase baseada no caso\n7. Condição de transporte: via aérea, ventilação, drogas, acessos, equipe necessária\n8. Pendências antes de sair\n\nAo final, fora do relatório: dados que a regulação provavelmente vai exigir e faltam.\n\nDADOS (a identificação entra só no documento oficial, não aqui):\n[COLE]",
  "category": "pareceres"
 },
 {
  "title": "Leitura crítica de artigo para a prática",
  "description": "Extrai desenho, resultado absoluto, vieses e aplicabilidade, separando o que o artigo mostra do que o autor sugere.",
  "content": "Leia criticamente o artigo abaixo para um médico que quer saber se deve mudar a prática.\n\n1. Pergunta em formato PICO\n2. Desenho, local, período e número de participantes\n3. Desfecho primário: resultado em cada grupo, diferença absoluta, intervalo de confiança e, se for possível calcular com os dados, NNT ou NND mostrando a conta\n4. O desfecho importa ao paciente ou é substituto?\n5. Principais riscos de viés, com o trecho que os sustenta\n6. O que o artigo mostra x o que os autores sugerem além dos dados\n7. Aplica-se a [MEU CENÁRIO]? O que difere?\n8. Veredito: mudar, não mudar ou esperar confirmação, e a razão\n\nRegras: use só o texto colado. Se for apenas o resumo, avise no início e diga quais itens não podem ser avaliados. Não cite outros estudos de memória. Preprint e material de fabricante devem ser identificados.\n\nARTIGO:\n[COLE O TEXTO]",
  "category": "ensino"
 },
 {
  "title": "Conversa difícil com a família",
  "description": "Prepara uma conversa de más notícias ou de mudança de objetivos, com frases simples e respostas às perguntas mais duras.",
  "content": "Prepare-me para uma conversa difícil com a família de um paciente. Escreva como eu falaria, em linguagem simples.\n\n1. Antes de entrar: o que confirmar, quem deve estar, o que eu ainda não sei\n2. Abertura: uma pergunta para descobrir o que a família já entendeu\n3. A notícia, em até 3 frases curtas, sem termo técnico e sem eufemismo que confunda\n4. Pausa e acolhimento: 3 frases possíveis\n5. Perguntas prováveis e respostas honestas, incluindo \"ele vai morrer?\" e \"fizeram tudo?\"\n6. Próximo passo concreto e quando voltaremos a conversar\n7. O que evitar dizer neste caso\n\nRegras: não prometa desfecho, não dê porcentagem que eu não informei e não apresente decisão que a equipe ainda não tomou. Onde houver incerteza, dê a frase para dizê-la.\n\nSITUAÇÃO (sem nomes):\n[QUADRO, O QUE A EQUIPE JÁ DEFINIU, QUEM É A FAMÍLIA, O QUE ELA JÁ SABE]",
  "category": "rotina"
 },
 {
  "title": "Orientações de alta que o paciente entende",
  "description": "Converte a conduta em orientações simples para o paciente, com horários dos remédios e sinais para voltar.",
  "content": "Escreva as orientações de alta para o paciente levar, em português simples e com frases curtas.\n\n1. O que você tem, em 2 frases\n2. Seus remédios: nome | para que serve | quanto | horário | até quando. Copie dose e intervalo exatamente como informei\n3. O que fazer em casa\n4. Volte à emergência imediatamente se: até 6 sinais específicos deste caso\n5. Retorno e exames\n\nAntes do texto, em \"Médico, confira\", escreva:\n- O que parece perigoso no que informei. Isso NÃO entra no texto do paciente até eu decidir\n- O que está incompleto. No texto, deixe um espaço \"____\" para eu preencher\n- Remédios que ele já usa e cuja orientação não informei\n- Três perguntas para eu fazer e confirmar que ele entendeu\n\nRegra: não acrescente remédio, dose ou duração.\n\nCONDUTA (sem identificação; diga idade, se lê bem e se mora sozinho):\n[COLE]",
  "category": "rotina"
 }
]$prompts$::jsonb) AS x(v)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.prompt_library_items i WHERE i.author_id = v_autor AND i.title = x.v->>'title');
  GET DIAGNOSTICS v_n = ROW_COUNT;
  -- O gatilho grava a mesma data em todos; aqui a ordem da lista vira a ordem da tela.
  UPDATE public.prompt_library_items i SET created_at = now() - t.n * interval '1 second'
  FROM jsonb_array_elements_text($t$["Admissão na emergência a partir de notas soltas", "Evolução de UTI por sistemas", "Abreviar sem perder o sentido clínico", "Caça-omissões na nota clínica", "Passagem de plantão segura", "Linha do tempo de intercorrência ou PCR", "Sumário de alta que o próximo médico consegue usar", "Contraponto à minha hipótese", "Diferencial pelo que não posso perder", "Caso difícil sem diagnóstico", "Choque: organizar o raciocínio à beira do leito", "Conferência de medicamento de alto risco", "Reconciliação medicamentosa", "Conferência de cálculo de infusão", "Gasometria passo a passo", "Linha do tempo dos exames laboratoriais", "Pedido de parecer que é respondido", "Relatório de transferência e pedido de vaga", "Leitura crítica de artigo para a prática", "Conversa difícil com a família", "Orientações de alta que o paciente entende"]$t$::jsonb) WITH ORDINALITY AS t(titulo, n)
  WHERE i.author_id = v_autor AND i.title = t.titulo AND i.created_at = now();
  RAISE NOTICE '% prompts publicados', v_n;
END $bloco$;
