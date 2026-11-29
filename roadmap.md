# Roadmap

## Correções de sessão e cadastro
- [x] Compartilhar atividade entre abas e limitar logout por inatividade à sessão local
- [x] Impedir envio de chat sem token e verificar o usuário antes de salvar cadastro
- [x] 28 testes aprovados e compilação automática sem erros
- [ ] Conferir cadastro completo pela tela (bloqueado pelo código de confirmação do aparelho)
- [ ] Publicar somente mediante solicitação

## Modo Escuta · guardar áudio
- [x] Preservar gravações ao vivo e arquivos enviados ao salvar o caso, com acesso privado
- [x] Permitir ouvir e baixar no histórico e no caso
- [x] 14 testes; áudio fictício salvo, relido, reproduzido e baixado com sessão real; envio com dono diferente recusado e teste removido
- [ ] Conferir o fluxo completo pela tela (bloqueado pelo código de confirmação do aparelho)
- [ ] Publicar somente mediante solicitação

## Modo Operador
- [x] Escopo e 4 pilares aprovados (documentos, exames, burocracia, encaminhamento)
- [x] Menu lateral "Central de operações" com 3 subitens e barra de 13 ações
- [x] Regras do servidor, escolha de IA por ação e atalhos para o assistente indicado; 8 testes
- [ ] Publicar a função do chat (aguardando autorização) e testar respostas reais
- [ ] Conferir a tela logado (bloqueado pela confirmação do aparelho por código)
- [ ] Publicar o site somente mediante solicitação

## Clínicus · Professor clínico
- [x] Escopo e cinco estilos aprovados pelo usuário
- [x] Construir contexto educativo isolado de anamnese, relatório e outros assistentes
- [x] Validar seleção, exclusividade e restauração com 16 testes; conferir respostas reais nos cinco estilos
- [ ] Concluir revisão clínica: respostas ainda podem afirmar mecanismos não confirmados em casos graves
- [ ] Validar envio e reabertura pela tela autenticada (bloqueado pela confirmação do aparelho por código de e-mail)
- [ ] Publicar somente mediante solicitação explícita do usuário

## Concluído — Examinus · Modo Interpretador (V1 RX tórax)
- [x] Migration: `messages.metadata` JSONB
- [x] Módulo compartilhado `_shared/radiology-interpreter.ts` (validação, multimodal, prompt ABCDE)
- [x] Módulo compartilhado `_shared/prompt-shield.ts`
- [x] Edge Function `radiograph-interpret` (auth + acesso + shield + SSE + ai-logger) — implantada, 401 sem sessão, expõe `X-Radiology-Output-Mode`
- [x] `supabase/config.toml` (verify_jwt = true)
- [x] Cliente `src/lib/radiologyInterpreter.ts` (regras puras) + 24 testes
- [x] AgentChat: toggle "Interpretador" (desktop + mobile), exclusividade com Consultor, fila de radiografias com preview/remoção, envio sem texto, upload no bucket privado → `evidences` → chamada por IDs, streaming, persistência com metadata, chips na bolha, reidratação de contexto por conversa, recuperação de erro (devolve imagens à fila)
- [x] adminMetrics / admin-posthog mapping (`radiograph-interpret` → examinus)
- [x] Vitest 179/179 · tsgo OK · lint sem novos erros
- [x] NÃO publicado em produção (apenas função implantada no backend)

## Concluído (aguardando validação do usuário) — Clínicus · Interpretador de ECG (V1)
- [x] Núcleo `_shared/ecg-interpreter.ts` (`ECG_MODEL` isolado = gemini-3.1-pro-preview, temp 0.1, validação, multimodal `image_url`, prompt ECG com checklist interno nunca impresso, resposta direta em perguntas de seguimento)
- [x] Edge Function `ecg-interpret` (auth + requirePlatformAccess + shield + rate limit + SSE + ai-logger assistant=clinicus) — implantada, 401 sem sessão
- [x] `supabase/config.toml` (verify_jwt = true) · mapping `ecg-interpret -> clinicus` (adminMetrics + admin-posthog implantado)
- [x] Cliente `src/lib/ecgInterpreter.ts` (exclusividade Anamnese/Relatório/Interpretador, fila, metadata, executeOnce)
- [x] Workspace `EcgInterpreterWorkspace.tsx` (dropzone, 2 painéis desktop 42/58, card mobile colapsável, zoom, follow-ups)
- [x] AgentChat: pílula "Interpretador" no Clínicus (desktop + mobile), envio sem OCR, persistência `ecg_evidence_ids`, signed URLs na reabertura
- [x] 53 testes de contrato · Vitest 239/239 · tsgo OK · build OK · eslint sem regressão (baseline 6 erros/1 aviso em AgentChat)
- [x] E2E autenticado no preview (ECG 12 derivações CC BY) — PASS: envio só imagem, laudo, reabertura via Histórico com mesma evidence, pergunta direta, 1 INSERT por envio, sem OCR, logs sem conteúdo clínico · QA apagado, 0 resíduos
- [ ] NÃO publicar frontend até validação do usuário

