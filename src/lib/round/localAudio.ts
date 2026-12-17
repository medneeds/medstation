// Cópia do áudio do round neste aparelho, segundo a segundo. Se a página fechar ou a internet cair, nada se perde.
// Sai daqui assim que a parte foi enviada e transcrita.
const DB = "ms-round", CHUNKS = "chunks", META = "meta";

const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => { r.result.createObjectStore(CHUNKS); r.result.createObjectStore(META); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
async function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  try {
    const db = await open();
    return await new Promise<T | undefined>((ok, no) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => { db.close(); ok(req ? req.result : undefined); };
      tx.onerror = tx.onabort = () => { db.close(); no(tx.error); };
    });
  } catch (e) { console.warn("[round] sem cópia local:", e); return undefined; }
}
const range = (id: string, part?: number) => part === undefined ? IDBKeyRange.bound([id], [id, []]) : IDBKeyRange.bound([id, part], [id, part, []]);

export const saveChunk = (id: string, part: number, seq: number, blob: Blob) => run(CHUNKS, "readwrite", (s) => s.put(blob, [id, part, seq]));
export const dropPart = (id: string, part: number) => run(CHUNKS, "readwrite", (s) => s.delete(range(id, part)));
export async function readPart(id: string, part: number, type: string): Promise<Blob | null> {
  const list = await run<Blob[]>(CHUNKS, "readonly", (s) => s.getAll(range(id, part)));
  return list?.length ? new Blob(list, { type }) : null;
}
export const saveMeta = (id: string, meta: unknown) => run(META, "readwrite", (s) => s.put(meta, id));
export const readMetas = async <T,>(): Promise<T[]> => (await run<T[]>(META, "readonly", (s) => s.getAll())) ?? [];
export async function forget(id: string) {
  await run(CHUNKS, "readwrite", (s) => s.delete(range(id)));
  await run(META, "readwrite", (s) => s.delete(id));
}
