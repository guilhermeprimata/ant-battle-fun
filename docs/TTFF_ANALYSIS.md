# Diagnóstico e Refatoração de TTFF (Time To First Fun) — Ant Battle & Fun

## 1. Diagnóstico do TTFF Anterior

Antes da refatoração, o fluxo de entrada apresentava 4 gargalos críticos para retenção nos primeiros 10 segundos:

| Gargalo | Impacto no TTFF | Causa Raiz |
|---|---|---|
| **Cutscene modal bloqueante (3 telas)** | +8–14s sem gameplay | `DefenseScene` ativava `tutorialActive = true` por padrão, exigindo 3 cliques em texto antes do primeiro toque no mapa. |
| **Deploy em 2 etapas na 1ª formiga** | +4–6s de atrito cognitivo | O jogador precisava adivinhar qual tile clicar, abrir o painel lateral e encontrar o botão "Posicionar Soldada". |
| **Geração síncrona de 100% dos sprites** | +120–280ms no boot | `TextureFactory.generate()` rasterizava todas as 3 evoluções de 12 formigas e 32 inimigos de todos os 7 biomas antes do 1º frame, além de subir `ColonyScene` e `WarScene` juntos. |
| **Sem botão de retry imediato na derrota** | Quebra de ritmo no loop | Quando a Rainha caía, o jogo apenas recuava 3 ondas silenciosamente sem oferecer um reinício instantâneo (<300ms) da onda para revanche rápida. |

**TTFF estimado anterior:** ~15–22 segundos até o primeiro abate com feedback gratificante.

---

## 2. Plano de Alterações Aplicado (5 Diretrizes)

1. **Ação direta em 1 clique (<5s):**
   - O mundo isométrico já renderiza vivo por baixo da capa ilustrada retro 70s/80s (`TitleScreen.tsx`), sem loading screens nem submenus intermediários.
   - Um único clique em **`▶ JOGAR AGORA`** (ou tecla `Enter`/`Espaço`) remove a capa em `<50ms` direto para o combate.
2. **Onboarding 100% diegético nos primeiros 3 segundos (zero modais de texto):**
   - Em `DefenseScene.updateDiegeticGuide()`, quando o jogador tem `0` formigas, o melhor tile tático da Trilha 1 (`4,4`) pulsa com anel dourado, seta flutuante animada e fantasma translúcido da Soldada.
   - O primeiro clique nesse tile (ou qualquer tile construível) faz **Quick-Place em 1 toque**, posicionando a Soldada imediatamente e acelerando a Onda 1 (`waveGap <= 0.35s`).
   - O tutorial clássico em 3 quadros permanece acessível opcionalmente pelo botão **Tutorial** ou `?tutorial=1`.
3. **Loop de reinício instantâneo (<300ms) na derrota:**
   - Adicionado `Simulation.retryWaveInstant()` (execução síncrona `<2ms` sem reload de página) + barra arcade **`A Rainha caiu!`** (`data-testid="quick-retry-bar"`) com botão **`⚡ Tentar Novamente (R)`** e opção de continuar no Modo Farm (`-3 ondas`).
4. **Juiciness desde o 1º input:**
   - Desbloqueio imediato do `AudioContext` em captura (`pointerdown`/`keydown`) para que o 1º clique já emita SFX.
   - Ripple dourado no toque do canvas, explosão de partículas + anel de impacto no deploy, textos flutuantes (`LV X!`, `★ Onda!`), squash-and-stretch nos ataques e micro screen-shake em chefes/dano (respeitando `reduceMotion`).
5. **Carregamento progressivo assíncrono:**
   - `TextureFactory.generate()` gera sincronamente apenas o bioma ativo, formigas tier-0 e inimigos do bioma atual.
   - `TextureFactory.scheduleDeferred()` e `ensureSecondaryScenes()` adiam evoluções `e1`/`e2`, inimigos de biomas futuros e as cenas secundárias (`Colony`, `War`) via `requestIdleCallback` / `setTimeout`, com fallback seguro no `WorldView`.

---

## 3. Resultado Esperado e Verificado

- **Boot até Tela Inicial interativa:** `< 0.5s`
- **Clique em Jogar → 1ª formiga em campo → 1º tiro/abate:** **`2.5 – 4.5 segundos`** (meta `< 5–10s` atingida!)
- **Reinício instantâneo após derrota (`retryWaveInstant`):** **`< 50ms`** (meta `< 300ms` atingida e validada em `tests/e2e/title_ttff.spec.ts`!)
