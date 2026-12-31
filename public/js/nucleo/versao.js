// Versão nova no ar (ADR 011). Entra já, se você ainda não tocou em nada; senão, na próxima troca de tela.
// O index.html chama este arquivo antes do resto do app: em celular lento a troca pode terminar antes de a tela existir,
// e o aviso perdido deixaria a tela antiga lendo arquivos da versão nova.
// Quem fica na mesma tela (as partes de Progresso, por exemplo) não troca de endereço: para essa pessoa, o app avisa e oferece o botão.
let pronta = false;
const ouvintes = new Set();
export const temVersaoNova = () => pronta;
export const aoChegarVersao = (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); };

export function vigiar(sw, janela) {
  if (!sw || janela.location.protocol === 'file:') return;
  const tinhaVersao = !!sw.controller; // na primeira visita, o app só passa a funcionar sem internet: nada a trocar
  let mexeu = false, nova = false;
  for (const toque of ['pointerdown', 'keydown']) janela.addEventListener(toque, () => { mexeu = true; }, { once: true, capture: true });
  janela.addEventListener('hashchange', () => { if (nova) janela.location.reload(); });
  sw.addEventListener('controllerchange', () => {
    if (!tinhaVersao || nova) return;
    nova = true;
    if (!mexeu) { janela.location.reload(); return; }
    pronta = true;
    ouvintes.forEach((fn) => fn());
  });
}

vigiar(globalThis.navigator?.serviceWorker, globalThis);
