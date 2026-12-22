import { describe, expect, it } from "vitest";
import { attachImagesToLastUser, MAX_CHAT_IMAGES, parseChatImages } from "../../../supabase/functions/_shared/chat-images";
import { fitSize, messageWithImages } from "../chatImages";

const IMG = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

describe("imagens no chat vão direto para o modelo", () => {
  it("aceita até 6 imagens JPEG/PNG/WebP em data URL e recusa o resto", () => {
    expect(parseChatImages(undefined)).toEqual([]);
    expect(parseChatImages([IMG, "data:image/png;base64,iVBORw0KGgo="])).toHaveLength(2);
    expect(parseChatImages(Array(MAX_CHAT_IMAGES + 1).fill(IMG))).toBeNull();
    for (const bad of ["https://x.com/a.jpg", "data:image/gif;base64,R0lG", "data:text/html;base64,PGI+", 3, "data:image/jpeg;base64,abc def"]) {
      expect(parseChatImages([bad])).toBeNull();
    }
    expect(parseChatImages("x")).toBeNull();
  });

  it("coloca as imagens só na última mensagem do médico", () => {
    const msgs = [{ role: "user", content: "antes" }, { role: "assistant", content: "ok" }, { role: "user", content: "o que mostra?" }];
    const out = attachImagesToLastUser(msgs, [IMG]);
    expect(out[0]).toEqual(msgs[0]);
    expect(out[2].content).toEqual([{ type: "text", text: "o que mostra?" }, { type: "image_url", image_url: { url: IMG } }]);
    expect(attachImagesToLastUser(msgs, [])).toBe(msgs);
  });

  it("reduz a foto mantendo a proporção e marca a imagem no histórico", () => {
    expect(fitSize(4032, 3024)).toEqual({ width: 2048, height: 1536 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(messageWithImages("", 1)).toBe("[📷 1 imagem anexada]");
    expect(messageWithImages("leia", 2)).toBe("leia\n\n[📷 2 imagens anexadas]");
  });
});
