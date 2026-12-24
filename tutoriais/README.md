# Tutoriais MedStation (Remotion)

Vídeos curtos (cerca de 1 minuto, 1920×1080) que explicam um recurso por vez. As telas são redesenhadas com o tema escuro e o vidro do app. Não são capturas de tela, e o caso clínico mostrado é fictício. A narração usa a voz do Artur no ElevenLabs ("Artur Batista Voz"). Não há trilha musical, só efeitos sonoros discretos.

| # | Vídeo | Composição | Situação |
|---|-------|------------|----------|
| 01 | Modo Escuta | `modo-escuta` | pronto |
| 02 | Assistentes clínicos | — | a fazer |
| 03 | Modo Studio | — | a fazer |
| 04 | Modo Rotineiro | — | a fazer |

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
