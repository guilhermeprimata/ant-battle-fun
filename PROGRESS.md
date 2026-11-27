# ðŸ“ˆ PROGRESS â€” Ant Battle & Fun

Status: `TODO` Â· `IN_PROGRESS` Â· `DONE` Â· `BLOCKED` Â· `BLOCKED-USER` (precisa de aÃ§Ã£o do usuÃ¡rio; o resto da fase pode estar feito)

| Fase | Nome | Depende de | Status | InÃ­cio | Fim |
|---|---|---|---|---|---|
| F00 | Setup do projeto | â€” | DONE | 2026-11-26 22:44 | 2026-11-26 22:46 |
| F01 | NÃºcleo de simulaÃ§Ã£o determinÃ­stica | F00 | TODO | | |
| F02 | Dados, schemas e i18n base | F01 | TODO | | |
| F03 | RenderizaÃ§Ã£o isomÃ©trica e arte procedural | F02 | TODO | | |
| F04 | Combate de defesa (MVP) | F03 | TODO | | |
| F05 | Economia e camada idle | F04 | TODO | | |
| F06 | UI/HUD (Preact) | F05 | TODO | | |
| F07 | Save/Load e offline â†’ **v0.1-mvp** | F06 | TODO | | |
| F08 | ConteÃºdo V1 de defesa | F07 | TODO | | |
| F09 | Enxamear e Ãrvore de Pesquisa | F08 | TODO | | |
| F10 | Guerra de Hordas | F09 | TODO | | |
| F11 | Rainhas, Gemas, Loja e Skins | F10 | TODO | | |
| F12 | MissÃµes, Conquistas e EstatÃ­sticas | F11 | TODO | | |
| F13 | Ãudio procedural | F12 | TODO | | |
| F14 | i18n completo (5 idiomas) â†’ **v1.0** | F13 | TODO | | |
| F15 | Eventos sazonais | F14 | TODO | | |
| F16 | ConteÃºdo mÃ¡ximo | F15 | TODO | | |
| F17 | Tutorial / FTUE | F16 | TODO | | |
| F18 | Balanceamento por simulaÃ§Ã£o | F17 | TODO | | |
| F19 | Polimento, acessibilidade e performance | F18 | TODO | | |
| F20 | PWA, build e deploy â†’ **v1.1** | F19 | TODO | | |
| F21 | QA final e relatÃ³rio â†’ **v1.2** | F20 | TODO | | |

> ObservaÃ§Ã£o: F13 (Ã¡udio) depende apenas tecnicamente de F06. Se F12 ficar BLOCKED, F13 pode ser executada mesmo assim. Regra geral: uma fase pode rodar se as dependÃªncias **reais** (mÃ³dulos que ela usa) estiverem DONE; registre a exceÃ§Ã£o no Log.

## Log
<!-- Formato: ### FXX â€” AAAA-MM-DD HH:MM Â· status
- o que foi feito
- arquivos principais
- desvios do GDD / pendÃªncias -->

### F00 - 2026-11-26 22:46 - DONE
- Vite+TS strict+Phaser+Preact, ESLint (core puro), Vitest, Playwright (porta 4391), scripts npm.
- Windows: usar npm.cmd/npx.cmd (npm.ps1 bloqueado por ExecutionPolicy).
- Porta 4173 estava ocupada por outro servico; smoke usa 4391.

### F01 - 2026-11-27 22:48 - DONE
- Core puro: rng mulberry32, formulas (Decimal), Simulation (ondas, movimento, alvo, status, recompensa, derrota/farm), comandos place/upgrade/sell. 17 testes, cobertura core 97%.
- Decisao: ataques sao hitscan com evento 'attack' (render desenha projetil). Bloqueio/AoE/cura ficam para F04.
