# AGENTS.md — Regras permanentes para agentes neste repositório

## Contexto
Jogo **Ant Battle & Fun** (TD + idle + guerra de hordas, isométrico, arte procedural).
Design: `docs/GDD.md`. Fases: `docs/prompts/PHASES.md`. Estado: `PROGRESS.md`. Orquestrador: `docs/prompts/00_ORCHESTRATOR.md`.

## Stack permitida
TypeScript strict · Vite · Phaser 3 · Preact + @preact/signals · break_infinity.js · zod · lz-string · @fontsource/nunito · vite-plugin-pwa
Dev: Vitest · @vitest/coverage-v8 · Playwright (chromium) · ESLint (typescript-eslint) · Prettier · tsx · wrangler
Qualquer outra dependência → justificar em `docs/DECISIONS.md`.

## Regras de engenharia
1. `src/core/**` é puro: sem Phaser, Preact, `window` ou `document`. Toda regra de jogo vive aqui e é testada.
2. Simulação determinística: RNG apenas via `core/math/rng`; nunca use `Math.random()` no core. O tempo vem de um parâmetro, nunca de `Date.now()` dentro do core.
3. Moedas e valores que crescem exponencialmente usam `Decimal`. Nunca deixe aparecer `NaN` ou `Infinity` na UI.
4. Dados de jogo em `src/data/*` com schema zod. Nada de números mágicos de balanceamento espalhados: use `balance.ts`.
5. Toda string visível ao jogador passa por `t('chave')`; a fonte é `src/i18n/pt-BR.json`.
6. Arte apenas procedural (`render/TextureFactory`), sem arquivos de imagem externos (exceto os ícones PWA gerados por script).
7. Use pools para entidades frequentes; nada de alocação por frame em loops quentes.
8. Save com versão e migração; nunca quebre saves antigos sem migração.
9. Testes: cada mecânica nova do core ganha teste unitário; cada tela nova ganha pelo menos uma verificação e2e/smoke.
10. Commits por fase: `feat(FXX): ...`, `fix(FXX): ...`. Não faça commit com `verify` vermelho, exceto quando a fase for marcada BLOCKED (e então com o código instável desativado).

## Comandos
- `npm run dev` (background) · `npm run verify` · `npm run smoke` · `npm run balance` · `npm run i18n:check`
- Ambiente Windows/PowerShell.

## Autonomia
Não peça confirmação ao usuário entre fases. Ambiguidade → decida, registre em `docs/DECISIONS.md` e continue.
Nunca contorne autenticação; deploy sem login vira `BLOCKED-USER`.
