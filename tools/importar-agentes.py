"""Converte os cabeçalhos simples de .claude/agents para agentes do Codex."""
from pathlib import Path
import json
import tomllib

raiz = Path(__file__).resolve().parents[1]
destino = raiz / ".codex/agents"
destino.mkdir(parents=True, exist_ok=True)
marca = "# Gerado por tools/importar-agentes.py"
for fonte in sorted((raiz / ".claude/agents").glob("*.md")):
    cabecalho, corpo = fonte.read_text(encoding="utf-8").split("\n---\n", 1)
    meta = dict(linha.split(": ", 1) for linha in cabecalho.splitlines()[1:])
    if meta["name"] != fonte.stem or not meta["description"] or not corpo.strip():
        raise ValueError(fonte)
    saida = destino / (fonte.stem + ".toml")
    if saida.exists() and not saida.read_text(encoding="utf-8").startswith(marca):
        raise FileExistsError(saida)
    instrucoes = (
        "Consulte CLAUDE.md e README.md para as regras e o fluxo do projeto. "
        "Use os recursos disponíveis no Codex equivalentes às ferramentas de origem "
        f"({meta['tools']}). Informe limitações que impeçam a tarefa.\n\n"
        + corpo.strip() + "\n"
    )
    texto = (f"{marca} a partir de {fonte.relative_to(raiz).as_posix()}\n"
             f"name = {json.dumps(meta['name'])}\n"
             f"description = {json.dumps(meta['description'], ensure_ascii=False)}\n"
             f"developer_instructions = '''\n{instrucoes}'''\n")
    if tomllib.loads(texto)["developer_instructions"] != instrucoes:
        raise ValueError(saida)
    saida.write_text(texto, encoding="utf-8")
    print(meta["name"])
