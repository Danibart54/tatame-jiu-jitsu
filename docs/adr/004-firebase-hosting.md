# ADR 004 – Firebase Hosting para publicar o app

- **Status:** aceita (registro retroativo)
- **Data do registro:** 2026-12-16
- **Autor do registro:** arquiteto-projeto (11)

## Contexto

O app é estático (ADR 001), precisa de HTTPS para ser PWA instalável e para o login Google, precisa embutir
vídeos do YouTube (iframe `youtube.com/embed` / `iframe_api`) e já usa o Firebase para login e banco (ADR 003).

## Decisão (como está hoje)

- Projeto Firebase `jiu-jitsu-machine` (`.firebaserc`), app em `https://jiu-jitsu-machine.web.app`.
- `firebase.json`: publica **só** `public/`; ignora arquivos ocultos; `Cache-Control: no-cache` para
  `js/json/css/html/webmanifest` (o navegador sempre revalida, com ETag, e pega a base nova).
- O service worker (`public/sw.js`, `VERSAO = 'tatame-vN'`) entrega **a cópia instalada primeiro** desde o ADR 011 (antes, rede primeiro) e
  pré-carrega a lista `ARQUIVOS`; requisições de outras origens (Firebase, YouTube) não passam por ele.
- Deploy manual com a CLI do Firebase (`firebase deploy`), feito pela sessão principal.
- Nenhuma Content-Security-Policy restritiva está configurada, então o embed do YouTube funciona sem ajuste.

## Opções que existiam

1. Firebase Hosting (escolhida): mesmo projeto do Auth/Firestore, domínio já autorizado no login, CDN e
   gzip/brotli automáticos, canais de pré-visualização (`hosting:channel:deploy`) com URL própria.
2. GitHub Pages / Netlify / Cloudflare Pages: também servem estático; exigiriam autorizar outro domínio no
   Firebase Auth e separar hospedagem de banco.

## Consequências

- (+) Um só fornecedor para hospedagem, login e banco; domínio do login já autorizado.
- (+) Canais de pré-visualização permitem um ambiente por mudança sem outro serviço (cada canal precisa ser
  autorizado no Firebase Auth para o login funcionar nele, ou usar a nuvem simulada).
- (−) Deploy hoje é manual e sem checagem automática antes: dá para publicar uma base que o verificador
  bloquearia. Proposta de CI em `proposals/arquitetura/2026-12-16-git-ci-e-carga-por-bloco.md`.
- (−) Deploy automático pela CI exige uma credencial do Firebase guardada como segredo do repositório.
  O `CLAUDE.md` proíbe usar ou copiar a chave de conta de serviço; isso precisa de decisão humana (o
  próprio dono cria o segredo, ou o deploy continua manual).
- (−) Se um dia entrar uma CSP, ela precisa liberar `frame-src https://www.youtube.com https://www.youtube-nocookie.com`,
  `script-src https://www.youtube.com https://www.gstatic.com` e os domínios do Firebase.

## Como reverter

O conteúdo de `public/` é portátil para qualquer hospedagem estática; o custo de trocar é autorizar o novo
domínio no Firebase Auth.
