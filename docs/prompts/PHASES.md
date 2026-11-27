# 🧩 Prompts de Implementação por Fase

Cada fase é um prompt autocontido. O orquestrador (`00_ORCHESTRATOR.md`) executa as fases em ordem.
Formato: **Objetivo · Depende de · GDD · Tarefas · Critérios de aceite (DoD)**.
Gates padrão de toda fase: `npm run verify` verde, mais commit.

---

## F00 — Setup do projeto
**Objetivo:** criar a base do repositório com tooling completo.
**Depende de:** —  **GDD:** §0, §16
**Tarefas**
1. `git init`; `.gitignore` (node_modules, dist, coverage, test-results, playwright-report).
2. Vite + TypeScript (strict, `noUncheckedIndexedAccess`), Phaser 3, Preact (+ `@preact/preset-vite`), `@preact/signals`, `break_infinity.js`, `zod`, `lz-string`, `@fontsource/nunito`.
3. Dev: Vitest (+ coverage v8), Playwright (somente chromium), ESLint (flat config, typescript-eslint, regra que **proíbe** importar `phaser`, `preact` ou DOM em `src/core/**`), Prettier, `tsx`.
4. Scripts npm: `dev`, `build`, `preview`, `typecheck`, `lint`, `test`, `test:watch`, `smoke` (Playwright), `verify` (= typecheck && lint && test && build), `balance` (placeholder), `i18n:check` (placeholder).
5. Estrutura de pastas do GDD §16 com `index.ts` mínimos.
6. `main.ts`: boot do Phaser (cena Boot → cena Defense vazia com fundo do bioma Jardim) + montagem de um root Preact sobreposto exibindo "Ant Battle & Fun".
7. Teste Playwright `tests/e2e/smoke.spec.ts`: abre o preview, espera o canvas, verifica que não há erros no console e salva o screenshot.
8. README inicial (como rodar).
**DoD:** `npm run verify` e `npm run smoke` passam; screenshot mostra canvas + título; 1º commit.

## F01 — Núcleo de simulação determinística
**Depende de:** F00  **GDD:** §4.2, §16
**Tarefas**
1. `core/math`: RNG mulberry32 com seed; helpers de Decimal (`D()`, comparação, soma segura); fórmulas puras de `balance.ts` (custoNivel, dano, hpInimigo, recompensa, inimigosNaOnda).
2. `core/state`: tipo `GameState` (recursos, onda, formigas posicionadas, inimigos, projéteis, flags, configurações, seed) e `createInitialState()`.
3. `core/sim`: `Simulation` com `tick(dtFixed=50ms)` e sistemas em ordem: spawn → movimento (por caminho de waypoints) → alvo → ataque/projéteis → status (lento, atordoado, DoT) → morte/recompensa → fim da onda. EventBus tipado (`enemyKilled`, `waveStarted`, `waveCleared`, `queenDamaged`, `queenDefeated`).
4. Ações (comandos) puros: `placeAnt`, `upgradeAnt`, `sellAnt` (reembolso de 70%), `setSpeed`.
**DoD:** testes cobrindo as fórmulas (ondas 1/100/1000/10000 sem NaN/Infinity), determinismo (2 simulações com o mesmo seed → hash de estado idêntico após 5.000 ticks), inimigo percorre o caminho e causa dano à Rainha, cobertura de `src/core` ≥ 80%.

## F02 — Dados, schemas e i18n base
**Depende de:** F01  **GDD:** §4.4, §4.5, §3, §14 (fonte), §16
**Tarefas**
1. Schemas zod e dados: `ants.ts` (formigas 1–5 com stats; os campos de evolução existem mas vêm vazios), `enemies.ts` (Jardim), `biomes.ts` (Jardim: paleta, mapa 16×16, trilhas, tiles construíveis), `waves.ts` (pesos de composição e ondas temáticas), `balance.ts`.
2. `i18n/`: função `t(key, params)`, pluralização com `Intl.PluralRules`, troca de idioma em runtime (signal), `pt-BR.json` como fonte; os demais arquivos são criados vazios e fazem fallback para pt-BR.
3. Formatador numérico (sufixos K/M/B/T/aa…, científica) consciente do locale.
4. Script `scripts/check-i18n.ts` (`npm run i18n:check`): falha se uma chave usada no código não existir em pt-BR; relata as chaves faltantes nos outros idiomas (só avisa até a F14).
**DoD:** todos os dados validam nos testes; i18n:check passa; formatador testado.

