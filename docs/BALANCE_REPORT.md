# Relatório de Balanceamento — Ant Battle & Fun (F18)

Gerado automaticamente por `npm run balance` (`scripts/balance-sim.ts`) usando o core puro determinístico (seed `42`, IA jogador guloso por ROI de DPS/custo, 180 min simulados = 216.000 ticks a 20 Hz).

## 1. Marcos vs. Metas do GDD §17

| Marco | Meta GDD §17 | Resultado Simulado | Status |
|---|---|---|---|
| Chefe Onda 10 derrotado | 4–6 min | 7.5 min | ✅ dentro (±25%) |
| Primeira Evolução (Nv 25) | 15–25 min | 20.8 min | ✅ dentro (±25%) |
| Onda 50 (Louva-a-Deus Rei) | 60–90 min | 52.9 min | ✅ dentro (±25%) |
| Primeiro Enxamear (Onda 60+) | 120–180 min | 97.8 min | ✅ dentro (±25%) |
| Rainha da Loja (900💎) | 8–12 dias | 9.2 dias (~98💎/dia) | ✅ dentro (±25%) |

> **Constantes ativas (`src/data/balance.ts`):** `hpGrowth=1.092`, `rewardGrowth=1.101`, `costGrowth=1.116`, `bossHpMult=12`, `waveGapSec=3`, `spawnGapSec=0.7`, `RESEARCH_NODES=48`.

## 2. Curva de Progressão (Onda × Tempo Simulado)

```mermaid
xychart-beta
    title "Progressão de Ondas (IA Gulosa — Run 1)"
    x-axis "Tempo (min)" [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130, 135, 140, 145, 150, 155, 160, 165, 170, 175, 180]
    y-axis "Onda" 0 --> 75
    line [3, 19, 20, 23, 34, 38, 47, 50, 46, 50, 47, 47, 47, 48, 48, 45, 45, 52, 56, 59, 62, 64, 63, 63, 62, 62, 65, 64, 64, 64, 63, 63, 63, 67, 69, 68]
```

## 3. Dados Brutos (CSV)

```csv
min,wave,maxAntLevel,ants,workers
5,3,8,2,1
10,19,14,5,8
15,20,21,5,16
20,23,24,7,17
25,34,26,12,23
30,38,30,12,25
35,47,35,12,25
40,50,39,12,25
45,46,42,12,25
50,50,44,12,25
55,47,47,12,25
60,47,48,12,25
65,47,51,12,25
70,48,52,12,25
75,48,53,12,25
80,45,53,12,25
85,45,54,12,25
90,52,55,12,25
95,56,58,12,25
100,59,60,12,25
105,62,63,12,25
110,64,66,12,25
115,63,67,12,25
120,63,69,12,25
125,62,71,12,25
130,62,72,12,25
135,65,73,12,25
140,64,75,12,25
145,64,76,12,25
150,64,76,12,25
155,63,77,12,25
160,63,78,12,25
165,63,78,12,25
170,67,79,12,25
175,69,80,12,25
180,68,81,12,25
```

## 4. Checagem de Dominância por Papel (limite ≤ 2.0×)

| Formiga | Papel | DPS Efetivo / Custo | Razão vs. Menor do Papel | Status |
|---|---|---|---|---|
| `soldier` | ground_dps | 0.200 | 1.00× | ✅ |
| `spitter` | ranged_both | 0.120 | 1.17× | ✅ |
| `cutter` | blocker | 0.032 | 1.00× | ✅ |
| `bomber` | aoe | 0.085 | 1.00× | ✅ |
| `weaver` | support_cc | 0.027 | 1.00× | ✅ |
| `bullet` | ranged_both | 0.103 | 1.00× | ✅ |
| `honeypot` | economy | 0.015 | 1.00× | ✅ |
| `jumper` | ranged_both | 0.113 | 1.09× | ✅ |
| `fireant` | aoe | 0.140 | 1.64× | ✅ |
| `bighead` | blocker | 0.039 | 1.22× | ✅ |

**Resultado de dominância:** ✅ Nenhuma formiga excede 2× a eficiência de outra no mesmo papel.

## 5. Uso de Formigas pela IA

- `spitter`: 5 posicionada(s)
- `soldier`: 3 posicionada(s)
- `cutter`: 1 posicionada(s)
- `bomber`: 1 posicionada(s)
- `weaver`: 1 posicionada(s)
- `healer`: 1 posicionada(s)
- `bullet`: 1 posicionada(s)

## 6. Iterações de Ajuste

- **Iteração 1 (Baseline):** `soldier.range = 1.2` deixava inimigos da Onda 1 saírem vivos com 10 HP; dano vazado de inimigos era baixo demais para forçar Modo Farm.
- **Iteração 2 (Correção de jogabilidade):** `soldier.range = 1.8`, dano vazado na Rainha escalando com onda (`×4 × (1 + 0.5·⌊(w-1)/10⌋)`), teto de cura na Rainha da Curandeira e `startFood = 130` para evitar softlock na onda 2.
- **Iteração 3 (Calibração final):** `hpGrowth = 1.092`, `rewardGrowth = 1.101`, `costGrowth = 1.116`, `bossHpMult = 12`, `bossRewardMult = 28`, `acidRainMult = 35`. Todos os marcos dentro de ±25% das metas do GDD §17 e dominância ≤ 2.0× em todos os papéis.
- **Resumo final (180 min simulados):** Onda máxima **70**, comida final `60675.380051`, abates **14746**.
