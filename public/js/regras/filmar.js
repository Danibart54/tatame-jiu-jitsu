// Filme-se e compare: o que é conta fica aqui; a tela só mostra. Nada do vídeo do aluno é guardado.
export const RITMOS = [0.25, 0.5, 0.75, 1];
export const SEM_FIM = 20; // sem trecho marcado, compara 20 segundos do professor

/** Primeiro vídeo da técnica com trecho; sem trecho, o primeiro vídeo do começo. */
export function fonteDoProfessor(videos, trechoDe, falhou = () => false) {
  const bons = videos.filter((v) => !falhou(v.youtube_id));
  for (const v of bons) {
    const x = trechoDe(v);
    if (x) return { youtube_id: v.youtube_id, ini: x.inicio_seg, fim: x.fim_seg ?? x.inicio_seg + SEM_FIM, marcado: true };
  }
  return bons[0] ? { youtube_id: bons[0].youtube_id, ini: 0, fim: SEM_FIM, marcado: false } : null;
}

/** Trecho do vídeo do aluno: sempre dentro da gravação e com pelo menos meio segundo. */
export function ajustarCorte({ ini, fim }, duracao) {
  const total = Number.isFinite(duracao) && duracao > 0 ? duracao : 0;
  const a = Math.min(Math.max(0, ini || 0), Math.max(0, total - 0.5));
  const b = fim == null ? total : Math.min(total, fim);
  return { ini: a, fim: b - a >= 0.5 ? b : total };
}

/** Quem termina antes espera o outro; quando os dois acabam, recomeçam juntos. */
export function proximoLance({ prof, eu }) {
  const profFim = !prof || prof.t >= prof.fim, euFim = eu.t >= eu.fim - 0.05;
  return { pausarProf: !!prof && profFim && !euFim, pausarEu: euFim && !profFim, recomecar: profFim && euFim };
}

/** Texto para o caderno com os passos que faltaram. */
export function textoDaNota(passos, feitos) {
  const falta = passos.filter((_, i) => !feitos.has(i));
  return falta.length ? `Filmagem: preciso acertar ${falta.map((p) => `“${p}”`).join(', ')}.` : 'Filmagem: fiz todos os passos.';
}