## F03 — Renderização isométrica e arte procedural
**Depende de:** F02  **GDD:** §4.1, §14
**Tarefas**
1. `render/iso.ts`: conversões grade↔tela, picking de tile pelo ponteiro, ordenação de profundidade.
2. `render/TextureFactory.ts`: gera em runtime as texturas de tiles (com variação de ruído), da Rainha, das 5 formigas (4 frames de caminhada/ataque), dos inimigos do Jardim (silhuetas distintas: cupim, joaninha com asas, lesma, pulgão), dos projéteis e das partículas. Contorno de 2px, sombra elíptica e olhos expressivos.
3. Cena Defense: desenha o mapa do Jardim, as trilhas e destaca os tiles construíveis; câmera com pan/zoom (mouse + toque/pinça), limites e duplo-toque para centralizar.
4. Ponte core→render: `WorldView` lê o `GameState` a cada frame e sincroniza sprites (com pool), com interpolação de posição.
**DoD:** smoke mostra o mapa isométrico bonito com algumas formigas e inimigos de demonstração andando; FPS ≥ 55 com 300 inimigos de teste no desktop (cena `?stress=1`); screenshot revisado.

## F04 — Combate de defesa (MVP)
**Depende de:** F03  **GDD:** §4.2, §4.4 (1–5), §4.5 (Jardim), §4.6
**Tarefas**
1. Mecânicas das formigas 1–5: melee, ranged com projétil, bloqueio (inimigo para enquanto há capacidade de bloqueio; a bloqueadora sofre dano), AoE, cura.
2. Inimigos do Jardim com traços (blindado, voador, que só é atingido por quem mira em aéreos; gosma da lesma; enxame de pulgões); chefe Cupim Rei (invoca) e Louva-a-Deus Rei (golpe atordoante).
3. Ondas contínuas, chefe a cada 10, derrota → recua 3 ondas + Modo Farm; Auto-Avançar.
4. Habilidade da Rainha Chuva de Ácido (energia por abate).
5. FX: números de dano, pop de morte, flash de acerto, barra de HP sobre inimigos feridos e chefes.
6. Input: tocar num tile construível abre o seletor de formiga (UI mínima temporária ou a definitiva da F06).
**DoD:** é possível jogar da onda 1 à 15 posicionando formigas; testes de core para bloqueio, voadores, AoE, cura e regressão na derrota; smoke joga 60s automaticamente (via hook `window.__abf.debug`) sem erros.

## F05 — Economia e camada idle
**Depende de:** F04  **GDD:** §3, §3.1, §4.4 (fórmulas)
**Tarefas**
1. Comida por abate; migalhas clicáveis (chance de 8% de soltar uma migalha bônus que some em 6s).
2. Upgrades de nível das formigas (×1/×10/×Máx com custo agregado em fórmula fechada da soma geométrica) e venda.
3. Larvas: produção pela Rainha, limite, ocupação por formiga.
4. Colônia: as 6 câmaras com níveis, Operárias que geram Comida/s; cena `Colony` em corte isométrico mostrando as câmaras crescendo e operárias andando (procedural).
5. Multiplicadores centralizados em `core/economy/modifiers.ts` (pipeline aditivo/multiplicativo documentado) para receber pesquisa, rainhas, troféus etc. mais tarde.
**DoD:** testes de custo ×Máx (resultado correto até 1e300), produção idle por segundo, limite de larvas; balanceamento provisório permite chegar à onda 20 em ~10 min no simulador simples.

