import { base } from './dados.js';
import { chavePergunta } from './estado.js';
import { abrirFolha, baixarArquivo, esc } from './ui.js';

const motivos = {
  pergunta: ['O enunciado entrega a resposta', 'Alternativas pouco plausíveis', 'Mais de uma resposta possível', 'Resposta ou explicação incorreta', 'Pergunta confusa', 'O vídeo mostra outra execução'],
  video: ['Não consigo reproduzir', 'Demonstra outra técnica', 'Trecho incorreto', 'Imagem ou áudio ruim', 'Execução insegura'],
};

// Reconstrói o alvo a partir da ficha. Não inclui resposta, tentativas, notas ou vídeo pessoal.
function alvo(t, { pergunta, video }) {
  if (pergunta) {
    const indice = t.perguntas.findIndex((p, i) => p === pergunta || chavePergunta(t, i) === pergunta.chave);
    return indice < 0 ? null : { pergunta_id: chavePergunta(t, indice) };
  }
  if (video?.custom || !video?.youtube_id || !t.videos?.some(v => v.youtube_id === video.youtube_id)) return null;
  return { youtube_id: video.youtube_id };
}

export function criarRelato(t, item, motivo) {
  const ref = alvo(t, item);
  if (!ref || !motivos[item.pergunta ? 'pergunta' : 'video'].includes(motivo)) return null;
  return { app: 'tatame', tipo: 'problema', versao: 1, base: base.versao, tecnica_id: t.id, ...ref, motivo };
}

export function montarRelato(botao, t, item) {
  const ref = alvo(t, item);
  botao.hidden = !ref;
  botao.onclick = null;
  if (!ref) return;
  const tipo = item.pergunta ? 'pergunta' : 'video';
  const titulo = item.pergunta ? 'Reportar problema na pergunta' : 'Reportar problema no vídeo';
  botao.setAttribute('aria-label', titulo);
  botao.onclick = () => {
    const el = abrirFolha(titulo, `
      <p><strong>${esc(t.nome)}</strong> · ${esc(ref.pergunta_id ?? ref.youtube_id)}</p>
      ${item.pergunta ? `<p>${esc(item.pergunta.enunciado)}</p>` : ''}
      <label class="campo" for="motivo-relato">Qual é o problema?</label>
      <select id="motivo-relato" style="width:100%">${motivos[tipo].map(m => `<option>${esc(m)}</option>`).join('')}</select>
      <p class="apoio">Envie o relato ao responsável pelo Tatame. Só vão os códigos da base, da técnica e do item, além do motivo. Nada é enviado automaticamente.</p>
      <button type="button" class="botao largo" data-copiar>Copiar relato</button>
      ${navigator.share ? '<button type="button" class="botao secundario largo mt-2" data-compartilhar>Compartilhar relato</button>' : ''}
      <button type="button" class="botao discreto largo mt-2" data-baixar>Baixar relato em JSON</button>
      <p role="status"></p>`);
    const aviso = el.querySelector('[role="status"]');
    const select = el.querySelector('select');
    select.onchange = () => { aviso.textContent = ''; };
    const texto = () => JSON.stringify(criarRelato(t, item, select.value), null, 2);
    el.querySelector('[data-copiar]').onclick = async () => {
      try {
        await navigator.clipboard.writeText(texto());
        aviso.textContent = 'Copiado. Cole na conversa com o responsável.';
      } catch { aviso.textContent = 'Não foi possível copiar. Baixe o arquivo para enviar.'; }
    };
    el.querySelector('[data-compartilhar]')?.addEventListener('click', async () => {
      try { await navigator.share({ title: titulo, text: texto() }); }
      catch (erro) {
        if (erro.name !== 'AbortError') aviso.textContent = 'Não foi possível compartilhar. Copie ou baixe o relato.';
      }
    });
    el.querySelector('[data-baixar]').onclick = () => baixarArquivo('tatame-relato-' + t.id + '.json', texto());
  };
}
