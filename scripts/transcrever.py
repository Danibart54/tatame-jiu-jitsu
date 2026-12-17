#!/usr/bin/env python3
"""
Gera a legenda (com tempo de cada fala) de um vídeo do YouTube ou de um arquivo local.

Ordem:
  1. Link do YouTube: tenta primeiro a legenda do próprio YouTube em português (manual, depois automática).
  2. Se não houver (ou com --forcar-whisper), baixa só o áudio e transcreve com o Whisper (faster-whisper).

Uso:
  python scripts/transcrever.py "https://www.youtube.com/watch?v=ID"
  python scripts/transcrever.py "https://youtu.be/ID" --modelo medium
  python scripts/transcrever.py meu_rola.mp4

Saída (pasta padrão: videos/<id do vídeo>/):
  legenda.srt    legenda com tempos (use em extrair_fotos.py --legenda)
  legenda.json   lista de falas {inicio_seg, fim_seg, texto} e a origem (youtube ou whisper)

Requisitos: ffmpeg; `pip install yt-dlp` (links do YouTube); `pip install faster-whisper` (transcrição).
Modelos do Whisper: tiny, base, small (padrão), medium, large-v3. Maior = mais preciso e mais lento.

Atenção: os Termos de Serviço do YouTube não permitem baixar conteúdo sem autorização.
Use com vídeos seus ou com permissão/licença do autor. O áudio baixado é temporário e é apagado no fim.
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

YT = re.compile(r"(?:youtube\.com/(?:watch\?v=|shorts/|embed/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})")


def ytdlp():
    if shutil.which("yt-dlp"):
        return ["yt-dlp"]
    try:
        import yt_dlp  # noqa: F401
        return [sys.executable, "-m", "yt_dlp"]
    except ImportError:
        sys.exit("Instale o yt-dlp: pip install yt-dlp")


def ts(s):
    ms = int(round(s * 1000))
    return f"{ms // 3600000:02d}:{ms % 3600000 // 60000:02d}:{ms % 60000 // 1000:02d},{ms % 1000:03d}"


def ler_srt(caminho):
    txt = Path(caminho).read_text(encoding="utf-8", errors="ignore").replace("\r", "")
    t = r"(\d+):(\d+):(\d+)[,.](\d+)"
    out = []
    for b in re.split(r"\n\s*\n", txt):
        m = re.search(t + r"\s*-->\s*" + t, b)
        if not m:
            continue
        g = [int(x) for x in m.groups()]
        texto = " ".join(l.strip() for l in b[m.end():].strip().splitlines() if l.strip())
        texto = re.sub(r"<[^>]+>", "", texto).strip()
        if texto:
            out.append({"inicio_seg": g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000,
                        "fim_seg": g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000, "texto": texto})
    # legendas automáticas repetem linhas: remove repetições seguidas
    limpo = []
    for f in out:
        if limpo and f["texto"] == limpo[-1]["texto"]:
            limpo[-1]["fim_seg"] = f["fim_seg"]
        else:
            limpo.append(f)
    return limpo


def legenda_youtube(url, tmp, idioma):
    base = ytdlp() + ["--skip-download", "--no-playlist", "--quiet", "--no-warnings",
                      "--sub-langs", f"{idioma}.*,{idioma}", "--convert-subs", "srt", "-o", str(tmp / "sub")]
    for flag, origem in (("--write-subs", "youtube (manual)"), ("--write-auto-subs", "youtube (automática)")):
        subprocess.run(base + [flag, url], check=False)
        achados = sorted(tmp.glob("sub*.srt"))
        if achados:
            return ler_srt(achados[0]), origem
    return [], None


def whisper(audio, modelo, idioma):
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        sys.exit("Instale o faster-whisper: pip install faster-whisper")
    print(f"Transcrevendo com o Whisper ({modelo})... isso pode levar alguns minutos.")
    m = WhisperModel(modelo, device="auto", compute_type="int8")
    segs, _ = m.transcribe(str(audio), language=idioma, vad_filter=True)
    return [{"inicio_seg": round(s.start, 2), "fim_seg": round(s.end, 2), "texto": s.text.strip()}
            for s in segs if s.text.strip()]


def main():
    ap = argparse.ArgumentParser(description="Gera legenda com tempos de um vídeo do YouTube ou arquivo local.")
    ap.add_argument("fonte", help="Link do YouTube ou caminho de um arquivo de vídeo/áudio")
    ap.add_argument("--idioma", default="pt", help="Idioma da fala (padrão pt)")
    ap.add_argument("--modelo", default="small", help="Modelo do Whisper (padrão small)")
    ap.add_argument("--forcar-whisper", action="store_true", help="Ignora a legenda do YouTube e transcreve o áudio")
    ap.add_argument("--saida", help="Pasta de saída (padrão: videos/<id>)")
    a = ap.parse_args()

    m = YT.search(a.fonte)
    nome = m.group(1) if m else Path(a.fonte).stem
    saida = Path(a.saida or Path("videos") / nome)
    saida.mkdir(parents=True, exist_ok=True)

    tmp = Path(tempfile.mkdtemp(prefix="jj_"))
    falas, origem = [], None
    try:
        if m and not a.forcar_whisper:
            print("Procurando legenda do YouTube...")
            falas, origem = legenda_youtube(a.fonte, tmp, a.idioma)
        if not falas:
            if m:
                print("Sem legenda no YouTube. Baixando só o áudio...")
                subprocess.run(ytdlp() + ["-f", "ba/b", "-x", "--audio-format", "m4a", "--no-playlist",
                                          "--quiet", "--no-warnings", "-o", str(tmp / "audio.%(ext)s"), a.fonte],
                               check=True)
                audio = next(iter(sorted(tmp.glob("audio.*"))), None)
                if audio is None:
                    sys.exit("Não foi possível baixar o áudio (privado, removido ou bloqueado?).")
            else:
                audio = Path(a.fonte)
                if not audio.exists():
                    sys.exit(f"Arquivo não encontrado: {audio}")
            falas, origem = whisper(audio, a.modelo, a.idioma), "whisper"
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    if not falas:
        print("Nenhuma fala encontrada (vídeo sem narração?). A análise vai depender só das fotos.")
    srt = "\n".join(f"{i}\n{ts(f['inicio_seg'])} --> {ts(f['fim_seg'])}\n{f['texto']}\n"
                    for i, f in enumerate(falas, 1))
    (saida / "legenda.srt").write_text(srt, encoding="utf-8")
    (saida / "legenda.json").write_text(json.dumps({"fonte": a.fonte, "origem": origem, "idioma": a.idioma,
                                                    "falas": falas}, ensure_ascii=False, indent=2),
                                        encoding="utf-8")
    print(f"{len(falas)} falas ({origem}) em {saida / 'legenda.srt'}")


if __name__ == "__main__":
    main()
