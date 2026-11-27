# Ant Battle & Fun 🐜👑

Jogo web híbrido de **Tower Defense isométrico 2.5D + Idle/Incremental + Guerra de Hordas**, 100% single-player, offline, instalável como **PWA** e com arte e áudio **100% procedurais**.

## Recursos Principais

- **Defesa de Torres Infinita:** 12 formigas-torre com evoluções ramificadas (Nv 25 e Nv 50), 7 biomas (Jardim, Floresta, Deserto, Pântano, Cidade, Selva e Abismo Infinito com mutadores), chefes a cada 10 ondas e Modo Farm automático sem game over.
- **Colônia Idle & Prestígio:** 6 câmaras evolutivas, progresso offline (até 24h com Despensa), Enxamear (Ferômon permanente) e Árvore de Pesquisa com 48 nós em 4 ramos.
- **Guerra de Hordas:** 30 formigueiros rivais em 3 faixas, batalha determinística com habilidades da Rainha, territórios, troféus equipáveis e contra-ataques.
- **Coleção & Eventos:** 12 Rainhas colecionáveis, 84 skins/temas/efeitos de projétil, loja diária determinística (sem gacha nem dinheiro real), 25 missões diárias, 73 conquistas, login 7 dias e 6 eventos sazonais (Ano Novo Lunar 2026–2035, Páscoa por Computus, Festa Junina, Verão, Halloween e Natal).
- **Áudio & Acessibilidade:** Mixer WebAudio com 14 SFX sintetizados e música generativa por bioma/chefe; 5 idiomas (`pt-BR`, `en-US`, `es-ES`, `zh-CN`, `ru-RU`), modo daltônico (Okabe-Ito), reduzir movimento, qualidade gráfica e atalhos de teclado (`Espaço`, `1–3`, `Q`, `Esc`).

## Desenvolvimento

```bash
npm install
npm run dev          # servidor de desenvolvimento Vite
npm run build        # build de produção + geração automática de dist/sw.js
npm run preview      # preview local do build de produção (PWA offline)
```

## Testes, i18n e Balanceamento

```bash
npm run verify       # typecheck + eslint + vitest + vite build
npm run i18n:check   # validação estrita das 5 traduções (falha se faltar chave)
npm run smoke        # suíte Playwright E2E completa (inclui stress, 5 idiomas, eventos, tutorial e PWA)
npm run balance      # simulação determinística de balanceamento -> docs/BALANCE_REPORT.md
npx tsx scripts/gen-icons.ts  # regenera os ícones PWA procedurais em public/
```

## Atalhos & Parâmetros de Debug

- `/?reset=1` — inicia estado limpo (com demo)
- `/?reset=1&demo=0&tutorial=1` — inicia o tutorial FTUE completo do zero
- `/?event=halloween` — força evento sazonal (`lunar`, `easter`, `junina`, `summer`, `halloween`, `christmas`)
- `/?lang=en-US` — força idioma (`pt-BR`, `en-US`, `es-ES`, `zh-CN`, `ru-RU`)
- `/?stress=1` — benchmark com 300 inimigos simultâneos

## Deploy (Cloudflare Pages)

```bash
npx wrangler login
npx wrangler pages project create ant-battle-fun
npm run build
npx wrangler pages deploy dist --project-name=ant-battle-fun
```

## Estrutura do Projeto

- `src/core/` — simulação pura determinística (sem Phaser/DOM), matemática `Decimal`, save/offline, prestígio, pesquisa, guerra, loja, eventos, missões e tutorial
- `src/data/` — definições declarativas validadas com `zod`
- `src/render/` — Phaser 4 (`Boot`, `Defense`, `Colony`, `War`), isometria e `TextureFactory` procedural
- `src/ui/` — Preact + Signals (HUD responsivo desktop/mobile, painéis e modais)
- `src/audio/` — mixer WebAudio, SFX sintetizados e sequenciador musical por seed
- `src/i18n/` — 5 idiomas com pluralização via `Intl.PluralRules`
- `scripts/` — `balance-sim.ts`, `check-i18n.ts`, `gen-icons.ts`, `progress.mjs`
- `docs/` — `GDD.md`, `DECISIONS.md`, `BALANCE_REPORT.md`, `FINAL_REPORT.md`