## F06 — UI/HUD (Preact)
**Depende de:** F05  **GDD:** §13
**Tarefas**
1. Design system leve: tokens CSS (cores, raios, sombras, espaçamentos), componentes Button, Panel, Tabs, BottomSheet, Modal, Tooltip, ResourceCounter (animado), ProgressBar, Icon (SVG inline procedural).
2. HUD: recursos, onda/bioma, HP da Rainha, velocidade, pausa, botão de habilidade com cooldown radial.
3. Abas Defesa (seletor e painel da formiga selecionada: stats, upgrade, venda, alvo prioritário: primeiro/mais forte/mais fraco/aéreo), Colônia e Formigas (roster). As abas futuras aparecem com cadeado.
4. Layout responsivo desktop/mobile (bottom sheet); escala de UI; tela de Configurações básica (idioma, volumes, notação, reduzir movimento).
5. Todas as strings via `t()`.
**DoD:** smoke em viewport desktop (1366×768) e mobile (390×844) com screenshots; não há texto sobreposto; ações de UI funcionam (teste e2e: posicionar, evoluir nível, comprar operária).

## F07 — Save/Load e progresso offline → **marco MVP (tag v0.1-mvp)**
**Depende de:** F06  **GDD:** §3.2, §16 (save)
**Tarefas**
1. Serialização do `GameState` (sem estado transitório de combate), versão de schema, migrações encadeadas, checksum, backup do save anterior, recuperação de save corrompido.
2. Autosave (10s, `visibilitychange`, `beforeunload`); export/import (LZ-string + base64) nas Configurações.
3. Progresso offline conforme o GDD (limite, proteção de relógio, média móvel de comida por ondas) e o modal "Bem-vinda de volta".
4. `RewardProvider` no-op em `platform/`.
**DoD:** testes de roundtrip de save, migração v1→v2 fictícia, offline com relógio negativo/limite; e2e: jogar, recarregar a página e o estado persistir. Tag `v0.1-mvp`.

## F08 — Conteúdo V1 de defesa
**Depende de:** F07  **GDD:** §4.3, §4.4 (1–8 + evoluções), §4.5 (biomas 1–5)
**Tarefas**
1. Formigas 6–8 (Tecelã, Bala, Correição) e as **evoluções Nv25/Nv50** das 8 formigas (UI de escolha com comparação lado a lado e re-especialização).
2. Biomas 2–5: mapas 16×16 (trilhas 1–3 que abrem por onda), paletas, decorações procedurais, mecânicas ambientais.
3. Todos os inimigos e chefes dos biomas 1–5 com seus traços (escavar/invisível, dividir, reviver, regenerar, desviar, concha, engolir formiga, pular bloqueio, sugar projéteis, fases do Robô Aspirador).
4. Transição de bioma ao vencer o chefe-marco (cutscene curta + troca de música/paleta).
5. Habilidades padrão da Rainha: Frenesi e Chamado da Colônia.
6. Texturas procedurais de todos os novos inimigos e formas evoluídas (a evolução muda o visual: cor, tamanho, acessório).
**DoD:** testes de core para cada traço especial; via debug é possível pular para cada bioma e jogar; screenshots de cada bioma; o smoke continua verde.

## F09 — Enxamear (prestígio) e Árvore de Pesquisa
**Depende de:** F08  **GDD:** §6, §7
**Tarefas**
1. Cálculo de Ferômon com prévia, confirmação com resumo do que reseta/mantém, animação de "revoada nupcial".
2. Bônus de Ferômon não gasto.
3. Árvore de Pesquisa: ~48 nós em 4 ramos (dados em `research.ts`), grafo com pré-requisitos, UI com pan/zoom, níveis e custo 1.6^n, efeitos ligados ao pipeline de modificadores.
4. Nós especiais: Memória da Colônia, Teto de Nível, Velocidade x3, Auto-Evoluir, Patrulha Noturna, Despensa +2h.
**DoD:** testes (reset correto, o que persiste, fórmula de Ferômon incremental, cada tipo de efeito de pesquisa aplicado); e2e: enxamear via debug e comprar um nó.

## F10 — Guerra de Hordas
**Depende de:** F09  **GDD:** §5
**Tarefas**
1. Dados de 25 rivais (nome cômico i18n, bioma, poder, layout de defesa, troféu).
2. Mapa de Conquista (cena ou tela DOM estilizada) com bloqueio por onda máxima.
3. Montagem de horda: capacidade do Quartel, treino com custo, presets, "Horda Recomendada".
4. Batalha: cena `War` (lane isométrica com 3 faixas), simulação **no core** (determinística, testável), 3 levas de reforço, habilidades da Rainha (Chuva de Ácido, Frenesi, Feromônio de Recuo), timer de 90s, estrelas.
5. Recompensas: território (bônus idle), troféus equipáveis (3 slots), Gemas, revanche diária.
**DoD:** testes de batalha determinística (mesmo seed → mesmo resultado), cálculo de estrelas e aplicação de bônus; e2e: vencer o rival 1 via debug.

