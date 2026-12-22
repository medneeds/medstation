// Fotos e imagens anexadas no chat dos assistentes e no Studio vão DIRETO para o modelo multimodal,
// como no ChatGPT e no Gemini. Antes cada imagem passava por um OCR que só transcrevia
// texto (foto sem texto virava nada) e o assistente nunca via a imagem.
// Sem imports nem Deno: o frontend usa os mesmos limites e o Vitest testa as regras.

export const MAX_CHAT_IMAGES = 6;
/** Maior lado depois da compressão no navegador. */
export const CHAT_IMAGE_MAX_SIDE = 2048;
/** Teto por imagem já em data URL (~2,6 MB de arquivo). */
export const MAX_CHAT_IMAGE_CHARS = 3_500_000;

const DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** Lista válida de imagens, [] quando não veio nada, ou null quando o pedido é inválido. */
export function parseChatImages(value: unknown): string[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_CHAT_IMAGES) return null;
  for (const v of value) {
    if (typeof v !== "string" || v.length > MAX_CHAT_IMAGE_CHARS || !DATA_URL.test(v)) return null;
  }
  return value as string[];
}

export const CHAT_IMAGE_RULES = `IMAGENS ANEXADAS
- O médico anexou imagem(ns) nesta mensagem. Leia direto delas: laudos, exames, prescrições, monitores, fotos de lesões, ECG ou documentos.
- Transcreva números, unidades, datas e nomes exatamente como aparecem. Trecho ilegível: escreva [ilegível], nunca adivinhe.
- Descreva só o que se vê; o que a imagem não permite afirmar fica como dúvida para o médico conferir.
- Siga normalmente as regras e o formato do modo ativo, usando o conteúdo da imagem como dado do caso.`;

type ChatMessage = { role?: unknown; content?: unknown };

/** Coloca as imagens na última mensagem do médico, no formato multimodal do OpenRouter. */
export function attachImagesToLastUser<T extends ChatMessage>(messages: T[], images: string[]): Array<T | (Omit<T, "content"> & { content: unknown[] })> {
  if (images.length === 0) return messages;
  let idx = -1;
  for (let i = messages.length - 1; i >= 0; i--) if (messages[i]?.role === "user") { idx = i; break; }
  if (idx < 0) return messages;
  const text = typeof messages[idx].content === "string" && (messages[idx].content as string).trim()
    ? messages[idx].content as string
    : "Analise a(s) imagem(ns) anexada(s).";
  const parts = [{ type: "text", text }, ...images.map((url) => ({ type: "image_url", image_url: { url } }))];
  return messages.map((m, i) => (i === idx ? { ...m, content: parts } : m));
}
