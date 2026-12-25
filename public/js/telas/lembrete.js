// Ajustes → Lembrete diário: liga, muda o horário, testa e desliga o aviso no celular.
import * as L from '../nucleo/lembrete.js';
import { esc, toast } from '../nucleo/ui.js';

const FALTA = {
  instalar: 'No iPhone, o aviso só chega com o app na tela de início: toque em Compartilhar, depois em “Adicionar à Tela de Início”, e abra por lá.',
  navegador: 'Este navegador não recebe avisos. Abra o app no celular ou em outro navegador.',
  login: 'Entre com o Google aí em cima para ligar o lembrete.',
  bloqueado: 'Os avisos estão bloqueados para o Tatame. Libere nas configurações do aparelho e volte aqui.',
};

export function montarLembrete(el) {
  if (!L.existe()) { el.remove(); return; }
  const hora = L.horario(), falta = L.falta();
  el.innerHTML = `<h4 class="titulo-grafico">Lembrete diário</h4>
    <p class="sutil pequeno">Um aviso no celular, só nos dias em que o dia ainda não contou.</p>
    ${falta ? `<p class="aviso-ajustes">${FALTA[falta]}</p>` : `
      <label class="campo" for="hora-lembrete">Horário do aviso</label>
      <div class="linha"><input type="time" id="hora-lembrete" class="campo-flex" value="${esc(hora ?? '20:00')}" step="300" required><button type="button" class="botao${hora ? ' secundario' : ''}" data-ligar>${hora ? 'Mudar horário' : 'Ligar lembrete'}</button></div>
      ${hora ? `<p class="mt-2"><strong>Ligado para as ${esc(hora)}</strong> neste aparelho.</p><div class="grade-2"><button type="button" class="botao discreto" data-testar>Testar aviso</button><button type="button" class="botao discreto" data-desligar>Desligar</button></div>` : ''}`}
    <p class="sutil pequeno" role="status" data-recado></p>`;
  const recado = el.querySelector('[data-recado]');
  const fazer = (seletor, espera, fn) => {
    const b = el.querySelector(seletor);
    if (b) b.onclick = async () => {
      b.disabled = true; recado.textContent = espera;
      try { await fn(); } catch (e) { recado.textContent = e.message; } finally { b.disabled = false; }
    };
  };
  fazer('[data-ligar]', 'Ligando…', async () => {
    const nova = el.querySelector('#hora-lembrete').value;
    if (!nova) throw Error('Escolha um horário.');
    await L.ligar(nova);
    toast(`Lembrete ligado para as ${nova}.`);
    if (el.isConnected) montarLembrete(el);
  });
  fazer('[data-testar]', 'Enviando…', async () => { const r = await L.testar(); recado.textContent = r.ok ? 'Enviado. O aviso deve aparecer em alguns segundos.' : 'O aparelho não aceitou o aviso. Desligue e ligue de novo.'; });
  fazer('[data-desligar]', 'Desligando…', async () => { await L.desligar(); toast('Lembrete desligado.'); if (el.isConnected) montarLembrete(el); });
}