## F11 — Rainhas, Gemas, Loja rotativa e Skins
**Depende de:** F10  **GDD:** §8, §9
**Tarefas**
1. Gemas: todas as fontes do §9.1 (as que dependem de missões e conquistas são ligadas na F12).
2. Rainhas 1–7 (não-evento) + a Imperatriz (bloqueada até a F16), com auras e ativas; tela de coleção com retratos procedurais.
3. Sistema de skins: `SkinDef`, acessórios desenhados em código (≥ 12 acessórios), paletas, ~6 skins por formiga 1–8, skins de Rainha, 4 temas de formigueiro, 2 efeitos de projétil. A TextureFactory gera variantes sob demanda com cache.
4. Loja rotativa determinística por data local (seed = hash da data), refresh manual, conveniências (Salto Temporal, re-especializar, slot de preset).
5. Tela "Vestiário" para equipar skins por formiga, com preview animado.
**DoD:** testes (rotação determinística para datas fixas, sem itens repetidos ou já possuídos, compras debitam corretamente); screenshots da loja e do vestiário.

## F12 — Missões diárias, Conquistas e Estatísticas
**Depende de:** F11  **GDD:** §11, §9.1
**Tarefas:** pool de 25 missões (dados), sorteio diário por seed de data, rerrolagem; ~70 conquistas com rastreadores baseados em EventBus; tela de estatísticas; login diário com sequência de 7 dias; toasts de conquista.
**DoD:** testes de progresso de missão, conquista disparada uma única vez e virada de dia; e2e com notificação de conquista visível.

## F13 — Áudio procedural
**Depende de:** F12  **GDD:** §15
**Tarefas:** mixer (master/música/SFX) com volumes salvos; ≥ 12 SFX sintetizados; música generativa por bioma com intensidade de chefe; desbloqueio do AudioContext após a primeira interação; respeitar o mute da aba.
**DoD:** sem erros de console com áudio; teste unitário de sequenciador (seed → mesma sequência de notas); toggle nas Configurações funciona.

## F14 — Internacionalização completa
**Depende de:** F13  **GDD:** §0, §14 (fonte)
**Tarefas**
1. Traduzir **todas** as chaves para en-US, es-ES, zh-CN e ru-RU, mantendo o tom casual e as piadas adaptadas (não literais). Nomes cômicos de rivais e bordões localizados.
2. `i18n:check` passa a **falhar** se faltar chave em qualquer idioma.
3. Ajustes de layout para textos longos (ru) e CJK (quebra de linha, `word-break`), fonte de fallback, formatação numérica e de data por locale.
4. Detecção automática do idioma do navegador na primeira execução.
**DoD:** i18n:check verde; screenshots da tela principal e da loja em cada um dos 5 idiomas sem cortes nem quadrados (tofu).

## F15 — Eventos sazonais
**Depende de:** F14  **GDD:** §10
**Tarefas:** calendário de eventos (datas fixas, Computus para a Páscoa, tabela do Ano Novo Lunar 2026–2035); moeda por evento e expiração/conversão; reskins temáticos de inimigos e mapa; trilha de recompensa (10 marcos); loja do evento; chefe do evento a cada 25 ondas; rainhas de evento (Abóbora, Noel, Lunar, Junina); forçar evento com `?event=` no modo dev.
**DoD:** testes de detecção de evento para datas de borda (incluindo a virada do ano no Natal) e de conversão de moeda; screenshots de cada evento forçado.

## F16 — Conteúdo máximo
**Depende de:** F15  **GDD:** §4.3 (Selva, Abismo), §4.4 (9–12), §4.5 (Selva), §5.4 (contra-ataque), §8 (Imperatriz)
**Tarefas:** formigas 9–12 com evoluções; bioma Selva (ondas 251–300) com inimigos e a Imperatriz Vermelha; 5 rivais da Selva; Abismo Infinito com mutadores; contra-ataques de rivais; +skins (meta de ~50 de formiga), temas extras; conquistas novas.
**DoD:** testes dos novos traços e mutadores; debug pula para a Selva e o Abismo; i18n completo para o novo conteúdo; smoke verde.

