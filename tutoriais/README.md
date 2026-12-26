# Tutoriais MedStation (Remotion)

Vídeos curtos (cerca de 1 minuto, 1920×1080) que explicam um recurso por vez. As telas são redesenhadas com o tema escuro e o vidro do app. Não são capturas de tela, e o caso clínico mostrado é fictício. A narração usa a voz do Artur no ElevenLabs ("Artur Batista Voz"). Não há trilha musical, só efeitos sonoros discretos.

| # | Vídeo | Composição | Situação |
|---|-------|------------|----------|
| 01 | Modo Escuta | `modo-escuta`, `modo-escuta-stories` | pronto |
| 02 | Assistentes clínicos | `assistentes`, `assistentes-stories` | pronto |
| 03 | Modo Rotineiro | `modo-rotineiro`, `modo-rotineiro-stories` | pronto |
| 04 | Clínicus | `clinicus`, `clinicus-stories` | pronto |
| 05 | Examinus | `examinus`, `examinus-stories` | pronto |
| 06 | Mediscuss | `mediscuss`, `mediscuss-stories` | pronto |
| 07 | Modo Studio | — | a fazer |

## Como renderizar

```bash
npm install --registry=https://registry.npmjs.org
python3 scripts/sfx.py public/sfx        # efeitos sonoros (sintetizados, sem música)
node scripts/render.mjs modo-escuta --out out/raw.mp4
scripts/master.sh out/raw.mp4 out/01-modo-escuta.mp4   # áudio a -14 LUFS, padrão de redes sociais
node scripts/render.mjs modo-escuta --stills 300,900   # quadros de conferência
```

As fontes ficam em `public/fonts`, porque o navegador do render não baixa direto do Google Fonts.

## Estrutura

- `src/theme.ts`: tokens do tema escuro de `src/index.css` e as fontes do app (Inter Tight, Fraunces, JetBrains Mono).
- `src/ui/`: cabeçalho do app (TopNav), tela Modos, câmera, cursor, etiqueta de passo e legendas.
- `src/escuta/`: a tela do Modo Escuta (fiel a `ConsultationMode.tsx`), o caso fictício, a marcação de tempo de cada palavra da narração e a linha do tempo.
- `public/audio/escuta-narracao.mp3`: narração gerada no ElevenLabs (modelo eleven_v4).

## Roteiro 01 · Modo Escuta (52,8 s de voz)

> Este é o Modo Escuta da MedStation. Você conversa com o paciente… e a consulta vira documento.
> Para começar, abra Modos e toque em Modo Escuta.
> Escolha o contexto do atendimento: consultório, emergência, PSF ou nota SOAP. A especialidade é detectada sozinha.
> Com a permissão do paciente, toque em Iniciar gravação. A transcrição aparece ao vivo, separando médico e paciente.
> Enquanto vocês conversam, a anamnese vai se montando, seção por seção.
> Terminou? Toque em Finalizar. A MedStation revisa o áudio completo, entrega o documento pronto… e ainda sugere a receita no Prescriptus.
> Depois, é só copiar para o prontuário, enviar ao Clínicus, ou salvar o caso.
> Gravou a consulta antes? Use Enviar áudio.
> Modo Escuta. Você atende. A MedStation escreve.

## Roteiro 02 · Assistentes clínicos (55 s de voz)

> Estes são os Assistentes clínicos da MedStation. Doze especialistas de bolso, cada um feito para uma tarefa do plantão.
> Toque em Assistentes, no menu de cima. Eles estão separados por tarefa: documentar, decidir e discutir.
> Escolha um. Ao lado, você vê o que ele faz e como usar.
> No Clínicus, cole ou dite os dados soltos do atendimento. Toque em Enviar… e a anamnese volta organizada, pronta para o prontuário.
> No Gasometrus, cole os valores da gasometria. Em segundos: o distúrbio, a compensação e a conduta.
> O Examinus resume exames por texto, foto ou PDF, e destaca só o que está alterado.
> E o Prescriptus sugere a prescrição, com dose, via e ajuste renal.
> Para começar mais rápido, toque em uma sugestão. Copie a resposta com um clique, e sempre revise antes de usar.
> Assistentes clínicos. Você decide. A MedStation agiliza.

## Roteiro 03 · Modo Rotineiro (49 s de voz)

> Este é o Modo Rotineiro da MedStation. A visita da enfermaria ou da UTI, leito por leito, sem refazer tudo todo dia.
> Abra Modos e toque em Mapa de leitos. Você vê seus leitos, quem está internado e o que falta evoluir. Toque no paciente.
> No Carpe Diem, diga só o que mudou hoje: febre à noite, quinto dia de meropenem, desmame de noradrenalina. Ele atualiza a evolução de ontem com as novidades de hoje. Revise e toque em Concluir evolução.
> No round multiprofissional, toque em Gravar round, e diga o leito ao passar para o próximo paciente. No final, cada paciente recebe os tópicos discutidos, prontos para usar na evolução.
> Deu alta? O histórico fica no Arquivo de altas. Modo Rotineiro. A visita de hoje começa de onde a de ontem parou.

## Vídeos 04 a 06 · assistentes dedicados

Os três usam `src/pro/` (chat completo com barra de ajustes, menus abertos, painel de sugestões, comprimir e Interpretador) e mostram as opções reais do app.

- **04 Clínicus (66 s de voz):** Anamnese com os 11 contextos; Relatório com tipo, finalidade e destino da passagem de caso; Professor com os 5 estilos; Sugestões para o caso; comprimir para 75/50/25%. A narração veio sem tempos por palavra, então `src/clinicus/words.ts` foi estimado pelas pausas (ffmpeg silencedetect).
- **05 Examinus (53,6 s de voz):** colar ou enviar PDF/foto; ajustes de saída (separar com |, horário, só alterados, impressão clínica, compacto); Consultor (exames obrigatórios x dispensáveis, painel, o que é/preparo/contraindicações); Interpretador de radiografia e ECG, até 4 imagens.
- **06 Mediscuss (49,8 s de voz):** os 8 modos e as 9 especialidades; parecer completo para a nefrologia; solicitação de UTI; nada inventado além do caso.
