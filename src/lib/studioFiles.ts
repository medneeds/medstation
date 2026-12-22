// Leitura de fotos, PDFs e documentos para o Studio, usando as mesmas funções de leitura dos assistentes.
import { supabase } from "@/integrations/supabase/client";
import { MIN_PDF_TEXT_CHARS, pdfTextPages, pdfToImages } from "@/utils/pdfToImages";
import { compressImage, messageWithImages } from "@/lib/chatImages";

export const STUDIO_FILE_ACCEPT = "image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md";
const DOC_EXT = ["doc", "docx", "ppt", "pptx", "xls", "xlsx"];

const toBase64 = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onloadend = () => resolve(String(r.result).split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });

async function invokeText(fn: string, body: Record<string, unknown>, name: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error || !data?.text) throw new Error(data?.error || `Não consegui ler ${name}`);
  return String(data.text);
}

export type StudioAttachment = { id: string; name: string; text: string; image?: string };

/** Lê o arquivo: foto vira imagem comprimida (vai direto para a IA); o resto vira texto. */
export async function readStudioAttachment(file: File): Promise<StudioAttachment> {
  if (file.type.startsWith("image/")) {
    const img = await compressImage(file);
    return { id: img.id, name: img.name, text: "", image: img.dataUrl };
  }
  return { id: `${Date.now()}-${file.name}`, name: file.name, text: await readStudioFile(file) };
}

/** Devolve o texto lido do arquivo. Lança erro com mensagem para o médico. */
export async function readStudioFile(file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (file.type.startsWith("image/")) {
    return invokeText("extract-file-text", { file: await toBase64(file), fileName: file.name, mimeType: file.type || "image/jpeg" }, file.name);
  }
  if (file.type === "application/pdf" || ext === "pdf") {
    // PDF digital: camada de texto na hora, sem IA. Só páginas escaneadas vão para o OCR.
    const { pages: layer } = await pdfTextPages(file, 30);
    const out = layer.map((t) => (t.length >= MIN_PDF_TEXT_CHARS ? t : ""));
    const scanned = out.flatMap((t, i) => (t ? [] : [i + 1]));
    if (scanned.length) {
      const pages = await pdfToImages(file, { scale: 2, quality: 0.88, maxPages: 30, only: scanned });
      let cursor = 0;
      await Promise.all(Array.from({ length: Math.min(4, pages.length) }, async () => {
        while (cursor < pages.length) {
          const p = pages[cursor++];
          try { out[p.pageNumber - 1] = await invokeText("extract-file-text", { file: p.base64, fileName: `${file.name}-p${p.pageNumber}.jpg`, mimeType: p.mimeType }, file.name); }
          catch { out[p.pageNumber - 1] = `[Não consegui ler a página ${p.pageNumber}]`; }
        }
      }));
    }
    return out.map((t, i) => `PÁGINA ${i + 1}\n${t.trim()}`).join("\n\n");
  }
  if (DOC_EXT.includes(ext)) {
    return invokeText("process-document", { file: await toBase64(file), fileName: file.name, mimeType: file.type }, file.name);
  }
  if (ext === "txt" || ext === "md") return file.text();
  throw new Error(`.${ext} não é aceito. Use foto, PDF, Word, PowerPoint, Excel ou texto.`);
}

/** Junta a mensagem e os anexos lidos, respeitando o limite de caracteres. */
export function composeStudioMessage(text: string, attachments: { name: string; text: string; image?: string }[], max: number): string {
  const files = attachments.filter((a) => !a.image);
  const images = attachments.length - files.length;
  const parts = [text.trim(), ...files.map((a) => `ANEXO: ${a.name}\n\n${a.text.trim()}`)].filter(Boolean);
  const joined = parts.join("\n\n---\n\n");
  const body = joined.length > max - 40 ? `${joined.slice(0, max - 80)}\n\n[Anexo cortado pelo tamanho]` : joined;
  return messageWithImages(body, images);
}
