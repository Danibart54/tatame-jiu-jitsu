# Tatame no Codex

Consulte `CLAUDE.md` para as regras do projeto e `README.md` para as funções e o fluxo de revisão.

Quando o usuário solicitar um agente do Tatame, localize o nome no README e use o perfil correspondente em `.codex/agents/<nome>.toml`. Se a sessão não oferecer o perfil como subagente, leia o campo `developer_instructions` e aplique as instruções diretamente na tarefa. Informe se alguma ferramenta necessária estiver indisponível.

Os perfis vêm de `.claude/agents/*.md`. Depois de editar as definições originais, execute `python3 tools/importar-agentes.py` (Python 3.11 ou superior) e revise as alterações. A conversão preserva o texto e a descrição. O modelo e as permissões seguem a sessão do Codex.
