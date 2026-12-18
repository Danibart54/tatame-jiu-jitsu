# Revisar mídia autorizada no computador

Use apenas arquivos seus ou com autorização para análise. O parâmetro `--autorizado` confirma essa permissão. Mantenha o original fora do repositório. Requer Python 3.11+, FFmpeg e ffprobe no PATH. Execute na raiz do Tatame.

```powershell
python scripts/analisar_local.py "C:\Aulas\treino.mp4" --autorizado --inicio 30 --fim 90 --fps 2
```

O comando extrai fotos e cria `index.json` e `rascunho.json` numa pasta nova em `videos/local-…`, ignorada pelo Git. Sem modelo, a lista de sugestões fica vazia. Escolha 1 foto por segundo para explicações, 2 para rolas, 3 para transições ou 5 para quedas. Os tempos são segundos inteiros no vídeo original. São até 600 segundos por execução. Use `--legenda aula.srt` para associar falas do arquivo completo ou `--whisper small` para transcrever o áudio do trecho. O Whisper requer `python -m pip install faster-whisper` e baixa os pesos no primeiro uso. Para fala em inglês, acrescente `--idioma en`.

## Sugerir trechos com imagens e falas

Instale o Ollama local, desative a nuvem com `OLLAMA_NO_CLOUD=1` no serviço e baixe um modelo visual com `ollama pull gemma3:4b`. O script consulta apenas o serviço local em `127.0.0.1:11434`. Ele envia até dez imagens por lote ao modelo e rejeita modelos identificados como remotos. O processamento pode demorar. Comece por um trecho curto.

```powershell
python scripts/analisar_local.py "C:\Aulas\aula.mp4" --autorizado --tecnica F01 --inicio 30 --fim 60 --whisper small --ollama gemma3:4b
```

Repita `--tecnica` para comparar técnicas. Para uma cópia autorizada **com os mesmos cortes e tempos** do vídeo oficial, acrescente `--youtube-id=ID_DO_VIDEO` a esse comando. O script consulta os vínculos no catálogo publicado e na fila local de candidatos. Nesse caso, omitir `--tecnica` inclui todas as técnicas associadas ao vídeo.

## Importar uma proposta

Compare as imagens e falas com a execução. Os tempos são aproximados e a IA pode errar. Para importar, o vídeo oficial precisa estar verificado no fluxo de curadoria. Use o caminho impresso pelo comando e confira a edição no player antes de aprovar.

```powershell
node tools/videos.mjs importar videos/local-EXEMPLO/rascunho.json
node tools/videos.mjs painel
```

Importe somente um rascunho consolidado por vídeo com até 200 trechos. Para várias janelas, reúna os objetos das listas `trechos` no mesmo arquivo, preservando os segundos absolutos e o mesmo `youtube_id`. Material privado sem vínculo oficial fica apenas no computador. Evite nomes e dados pessoais na evidência. Não envie fotos, falas ou mídia para o GitHub.

Teste local com vídeo sintético e modelo simulado em `python scripts/test_analisar_local.py`.
