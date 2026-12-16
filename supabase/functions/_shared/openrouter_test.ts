import { deepStrictEqual as assertEquals } from "node:assert";
import { BACKUP_MODEL, buildBody, CLINICAL_MODEL, DEFAULT_MAX_TOKENS, fallbackMetadata, FAST_MODEL, openRouterChat, servedModel, STRONG_MODEL } from "./openrouter.ts";

function fakeFetch(statuses: number[]) {
  const calls: Array<Record<string, unknown>> = [];
  const impl = ((_url: string, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)));
    const status = statuses[calls.length - 1] ?? 200;
    return Promise.resolve(new Response(status === 200 ? '{"choices":[]}' : '{"error":"x"}', { status }));
  }) as unknown as typeof fetch;
  return { impl, calls };
}

const msgs = [{ role: "user" as const, content: "caso" }];

Deno.test("sempre envia teto de resposta", () => {
  assertEquals(buildBody({ model: STRONG_MODEL, messages: msgs }, STRONG_MODEL).max_tokens, DEFAULT_MAX_TOKENS);
  assertEquals(buildBody({ model: STRONG_MODEL, messages: msgs, max_tokens: 500 }, STRONG_MODEL).max_tokens, 500);
});

Deno.test("402 no modelo forte cai para o clínico (caso Mediscuss 13/12)", async () => {
  const { impl, calls } = fakeFetch([402, 200]);
  const r = await openRouterChat({ model: STRONG_MODEL, messages: msgs, stream: true }, { fetchImpl: impl, key: "k" });
  assertEquals(r.response.status, 200);
  assertEquals(r.fellBack, true);
  assertEquals(r.firstStatus, 402);
  assertEquals(calls.map((c) => c.model), [STRONG_MODEL, CLINICAL_MODEL]);
  assertEquals(calls[1].stream, true);
});

Deno.test("erro do pedido (400) não troca de modelo", async () => {
  const { impl, calls } = fakeFetch([400]);
  const r = await openRouterChat({ model: STRONG_MODEL, messages: msgs }, { fetchImpl: impl, key: "k" });
  assertEquals(r.response.status, 400);
  assertEquals(calls.length, 1);
});

Deno.test("Google recusando a conta (403 via 502) cai para outro provedor (caso 15/12)", async () => {
  const { impl, calls } = fakeFetch([502, 200]);
  const r = await openRouterChat({ model: FAST_MODEL, messages: msgs }, { fetchImpl: impl, key: "k" });
  assertEquals(r.response.status, 200);
  assertEquals(calls.map((c) => c.model), [FAST_MODEL, BACKUP_MODEL]);
});

Deno.test("forte → clínico → rápido → reserva", async () => {
  const { impl, calls } = fakeFetch([402, 402, 403, 200]);
  const r = await openRouterChat({ model: STRONG_MODEL, messages: msgs }, { fetchImpl: impl, key: "k" });
  assertEquals(r.response.status, 200);
  assertEquals(calls.map((c) => c.model), [STRONG_MODEL, CLINICAL_MODEL, FAST_MODEL, BACKUP_MODEL]);
});

Deno.test("fallbackModel null desliga a reserva", async () => {
  const { impl, calls } = fakeFetch([429]);
  const r = await openRouterChat({ model: FAST_MODEL, messages: msgs }, { fetchImpl: impl, key: "k", fallbackModel: null });
  assertEquals(r.response.status, 429);
  assertEquals(calls.length, 1);
});

Deno.test("falha de rede vira 503 e tenta a reserva", async () => {
  let n = 0;
  const impl = (() => (++n === 1 ? Promise.reject(new Error("down")) : Promise.resolve(new Response("{}")))) as unknown as typeof fetch;
  const r = await openRouterChat({ model: STRONG_MODEL, messages: msgs }, { fetchImpl: impl, key: "k" });
  assertEquals(r.fellBack, true);
  assertEquals(r.firstStatus, 503);
});

Deno.test("reserva gpt-5 vai com raciocínio mínimo; o modelo pedido não muda", () => {
  assertEquals(buildBody({ model: FAST_MODEL, messages: msgs }, BACKUP_MODEL).reasoning, { effort: "minimal" });
  assertEquals(buildBody({ model: FAST_MODEL, messages: msgs }, FAST_MODEL).reasoning, undefined);
});

Deno.test("o rastro diz quem respondeu quando a reserva assume", async () => {
  const { impl } = fakeFetch([403, 200]);
  const { response } = await openRouterChat({ model: FAST_MODEL, messages: msgs }, { fetchImpl: impl, key: "k" });
  assertEquals(servedModel(response, FAST_MODEL), BACKUP_MODEL);
  assertEquals(fallbackMetadata(response), { fallback_from: FAST_MODEL, first_status: 403 });
});

Deno.test("sem troca, o rastro mantém o modelo pedido e não cria metadados", async () => {
  const { impl } = fakeFetch([200]);
  const { response } = await openRouterChat({ model: STRONG_MODEL, messages: msgs }, { fetchImpl: impl, key: "k" });
  assertEquals(servedModel(response, STRONG_MODEL), STRONG_MODEL);
  assertEquals(fallbackMetadata(response), {});
  assertEquals(servedModel(new Response(), "x"), "x");
});
