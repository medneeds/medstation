// Fotos anexadas no chat dos assistentes: comprimidas no navegador e enviadas direto
// para o modelo multimodal (limites e regras em supabase/functions/_shared/chat-images.ts).
import { CHAT_IMAGE_MAX_SIDE, MAX_CHAT_IMAGE_CHARS, MAX_CHAT_IMAGES } from "../../supabase/functions/_shared/chat-images";

export { MAX_CHAT_IMAGES };

export interface ChatImage { id: string; name: string; dataUrl: string; size: number }

/** Lado maior limitado, mantendo a proporção. */
export function fitSize(width: number, height: number, max = CHAT_IMAGE_MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Linha que fica no histórico no lugar da imagem (a conversa salva só texto). */
export function imageMarker(count: number): string {
  return count === 1 ? "[📷 1 imagem anexada]" : `[📷 ${count} imagens anexadas]`;
}

/** Texto enviado e salvo: o que o médico digitou + o marcador das imagens. */
export function messageWithImages(text: string, count: number): string {
  if (count === 0) return text;
  const t = text.trim();
  return t ? `${t}\n\n${imageMarker(count)}` : imageMarker(count);
}

/** Reduz a foto (celular manda 4–12 MB) para JPEG de até 2048 px: sobe rápido e o modelo lê igual. */
export async function compressImage(file: File): Promise<ChatImage> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  let source: CanvasImageSource; let w: number; let h: number;
  if (bitmap) { source = bitmap; w = bitmap.width; h = bitmap.height; }
  else {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error(`Não consegui abrir ${file.name}`)); i.src = url;
      });
      source = img; w = img.naturalWidth; h = img.naturalHeight;
    } finally { URL.revokeObjectURL(url); }
  }
  const out = fitSize(w, h);
  const canvas = document.createElement("canvas");
  canvas.width = out.width; canvas.height = out.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Navegador sem suporte para imagem");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, out.width, out.height); // PNG transparente vira fundo branco
  ctx.drawImage(source, 0, 0, out.width, out.height);
  bitmap?.close();
  let quality = 0.85;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  while (dataUrl.length > MAX_CHAT_IMAGE_CHARS && quality > 0.5) { quality -= 0.1; dataUrl = canvas.toDataURL("image/jpeg", quality); }
  if (dataUrl.length > MAX_CHAT_IMAGE_CHARS) throw new Error(`${file.name} ficou grande demais mesmo comprimida`);
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: file.name || "imagem.jpg", dataUrl, size: Math.round(dataUrl.length * 0.75) };
}
