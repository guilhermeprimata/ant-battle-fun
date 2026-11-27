# 📈 PROGRESS — Ant Battle & Fun

Status: `TODO` · `IN_PROGRESS` · `DONE` · `BLOCKED` · `BLOCKED-USER`
(Atualize com: `node scripts/progress.mjs FXX STATUS "log"` — regenera este arquivo.)

| Fase | Nome | Depende de | Status | Início | Fim |
|---|---|---|---|---|---|
| F00 | Setup do projeto | — | DONE | 2026-11-27 22:49 | 2026-11-27 22:49 |
| F01 | Núcleo de simulação determinística | F00 | DONE | 2026-11-27 22:49 | 2026-11-27 22:49 |
| F02 | Dados, schemas e i18n base | F01 | DONE | 2026-11-27 22:49 | 2026-11-27 22:51 |
| F03 | Renderização isométrica e arte procedural | F02 | DONE | 2026-11-27 22:51 | 2026-11-27 22:55 |
| F04 | Combate de defesa (MVP) | F03 | DONE | 2026-11-27 22:55 | 2026-11-27 23:04 |
| F05 | Economia e camada idle | F04 | DONE | 2026-11-27 23:04 | 2026-11-27 23:09 |
| F06 | UI/HUD (Preact) | F05 | DONE | 2026-11-27 23:09 | 2026-11-27 23:14 |
| F07 | Save/Load e offline → **v0.1-mvp** | F06 | DONE | 2026-11-27 23:14 | 2026-11-27 23:17 |
| F08 | Conteúdo V1 de defesa | F07 | DONE | 2026-11-27 23:17 | 2026-11-27 23:39 |
| F09 | Enxamear e Árvore de Pesquisa | F08 | DONE | 2026-11-27 23:39 | 2026-11-27 23:45 |
| F10 | Guerra de Hordas | F09 | DONE | 2026-11-27 23:45 | 2026-11-27 23:51 |
| F11 | Rainhas, Gemas, Loja e Skins | F10 | DONE | 2026-11-27 23:51 | 2026-11-27 23:58 |
| F12 | Missões, Conquistas e Estatísticas | F11 | DONE | 2026-11-27 23:58 | 2026-11-27 00:06 |
| F13 | Áudio procedural | F12 | DONE | 2026-11-27 00:06 | 2026-11-27 00:08 |
| F14 | i18n completo (5 idiomas) → **v1.0** | F13 | DONE | 2026-11-27 00:08 | 2026-11-27 00:14 |
| F15 | Eventos sazonais | F14 | DONE | 2026-11-27 00:14 | 2026-11-27 00:18 |
| F16 | Conteúdo máximo | F15 | DONE | 2026-11-27 00:18 | 2026-11-27 00:26 |
| F17 | Tutorial / FTUE | F16 | DONE | 2026-11-27 00:26 | 2026-11-27 00:33 |
| F18 | Balanceamento por simulação | F17 | DONE | 2026-11-27 00:33 | 2026-11-27 00:45 |
| F19 | Polimento, acessibilidade e performance | F18 | DONE | 2026-11-27 00:45 | 2026-11-27 00:48 |
| F20 | PWA, build e deploy → **v1.1** | F19 | DONE | 2026-11-27 00:48 | 2026-11-27 01:10 |
| F21 | QA final e relatório → **v1.2** | F20 | DONE | 2026-11-27 01:10 | 2026-11-27 01:16 |

## Log

### F00 - 2026-11-27 22:49 - DONE
- Vite+TS strict+Phaser+Preact, ESLint (core puro), Vitest, Playwright (porta 4391), scripts npm.
- Windows: usar npm.cmd/npx.cmd (npm.ps1 bloqueado por ExecutionPolicy).
- Porta 4173 ocupada por outro servico; smoke usa 4391.

### F01 - 2026-11-27 22:49 - DONE
- Core puro: rng mulberry32, formulas (Decimal), Simulation (ondas, movimento, alvo, status, recompensa, derrota/farm), comandos place/upgrade/sell. 17 testes, cobertura core 97%.
- Decisao: ataques sao hitscan com evento 'attack' (render desenha o projetil). Bloqueio/AoE/cura ficam na F04.

### F02 - 2026-11-27 22:51 - DONE
- Schemas zod, dados (5 formigas, 7 inimigos, bioma Jardim 16x16 com 3 trilhas, tiles construiveis derivados), i18n (t, plural, fallback pt-BR, 5 locales), formatNumber, check-i18n. 24 testes.

### F03 - 2026-11-27 22:55 - DONE
- iso.ts (toScreen/toGrid/pickTile), TextureFactory procedural (tiles, deco, 5 formigas, 7 inimigos, rainha, 4 frames), WorldView com pool/suavizacao/projeteis, DefenseScene com camera pan/zoom/pinca/duplo toque e hover. Demo ativo por padrao (?demo=0 desliga), ?stress=1.
- FPS headless (GL por software) ~30 com 300 inimigos; alvo >=55 so validavel em hardware (registrado).

