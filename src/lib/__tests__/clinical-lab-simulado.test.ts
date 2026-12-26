// Bateria completa do Clinical Lab sem rede, sem conta e sem custo: um servidor simulado
// aplica o mesmo contrato da studio-chat (200 com placar, 422 fora do formato, 502 falha)
// e a nota vem do scorePilot real, sobre respostas de modelo inventadas.
import { describe, expect, it } from "vitest";
import { PILOT_CASES, PILOT_MODEL_IDS, PILOT_VERSION, scorePilot, type PilotModel } from "../../../supabase/functions/studio-chat/pilot";
import { byCategory, labQueue, runLabCall, summarizeLab, type LabInvoke, type LabResult } from "../clinicalLab";

type Reply = { status: 200; raw: string } | { status: 502 } | { status: "rede" };
const httpError = (body: unknown) => ({ data: null, error: { context: { json: async () => body } } });

function fakeServer(reply: (caseId: string, model: PilotModel) => Reply): { invoke: LabInvoke; calls: Record<string, unknown>[] } {
  const calls: Record<string, unknown>[] = [];
  const invoke: LabInvoke = async body => {
    calls.push(body);
    const c = PILOT_CASES.find(x => x.id === body.caseId)!;
    const r = reply(c.id, body.pilotModel as PilotModel);
    if (r.status === "rede") throw new Error("offline");
    if (r.status === 502) return httpError({ error: "Modelo indisponível. Nenhum modelo substituto foi usado." });
    const score = scorePilot(c, r.raw);
    if (!score) return httpError({ error: "Saída fora do formato experimental; resultado bloqueado.", format: true });
    return { data: { ...score, pilotVersion: PILOT_VERSION, model: `sim/${body.pilotModel}`, pilotModel: body.pilotModel, caseId: c.id, latencyMs: 1000, costUsd: body.pilotModel === "medgemma" ? 0 : 0.001 }, error: null };
  };
  return { invoke, calls };
}

async function battery(invoke: LabInvoke, models: PilotModel[]) {
  const out: LabResult[] = [];
  for (const it of labQueue(models, "todas")) out.push(await runLabCall(invoke, it.caseId, it.pilotModel));
  return out;
}

describe("Clinical Lab: bateria simulada ponta a ponta", () => {
  it("modelo perfeito acerta 24/24 em todas as categorias, inclusive com bloco ```json", async () => {
    const { invoke, calls } = fakeServer((id) => {
      const c = PILOT_CASES.find(x => x.id === id)!;
      return { status: 200, raw: id.length % 2 ? JSON.stringify(c.expected) : "```json\n" + JSON.stringify(c.expected) + "\n```" };
    });
    const results = await battery(invoke, ["forte"]);
    expect(summarizeLab(results, ["forte"])[0]).toMatchObject({ total: 24, acertos: 24, erros: 0, formato: 0, falhas: 0, taxa: 1 });
    expect(byCategory(results, ["forte"])).toHaveLength(8);
    // só o caso fictício do catálogo vai ao servidor: nada de texto livre, conta ou paciente
    for (const b of calls) expect(Object.keys(b).sort()).toEqual(["caseId", "confirmed", "pilot", "pilotModel"]);
  });

  it("separa erro do modelo, saída fora do formato e falha de infraestrutura", async () => {
    const { invoke } = fakeServer((id, m) => {
      const c = PILOT_CASES.find(x => x.id === id)!;
      if (m === "medgemma" && id === "ausente-prescricao") return { status: 502 };
      if (m === "medgemma" && id === "ausente-sinais") return { status: "rede" };
      if (m === "rapido" && id.startsWith("kdigo")) return { status: 200, raw: '["kdigo_1"]' };          // erra o estágio
      if (m === "rapido" && id === "exames-imagem") return { status: 200, raw: "Os exames com laudo são: tc" }; // texto solto
      if (m === "clinico" && id === "alergia-dipirona") return { status: 200, raw: '["paracetamol"]' }; // não liga metamizol à dipirona
      if (m === "clinico" && id === "tendencia-queda") return { status: 200, raw: '["inventado"]' };    // código fora das opções
      return { status: 200, raw: JSON.stringify(c.expected) };
    });
    const models: PilotModel[] = ["rapido", "clinico", "medgemma"];
    const results = await battery(invoke, models);
    const [rapido, clinico, medgemma] = summarizeLab(results, models);
    expect(rapido).toMatchObject({ acertos: 20, erros: 3, formato: 1, falhas: 0 });
    expect(clinico).toMatchObject({ acertos: 22, erros: 1, formato: 1, falhas: 0 });
    expect(medgemma).toMatchObject({ acertos: 22, erros: 0, formato: 0, falhas: 2, taxa: 1, custoUsd: 0 });
    expect(results.find(r => r.pilotModel === "medgemma" && r.caseId === "ausente-sinais")?.message).toBe("Falha de conexão.");
    const kdigo = byCategory(results, models).find(r => r.category === "kdigo")!;
    expect(kdigo.cells.rapido).toEqual({ acertos: 0, avaliadas: 3 });
  });

  it("recusa resposta de outro caso ou de outro modelo", async () => {
    const invoke: LabInvoke = async b => ({ data: { selected: [], matches: true, caseId: "outro", pilotModel: b.pilotModel }, error: null });
    expect((await runLabCall(invoke, "kdigo-2", "forte")).outcome).toBe("falha");
  });

  it("a bateria completa nos 4 modelos tem 96 chamadas", () => {
    expect(labQueue([...PILOT_MODEL_IDS], "todas")).toHaveLength(96);
  });
});
