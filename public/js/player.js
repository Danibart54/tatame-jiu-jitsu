// A API do YouTube pode demorar a responder ou oferecer somente 1×.
export function segundoAtual(player) {
  try {
    const s = player?.getCurrentTime?.();
    return Number.isFinite(s) && s >= 0 ? Math.floor(s) : null;
  } catch { return null; }
}

export function velocidades(player) {
  try {
    return [...new Set(player?.getAvailablePlaybackRates?.() ?? [])]
      .filter(x => Number.isFinite(x) && x > 0).sort((a, b) => a - b);
  } catch { return []; }
}

// seekTo pode cancelar o limite "end" do iframe. Vigie também o relógio
// enquanto o vídeo toca, sem reiniciá-lo quando o aluno pausa.
export function iniciarLoop(player, trecho, vigente, aoFalhar) {
  const { inicio_seg: a, fim_seg: b } = trecho;
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a || a < 0) return null;
  let timer, aguardando = false, falhou = false;
  const parar = () => clearInterval(timer);
  function conferir(iniciar = false) {
    if (!vigente()) { parar(); return; }
    try {
      const estado = player.getPlayerState();
      const s = segundoAtual(player);
      if (estado === 1 && s !== null && s < b) aguardando = false;
      if (iniciar || (!aguardando && (estado === 0 || (estado === 1 && s >= b)))) {
        aguardando = true;
        player.seekTo(a, true);
        player.playVideo();
      }
    } catch { falhou = true; parar(); aoFalhar(); }
  }
  timer = setInterval(conferir, 100);
  conferir(true);
  return falhou ? null : parar;
}