### F04 - 2026-11-27 23:04 - DONE
- Bloqueio na trilha (Cortadeira ate 3 alvos, sofre dano e morre), AoE (Bombardeira), Cura (Curandeira), voadores, gosma da Lesma, invocacao do Cupim Rei, stomp do Louva-a-Deus Rei, Chuva de Acido da Rainha (onda 10+, energia por abate).
- WorldView com barras de HP, flash de acerto, numeros flutuantes, pop de morte, aneis AoE/cura e HUD minimo + seletor de tile.
- Fix Playwright Windows: ANGLE SwiftShader + workers=1.

### F05 - 2026-11-27 23:09 - DONE
- Economia idle: 6 camaras (Ninho, Fungos, Bercario, Despensa, Quartel, Trono), operarias geram Comida/s, larvas regeneram a cada 20s ate o limite.
- Migalhas clicaveis (8% chance, 6s TTL), upgrades x1/x10/xMax ate 1e300, pipeline de modificadores (core/economy/modifiers.ts).
- Cena ColonyScene em corte isometrico com operarias andando. 35 testes unitarios + 4 e2e verdes.

### F06 - 2026-11-27 23:14 - DONE
- Design system leve (styles.css, Icon SVG, Button/Panel/ProgressBar/ResourceCounter/Modal/BottomSheet).
- HUD com recursos animados, barra da Rainha, bioma/onda, velocidade/pausa e Chuva de Acido com anel radial.
- Abas Defesa, Colonia (x1/x10), Formigas (roster), abas futuras bloqueadas e Configuracoes.
- Layout responsivo desktop (sidebar) e mobile (bottom sheet). 35 unit + 4 e2e (desktop + mobile) verdes.

### F07 - 2026-11-27 23:17 - DONE
- Save/Load versionado (lz-string + base64 + checksum FNV-1a + backup + migracoes), autosave 10s/visibility/beforeunload, export/import/reset.
- Progresso offline (idle + 50% EMA ondas, limite 8h+Despensa, protecao relogio negativo, larvas), modal Bem-vinda de volta e RewardProvider no-op.
- 41 testes unitarios + 5 e2e verdes. Marco v0.1-mvp atingido.

### F08 - 2026-11-27 23:39 - DONE
- Formigas 6-8 (Tecela, Formiga-Bala, Correicao) e evolucoes Nv25/Nv50 para todas as 8 formigas + re-especializacao por 50 Gemas.
- Biomas 2-5 (Floresta, Deserto, Pantano, Cidade) com mapas 16x16, paletas, mecanicas ambientais e 20 novos inimigos/chefes com tracos.
- Habilidades Frenesi (w30) e Chamado da Colonia (w75), transicao automatica de bioma com banner e texturas por bioma em cache.
- 45 testes unitarios + 6 e2e (screenshots dos 5 biomas) verdes.

### F09 - 2026-11-27 23:45 - DONE
- Prestígio Enxamear (ganho incremental de Ferômon, bônus passivo +1%/Ferômon não gasto, confirmação e animação Revoada Nupcial).
- Árvore de Pesquisa completa: 48 nós em 4 ramos (Militar, Economia, Colônia, Guerra) com grafo SVG, pré-requisitos e todos os efeitos ligados a modifiers/sim/offline (Teto Nv200, Memória da Colônia, Velocidade x3, Auto-Evoluir, Patrulha Noturna, Despensa +2h).
- 48 testes unitários + 7 e2e verdes.

### F10 - 2026-11-27 23:51 - DONE
- Guerra de Hordas completa: 25 formigueiros rivais (5 por bioma), montagem de horda com Quartel/presets/Horda Recomendada.
- Batalha deterministica em 3 faixas no core (WarBattle) + cena WarScene isometrica horizontal, 3 levas, 3 habilidades da Rainha (Chuva de Acido, Frenesi, Feromonio de Recuo), timer 90s e estrelas (1-3).
- Recompensas: territorios (+3% idle + 1%/estrela), trofeus equipaveis (3+1 slots ligados a modifiers), Gemas (+25/+15), revanche diaria.
- 50 testes unitarios + 8 e2e verdes.

### F11 - 2026-11-27 23:58 - DONE
- 12 Rainhas colecionaveis (7 base + 4 evento + Imperatriz) com auras ligadas a modifiers e ativas proprias, desbloqueio automatico em chefes w50/w150/w300 e Gemas de primeiro abate de chefe (+5 / +50 marco).
- Sistema de Skins (58 itens: 48 formigas com >=12 acessorios procedurais em cache sob demanda, 4 Rainhas, 4 temas, 2 efeitos de projetil).
- Loja rotativa deterministica por data (4 skins + 1 rainha + Salto Temporal 1h + Preset Extra, refresh 1x/dia 20 Gemas) e Vestiario.
- 53 testes unitarios + 9 e2e verdes.