## F17 — Tutorial / FTUE
**Depende de:** F16  **GDD:** §12
**Tarefas:** sistema de tutorial com passos declarativos (gatilho → spotlight → bloqueio de input → condição de conclusão); cutscene de 3 quadros; tutoriais contextuais; botão pular; flags salvas.
**DoD:** e2e completa o tutorial inicial do zero até o chefe da onda 10 (com aceleração de debug); recarregar no meio retoma o passo certo.

## F18 — Balanceamento automatizado por simulação
**Depende de:** F17  **GDD:** §17
**Tarefas**
1. `scripts/balance-sim.ts` (`npm run balance`): roda o core em Node, em modo acelerado, com a IA "jogador guloso" (ROI de DPS/custo, posicionamento por cobertura de trilha, evolução, uso de habilidade, Enxamear quando o ganho de Ferômon ≥ X, pesquisa prioritária).
2. Relatório `docs/BALANCE_REPORT.md` com os tempos de cada marco vs. a meta do §17, curvas (CSV + gráfico em Markdown/mermaid xychart) e as formigas mais e menos usadas.
3. Ajustar as constantes em `src/data/balance.ts` (e pontualmente nos stats) até que **todos os marcos fiquem dentro de ±25% da meta**; registrar as iterações no relatório.
4. Checagem de dominância: nenhuma formiga ou ramo deve ser > 2× melhor em custo-benefício que os demais no seu papel.
**DoD:** relatório gerado, metas atendidas (ou os desvios justificados em DECISIONS.md), testes atualizados com as novas constantes.

## F19 — Polimento, acessibilidade e performance
**Depende de:** F18  **GDD:** §13.2, §13.3, §14, §16 (metas de FPS)
**Tarefas:** juice (squash & stretch, partículas, chacoalhar de tela, hit-stop leve em chefes), transições de tela, animações idle e bordões das formigas (balões de fala ocasionais); modo daltônico, reduzir movimento, alvos ≥ 44px, foco por teclado nos menus, atalhos (Espaço = pausa, 1–3 = velocidade, Q = habilidade); profiling (pools, culling fora da câmera, limite de partículas por qualidade), meta de 60 FPS / 300 inimigos; tela de créditos.
**DoD:** smoke de performance (`?stress=1`) registra FPS médio ≥ 55 no headless desktop (ou documenta a limitação do headless); auditoria Lighthouse (acessibilidade ≥ 90); screenshots finais.

## F20 — PWA, build de produção e deploy
**Depende de:** F19  **GDD:** §0
**Tarefas**
1. `vite-plugin-pwa`: manifest (nome, cores, ícones gerados por `scripts/gen-icons.ts` a partir da arte procedural, renderizados com Playwright/canvas), service worker com cache offline completo e prompt de atualização.
2. Otimização do build (code-splitting por cena, minificação), meta de bundle inicial < 1.5 MB gzip.
3. Deploy no Cloudflare Pages: `npx wrangler pages project create ant-battle-fun` (se ainda não existir) e `npx wrangler pages deploy dist`. Antes, verifique `npx wrangler whoami`; **se não estiver autenticado, marque esta sub-tarefa como BLOCKED-USER** com a instrução `npx wrangler login` e siga.
4. `public/_headers` com cache adequado e `README.md` completo (jogar, desenvolver, testar, balancear, deploy, estrutura).
**DoD:** `npm run build` gera o PWA instalável (Lighthouse PWA ok); o jogo roda offline no preview; URL de deploy registrada ou BLOCKED-USER documentado. Tag `v1.1`.

## F21 — QA final e relatório de conclusão
**Depende de:** F20 (ou: todas as outras fases encerradas)
**Tarefas:** suíte completa (`verify` + `smoke` + `balance` + `i18n:check`); sessão e2e longa (10 min acelerados: tutorial → Enxamear → batalha de horda → loja) sem erros; revisão do checklist do GDD §18 (marcar o que foi entregue); `docs/FINAL_REPORT.md`; tag `v1.2`.
**DoD:** relatório escrito; todas as fases DONE ou justificadas; repositório limpo (`git status` vazio).
