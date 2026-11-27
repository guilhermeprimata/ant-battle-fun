# 🧭 DECISIONS — Registro de decisões

## Decisões de design (entrevista /grill-me, 2026-11-26)
| # | Tema | Decisão |
|---|---|---|
| 1 | Plataforma/stack | Web (desktop + mobile), TypeScript + Phaser 3 + Vite |
| 2 | Core loop | Híbrido: TD por ondas (núcleo) + idle/incremental com offline e prestígio + Guerra de Hordas como modo de ataque |
| 3 | Perspectiva | Isométrica 2.5D |
| 4 | Assets | Arte procedural/vetorial gerada por código (trocável por sprites no futuro) |
| 5 | Torres | Formigas especializadas posicionadas em tiles; inimigos em caminhos fixos até a Rainha |
| 6 | Economia | Comida, Larvas (população), Ferômon (prestígio) + Gemas (premium ganha jogando) |
| 7 | Progressão | Ondas infinitas automáticas, chefe a cada 10, derrota = recuar ondas (sem game over), biomas por chefe-marco |
| 8 | Guerra de Hordas | Mapa de rivais de IA, montagem de horda, batalha automática em lane com habilidades da Rainha, territórios = bônus idle |
| 9 | Negócio/save | Single-player offline, sem dinheiro real, localStorage + export/import, offline de 8h (ampliável), arquitetura pronta para anúncios recompensados |
| 10 | Idioma/tom | pt-BR (padrão), en-US, es-ES, zh-CN, ru-RU · casual e bem-humorado · cartoon · 12+ · sessões de 3–15 min |
| 11 | Escopo | V1 + polimento de lançamento (tutorial, balanceamento por simulação, PWA, deploy no Cloudflare Pages) + conteúdo máximo (eventos sazonais, skins, rainhas colecionáveis) |
| 12 | Autoexecução | PROGRESS.md + prompt orquestrador com gates de qualidade, commit por fase e política de 3 tentativas → BLOCKED |
| 13 | Upgrades | Nível (1.15^n) + evolução em ramos (Nv25 e Nv50) + pesquisa global com Ferômon; rainhas com aura + ativa |
| 14 | Colecionáveis | Gemas obtidas jogando + loja rotativa de skins e rainhas (sem gacha) |
| 15 | Nome | **Ant Battle & Fun** |

## Decisões de implementação
- 2026-11-26 · F00/F04 · Playwright configurado com `workers: 1` e `--use-gl=angle --use-angle=swiftshader` para estabilidade WebGL no Windows headless.
- 2026-11-26 · F04 · Bloqueadoras (Cortadeira) só podem ser posicionadas em tiles da trilha; demais formigas nos tiles construíveis adjacentes.
- 2026-11-26 · F04 · Habilidade Chuva de Ácido usa `50×` a média de dano das formigas com ataque (mínimo 10) em raio 3.0.