### F12 - 2026-11-27 00:06 - DONE
25 missoes diarias, 70 conquistas em 6 categorias, login 7 dias, toast e aba Missoes/Estatisticas. 56 unit + 10 e2e OK.

### F13 - 2026-11-27 00:06 - IN_PROGRESS
Iniciando audio procedural WebAudio (mixer, SFX e musica generativa).

### F13 - 2026-11-27 00:08 - DONE
Mixer WebAudio, 14 SFX sintetizados, musica generativa deterministica por bioma/chefe, mute por visibilidade e integracao em Configuracoes. 58 unit + 10 e2e OK.

### F14 - 2026-11-27 00:08 - IN_PROGRESS
Iniciando internacionalizacao completa (en-US, es-ES, zh-CN, ru-RU), i18n:check estrito e deteccao automatica.

### F14 - 2026-11-27 00:14 - DONE
Traducao completa de 431 chaves em 5 idiomas (pt-BR, en-US, es-ES, zh-CN, ru-RU), i18n:check --strict verde, deteccao automatica e screenshots nos 5 idiomas. 60 unit + 11 e2e OK. Tag v1.0.

### F15 - 2026-11-27 00:14 - IN_PROGRESS
Iniciando eventos sazonais (calendario, Computus, Lunar 2026-2035, trilha, loja e rainhas de evento).

### F15 - 2026-11-27 00:18 - DONE
6 eventos sazonais (Lunar 2026-2035, Pascoa Computus, Junina, Verao, Halloween, Natal virada de ano), moeda com conversao 10:1 apos 7d, trilha 10 marcos, loja, chefe a cada 25 ondas e reskin ?event=. 62 unit + 12 e2e OK.

### F16 - 2026-11-27 00:18 - IN_PROGRESS
Iniciando conteudo maximo (formigas 9-12, Selva, Abismo Infinito com mutadores, 5 rivais Selva, contra-ataques, skins e conquistas).

### F16 - 2026-11-27 00:26 - DONE
Formigas 9-12 com evolucoes, Bioma Selva (251-300 + Imperatriz + 5 rivais), Abismo Infinito (301+ com 6 mutadores), contra-ataques de rivais, 84 skins e i18n completo (494 chaves). 65 unit + 13 e2e OK.

### F17 - 2026-11-27 00:26 - IN_PROGRESS
Iniciando tutorial FTUE declarativo, cutscene de 3 quadros e dicas contextuais.

### F17 - 2026-11-27 00:33 - DONE
Engine declarativa de tutorial FTUE, cutscene 3 quadros, dicas contextuais, botao pular e retomada exata apos reload. 66 unit + 14 e2e OK.

### F18 - 2026-11-27 00:33 - IN_PROGRESS
Iniciando simulador de balanceamento automatizado (scripts/balance-sim.ts) e relatorio.

### F18 - 2026-11-27 00:45 - DONE
Simulador scripts/balance-sim.ts + docs/BALANCE_REPORT.md. Todos os marcos dentro de +-25% do GDD 17 (w10 7.5m, evo25 20.8m, w50 52.9m, w60 97.8m, Rainha 9.2d) e dominancia <= 1.64x. 66 unit OK.

### F19 - 2026-11-27 00:45 - IN_PROGRESS
Iniciando polimento, juice, acessibilidade, atalhos, culling e tela de creditos.

### F19 - 2026-11-27 00:48 - DONE
Juice (squash/stretch, shake, baloes de fala), culling de camera, qualidade grafica, modo daltonico Okabe-Ito, atalhos (Espaco/1-3/Q/Esc), foco teclado e creditos. Stress 300 inimigos ~30.5 FPS em SwiftShader headless (software WebGL). 66 unit + 15 e2e OK.

### F20 - 2026-11-27 00:48 - IN_PROGRESS
Iniciando PWA, icones procedurais, otimizacao de build, _headers, README e verificacao wrangler.

### F20 - 2026-11-27 01:10 - DONE
Capa retro 70s/80s + refinamento 3D + paralaxe 5 camadas + TTFF <5s (docs/TTFF_ANALYSIS.md) + PWA offline (manifest, icones procedurais, dist/sw.js, _headers, README, bundle 495 kB gzip). Sub-tarefa deploy Cloudflare Pages marcada BLOCKED-USER (wrangler whoami sem autenticacao; rodar npx wrangler login). Tag v1.1.

### F21 - 2026-11-27 01:10 - IN_PROGRESS
Executando QA final (sessao longa acelerada + suite completa + FINAL_REPORT.md).

### F21 - 2026-11-27 01:16 - DONE
QA final aprovado: 66 testes unitarios, 18 testes E2E Playwright (incluindo sessao completa acelerada, 5 idiomas, 6 eventos, PWA offline, capa retro e TTFF <5s), i18n:check --strict (534 chaves x 5 idiomas) e balanceamento OK. docs/FINAL_REPORT.md escrito. Tag v1.2.
