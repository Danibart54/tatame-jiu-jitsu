import { chaveLocal } from './privacidade.ts';
// Fotos do corpo: ficam só neste aparelho (IndexedDB). Não sincronizam, não entram no backup comum e nunca vão para o repositório.
export type Pose = 'frente' | 'lado' | 'costas';
export interface FotoCorpo { id: string; data: string; pose: Pose; blob: Blob; peso: number | null }

const abrir = () => new Promise<IDBDatabase>((ok, nao) => {
  const p = indexedDB.open(chaveLocal('prato-fotos'), 1);
  p.onupgradeneeded = () => p.result.createObjectStore('fotos', { keyPath: 'id' }).createIndex('data', 'data');
  p.onsuccess = () => ok(p.result);
  p.onerror = () => nao(p.error);
});
const usar = async <T,>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await abrir();
  try { return await new Promise<T>((ok, nao) => { const t = db.transaction('fotos', modo), r = fn(t.objectStore('fotos')); t.oncomplete = () => ok(r.result); t.onerror = () => nao(t.error); t.onabort = () => nao(t.error ?? Error('sem espaço')); }); } finally { db.close(); }
};
export const POSES: Record<Pose, string> = { frente: 'Frente', lado: 'Lado', costas: 'Costas' };
export const listar = async () => (await usar<FotoCorpo[]>('readonly', (s) => s.getAll())).sort((a, b) => (a.data < b.data ? -1 : 1));
export const guardar = (data: string, pose: Pose, blob: Blob, peso?: number) => usar('readwrite', (s) => s.put({ id: `${data}.${pose}`, data, pose, blob, peso: peso ?? null }));
export const excluir = (id: string) => usar('readwrite', (s) => s.delete(id));

/** Diminui a foto e tira os dados escondidos dela (local, aparelho): o que sai daqui é uma imagem nova. */
export async function reduzir(arquivo: Blob, lado = 1024, qualidade = 0.82) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw Error('Não consegui abrir esta foto. Tente uma em JPG ou tire outra pela câmera.'); });
    const f = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * f); c.height = Math.round(img.naturalHeight * f);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok, nao) => c.toBlob((b) => (b ? ok(b) : nao(Error('Não consegui ler esta foto.'))), 'image/jpeg', qualidade));
  } finally { URL.revokeObjectURL(url); }
}
export const paraTexto = (blob: Blob) => new Promise<string>((ok, nao) => { const l = new FileReader(); l.onload = () => ok(l.result as string); l.onerror = () => nao(l.error); l.readAsDataURL(blob); });

export const apagarTodas = () => usar('readwrite', s => s.clear());
