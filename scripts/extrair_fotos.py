#!/usr/bin/env python3
"""
Extrai fotos (frames) de um vídeo do YouTube ou de um arquivo local, com o tempo de cada foto.

Uso:
  python scripts/extrair_fotos.py "https://www.youtube.com/watch?v=ID"
  python scripts/extrair_fotos.py "https://youtu.be/ID" --inicio 1:20 --fim 3:05 --fps 2
  python scripts/extrair_fotos.py meu_rola.mp4 --legenda videos/meu_rola/legenda.srt

Saída (pasta padrão: videos/<id do vídeo>/):
  fotos/f_0000.0s.jpg ...   fotos nomeadas pelo tempo (em segundos) no vídeo original
  index.json                lista de fotos com tempo e, se houver legenda, o que foi falado perto daquele momento

Requisitos: ffmpeg instalado; para links do YouTube, `pip install yt-dlp`.

Atenção: os Termos de Serviço do YouTube não permitem baixar vídeos sem autorização.
Use com vídeos seus (ex.: rolas enviados como "não listado" no seu canal) ou com permissão/licença do autor.
O vídeo baixado é temporário e é apagado no fim (a não ser que use --manter-video).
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


def segundos(txt):
    """Aceita 95, 95.5, 1:35 ou 0:01:35."""
    if txt is None:
        return None
    partes = [float(p) for p in str(txt).split(":")]
    s = 0.0
    for p in partes:
        s = s * 60 + p
    return s


def fmt(s):
    s = int(round(s))
    return f"{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}" if s >= 3600 else f"{s // 60}:{s % 60:02d}"


def ler_srt(caminho):
    """Lê um .srt e devolve [(inicio_seg, fim_seg, texto)]."""
    txt = Path(caminho).read_text(encoding="utf-8", errors="ignore")
    blocos = re.split(r"\n\s*\n", txt.replace("\r", ""))
    t = r"(\d+):(\d+):(\d+)[,.](\d+)"
    out = []
    for b in blocos:
        m = re.search(t + r"\s*-->\s*" + t, b)
        if not m:
            continue
        g = [int(x) for x in m.groups()]
        ini = g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000
        fim = g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000
        texto = " ".join(l.strip() for l in b[m.end():].strip().splitlines() if l.strip())
        texto = re.sub(r"<[^>]+>", "", texto)
        if texto:
            out.append((ini, fim, texto))
    return out


def baixar(url, destino, inicio, fim):
    if shutil.which("yt-dlp") is None:
        try:
            import yt_dlp  # noqa: F401
            cmd = [sys.executable, "-m", "yt_dlp"]
        except ImportError:
            sys.exit("Instale o yt-dlp: pip install yt-dlp")
    else:
        cmd = ["yt-dlp"]
    cmd += ["-f", "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720]/b",
            "--merge-output-format", "mp4", "-o", str(destino), "--no-playlist", "--quiet", "--no-warnings"]
    if inicio is not None or fim is not None:
        cmd += ["--download-sections", f"*{inicio or 0}-{fim if fim is not None else 'inf'}",
                "--force-keyframes-at-cuts"]
    subprocess.run(cmd + [url], check=True)
    if not destino.exists():
        sys.exit("Não foi possível baixar o vídeo (privado, removido ou bloqueado?).")


def main():
    ap = argparse.ArgumentParser(description="Extrai fotos de um vídeo do YouTube ou arquivo local.")
    ap.add_argument("fonte", help="Link do YouTube ou caminho de um arquivo de vídeo")
    ap.add_argument("--fps", type=float, default=1.0, help="Fotos por segundo (padrão 1; use 2 para rolas rápidos)")
    ap.add_argument("--inicio", help="Começo do trecho (ex.: 1:20)")
    ap.add_argument("--fim", help="Fim do trecho (ex.: 3:05)")
    ap.add_argument("--largura", type=int, default=1280, help="Largura máxima das fotos em px (padrão 1280)")
    ap.add_argument("--legenda", help="Arquivo .srt para juntar o que foi falado a cada foto")
    ap.add_argument("--janela", type=float, default=2.5, help="Segundos antes/depois da foto para buscar fala (padrão 2.5)")
    ap.add_argument("--saida", help="Pasta de saída (padrão: videos/<id>)")
    ap.add_argument("--manter-video", action="store_true", help="Não apagar o vídeo baixado")
    a = ap.parse_args()

    if shutil.which("ffmpeg") is None:
        sys.exit("Instale o ffmpeg: https://ffmpeg.org/download.html")

    ini, fim = segundos(a.inicio), segundos(a.fim)
    m = YT.search(a.fonte)
    nome = m.group(1) if m else Path(a.fonte).stem
    saida = Path(a.saida or Path("videos") / nome)
    fotos = saida / "fotos"
    if fotos.exists():
        shutil.rmtree(fotos)
    fotos.mkdir(parents=True)

    tmp = Path(tempfile.mkdtemp(prefix="jj_"))
    try:
        if m:
            video = tmp / f"{nome}.mp4"
            print("Baixando o trecho do YouTube...")
            baixar(a.fonte, video, ini, fim)
            corte = []  # o trecho já veio cortado
        else:
            video = Path(a.fonte)
            if not video.exists():
                sys.exit(f"Arquivo não encontrado: {video}")
            corte = (["-ss", str(ini)] if ini is not None else []) + (["-to", str(fim)] if fim is not None else [])
        offset = ini or 0.0

        print("Extraindo fotos...")
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", *corte, "-i", str(video),
                        "-vf", f"fps={a.fps},scale='min({a.largura},iw)':-2", "-q:v", "3",
                        str(tmp / "f_%06d.jpg")], check=True)

        falas = ler_srt(a.legenda) if a.legenda else []
        index = []
        for i, f in enumerate(sorted(tmp.glob("f_*.jpg"))):
            t = offset + i / a.fps
            novo = fotos / f"f_{t:07.1f}s.jpg"
            shutil.move(str(f), novo)
            item = {"arquivo": f"fotos/{novo.name}", "tempo_seg": round(t, 1), "tempo": fmt(t)}
            if falas:
                perto = [txt for (s, e, txt) in falas if s <= t + a.janela and e >= t - a.janela]
                item["fala"] = " ".join(dict.fromkeys(perto))
            index.append(item)

        if m and a.manter_video:
            shutil.copy(video, saida / video.name)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    meta = {"fonte": a.fonte, "id": nome, "fps": a.fps, "inicio_seg": ini, "fim_seg": fim,
            "legenda": a.legenda, "fotos": index}
    (saida / "index.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(index)} fotos em {fotos}  |  índice: {saida / 'index.json'}")


if __name__ == "__main__":
    main()
