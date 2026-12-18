import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import analisar_local as local

TRECHO = dict(tecnica_id="F01", inicio_seg=1, fim_seg=2, evidencia="Teste sintético", confianca="baixa")


class AnaliseLocal(unittest.TestCase):
    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "FFmpeg necessário")
    def test_video_sintetico(self):
        with tempfile.TemporaryDirectory() as tmp:
            pasta = Path(tmp)
            video = pasta / "aula.mp4"
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=160x90:d=4",
                            "-c:v", "mpeg4", str(video)], check=True)
            srt = pasta / "fala.srt"
            srt.write_text("1\n00:00:01,000 --> 00:00:02,000\nTeste\n", encoding="utf-8")
            args = ["local", str(video), "--autorizado", "--legenda", str(srt), "--youtube-id",
                    "ofRn_1RHCcg", "--inicio", "1", "--fim", "3", "--fps", "2", "--ollama", "teste"]
            respostas = [{"capabilities": ["vision"]}, {"response": json.dumps({"trechos": [TRECHO]})}]
            with patch("sys.argv", args), patch.object(local, "SAIDA", pasta), \
                    patch.object(local, "ollama", side_effect=respostas) as api:
                local.main()
            saida = next(pasta.glob("local-*"))
            fotos = json.loads((saida / "index.json").read_text(encoding="utf-8"))["fotos"]
            self.assertEqual([x["tempo_seg"] for x in fotos], [1, 1.5, 2, 2.5])
            self.assertEqual(fotos[0]["fala"], "Teste")
            self.assertEqual(len(api.call_args.args[1]["images"]), 4)
            self.assertEqual(json.loads((saida / "rascunho.json").read_text(encoding="utf-8")),
                             {"youtube_id": "ofRn_1RHCcg", "trechos": [TRECHO]})

    def test_rejeita_trechos(self):
        for invalido in [dict(fim_seg=4), dict(inicio_seg=True), dict(tecnica_id="G01"),
                         dict(evidencia=" "), dict(confianca="certeza")]:
            with self.assertRaises(ValueError):
                list(local.validar([TRECHO | invalido], {"F01"}, 1, 3))

    def test_nega_modelo_remoto_antes_da_midia(self):
        with patch.object(local, "ollama", return_value={"capabilities": ["vision"], "remote_host": "teste"}) as api:
            with self.assertRaises(ValueError):
                local.analisar("remoto", {}, None, [], 1, 1)
            api.assert_called_once_with("show", {"model": "remoto"})


if __name__ == "__main__":
    unittest.main()
