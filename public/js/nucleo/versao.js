// Versão nova no ar (ADR 011). Entra já, se você ainda não tocou em nada; senão, na próxima troca de tela.
// O index.html chama este arquivo antes do resto do app: em celular lento a troca pode terminar antes de a tela existir,
// e o aviso perdido deixaria a tela antiga lendo arquivos da versão nova.
export function vigiar(sw, janela) {
  if (!sw || janela.location.protocol === 'file:') return;
  const tinhaVersao = !!sw.controller; // na primeira visita, o app só passa a funcionar sem internet: nada a trocar
  let mexeu = false, nova = false;
  for (const toque of ['pointerdown', 'keydown']) janela.addEventListener(toque, () => { mexeu = true; }, { once: true, capture: true });
  janela.addEventListener('hashchange', () => { if (nova) janela.location.reload(); });
  sw.addEventListener('controllerchange', () => {
    if (!tinhaVersao || nova) return;
    nova = true;
    if (!mexeu) janela.location.reload();
  });
}

vigiar(globalThis.navigator?.serviceWorker, globalThis);