## Próximos passos
- [ ] Unificar prompt shield do `agent-chat` com `_shared/prompt-shield.ts`
- [ ] Interpretadores (RX/ECG): botão "Avaliação rápida / Laudo completo" explícito ao lado do envio (hoje detecta pelo texto)
- [ ] Interpretador ECG: ao reabrir o Clínicus, oferecer atalho "Continuar última interpretação" (hoje a reabertura passa pelo Histórico)
- [ ] Interpretador ECG: comparação seriada com 2+ traçados validada em E2E (suporte já existe no prompt/UI)
- [ ] Interpretador RX: ampliar para outras modalidades (RX abdome, membros) após validação clínica

## Em andamento — Examinus · ECG como modalidade de primeira classe do Interpretador
- [ ] `src/lib/interpreterModality.ts`: modalidade (radiografia|ECG), detecção AUXILIAR e conservadora (somente pistas textuais explícitas — nunca proporção da imagem), aplicação que respeita escolha manual, cópia por modalidade
- [ ] AgentChat/Examinus: seletor de modalidade sempre visível e corrigível antes do envio; roteamento de envio e de seguimento para `radiograph-interpret` ou `ecg-interpret`; metadados e origem por modalidade; reidratação após reload
- [ ] PDF aceito nos dois interpretadores (páginas renderizadas como imagem original no cliente; nunca OCR)
- [ ] Clínicus mantém o Interpretador de ECG existente, sem alteração de comportamento
- [ ] Testes puros + vitest completo + tsgo + build + lint dos arquivos tocados + E2E autenticado com usuário QA descartável e limpeza total
- [ ] NÃO publicar antes do relatório dos gates

## Em andamento — Cabeçalho único dos assistentes
- [x] Unificar identidade, caso e ações do assistente no cabeçalho principal
- [x] Remover a faixa interna duplicada sem retirar funções
- [x] Validar desktop e mobile: caso, histórico, nova conversa, Foco e Workflow

ARTE FINAL — CARROSSEL CLÍNICO
- [x] Revisar 8 artes quadradas com exemplos clínicos mais densos
- [x] Criar 6 variações verticais para feed 4:5
- [x] Criar 6 variações para stories 9:16
- [x] Inspecionar textos, margens e coerência do conjunto

## Bônus Arsenal Med automático
- [x] MedStation avisa o Arsenal Med e confirma a referência (função de verificação + webhook)
- [ ] Publicar as funções (aguardando autorização)
- [ ] Arsenal Med: receber o aviso, pedir CPF ao criar acesso, prazo de 12 meses (feito no projeto do Arsenal Med)
- [ ] Reenviar o bônus dos 2 anuais atuais depois que o Arsenal Med estiver pronto

## Acervo pessoal · Pacientes e documentos
- [x] Sidebar com 4 cartões (Pacientes, Cofre, Prescrições, Requisições)
- [x] Meus Pacientes: resumo, casos por paciente, iniciar atendimento
- [x] Cabeçalho profissional nas Configurações; impressão de receita (simples e controle especial) e requisição
- [x] Etiquetas clínicas, alergias, filtro Ativos/Arquivados; alerta de alergia e modelos de receita
- [ ] Vincular resposta de assistente a um paciente
- [ ] Bloco de assinatura com QR Code de validação
- [ ] Conferir telas logado (bloqueado pela confirmação do aparelho por código)
- [ ] Publicar somente mediante solicitação

## Modo Rotineiro · Carpe Diem com arquivos/voz + Round multiprofissional
- [x] Campo do Carpe Diem: ditado e anexo de foto/PDF (paciente e evolução avulsa); regra de fidelidade no Carpe Diem
- [x] Botão "Gravar round" por setor: gravação até 90 min em partes, transcrição integral, áudio guardado
- [x] Organização por paciente em tópicos, "Não identificado" com escolha de leito, bloco no paciente e "Usar na evolução de hoje"
- [x] Marca "Round" no mapa de leitos e "Rounds anteriores" com áudio e transcrição; 6 testes
- [ ] Implantar as funções round-transcribe, round-structure e carpe-diem-round (aguardando autorização)
- [ ] Testar gravação real com microfone (bloqueado: precisa das funções implantadas e de um aparelho com microfone)
