# 🐜 Ant Battle & Fun — Game Design Document (GDD)

> Versão 1.0 · Fonte da verdade do projeto. Toda implementação deve seguir este documento.
> Quando algo não estiver especificado, o agente decide com bom senso e registra em `docs/DECISIONS.md`.

---

## 0. Ficha técnica

| Item | Definição |
|---|---|
| Nome | **Ant Battle & Fun** |
| Gênero | Tower Defense por ondas + Idle/Incremental + Guerra de Hordas + Estratégia casual |
| Plataforma | Web (desktop + mobile), PWA instalável |
| Stack | TypeScript (strict) · Phaser 3 · Vite · Preact (UI DOM) · break_infinity.js · zod · Vitest · Playwright |
| Perspectiva | Isométrica 2.5D (tiles 64×32) |
| Arte | 100% procedural/vetorial gerada por código (Phaser Graphics → texturas em runtime) |
| Áudio | Procedural via WebAudio (SFX sintetizados + música generativa) |
| Idiomas | pt-BR (padrão/origem), en-US, es-ES, zh-CN, ru-RU |
| Público | 12+ · sessões de 3–15 min · tom casual, cartoon, bem-humorado |
| Monetização | Nenhuma com dinheiro real. Moeda premium **Gemas** obtida apenas jogando. Arquitetura preparada para "anúncio recompensado" futuro (interface `RewardProvider` com implementação no-op). |
| Persistência | localStorage, save versionado com migrações, export/import em texto |
| Deploy | Cloudflare Pages |

---

## 1. Visão e pilares

**Elevator pitch:** *"Você é a Rainha de um formigueiro atrevido. Posicione formigas com personalidade para defender a colônia de cupins, aranhas e até um robô aspirador — enquanto ela cresce sozinha, mesmo offline. Depois, monte hordas e conquiste os formigueiros rivais!"*

### Pilares
1. **Sempre progredindo** — todo minuto (online ou offline) gera progresso visível.
2. **Leitura instantânea** — silhuetas e cores distintas; o jogador entende a batalha num relance, até no celular.
3. **Formigas com personalidade** — cada tipo tem nome, bordão, animação idle e humor.
4. **Decisões curtas e significativas** — escolhas de evolução, composição de horda e pesquisa importam; nada de microgerenciamento obrigatório.
5. **Respeito ao jogador** — sem pay-to-win, sem dark patterns; tudo se ganha jogando.

---

## 2. Loops de jogo

```mermaid
flowchart TD
  A["Ondas automáticas atacam o formigueiro"] --> B["Inimigos derrotados dão Comida"]
  B --> C["Gastar Comida: posicionar e evoluir formigas, câmaras e operárias"]
  C --> A
  C --> D["Chefe a cada 10 ondas: Gemas + avanço de bioma"]
  D --> E["Enxamear (prestígio): ganha Ferômon"]
  E --> F["Árvore de Pesquisa e bônus permanentes"]
  F --> A
  C --> G["Guerra de Hordas: atacar formigueiros rivais"]
  G --> H["Territórios: bônus idle permanente + Troféus + Gemas"]
  H --> C
  D --> I["Gemas: Loja rotativa de Rainhas e Skins"]
```

| Loop | Duração | Ações |
|---|---|---|
| Micro | segundos | Tocar em migalhas de comida que caem, ativar habilidade da Rainha, acelerar ondas (x1/x2/x3) |
| Meso | minutos | Comprar e evoluir formigas, escolher ramos de evolução, derrotar chefes, atacar rivais |
| Macro | horas/dias | Enxamear, pesquisa, desbloquear biomas, colecionar rainhas e skins, eventos sazonais |

---

## 3. Recursos e economia

| Recurso | Ícone | Fonte | Uso | Reseta no Enxamear? |
|---|---|---|---|---|
| **Comida** | 🍃 | Kills, Operárias (idle), Câmara de Fungos, territórios, migalhas clicáveis | Comprar e evoluir formigas, câmaras e operárias, treinar hordas | Sim |
| **Larvas** (População) | 🥚 | Produção contínua da Rainha / Berçário (é um limite, não um gasto permanente) | Cada formiga posicionada ou unidade de horda ocupa N larvas | Sim |
| **Ferômon** | 💜 | Enxamear (prestígio) | Árvore de Pesquisa; cada Ferômon **não gasto** dá +1% de dano e de comida global | Não |
| **Gemas** | 💎 | Primeiro abate de chefe, conquistas, missões diárias, conquista de rivais, eventos | Loja rotativa (rainhas, skins), conveniências (Salto Temporal) | Não |
| **Moeda de Evento** | 🎃🎄🧧… | Apenas durante eventos sazonais | Loja do evento | Expira 7 dias após o fim do evento (convertida em Gemas, 10:1) |

Todos os valores numéricos de moeda usam `Decimal` (break_infinity.js). Formatação: `1.23K, 4.56M, 7.89B, 1.00T, 1.00aa, 1.00ab…` e opção de notação científica nas Configurações.

### 3.1 Colônia (camada idle)
Câmaras construídas numa tela "Colônia" (corte isométrico do formigueiro):

| Câmara | Efeito por nível | Custo base (Comida) | Crescimento |
|---|---|---|---|
| Ninho das Operárias | +1 Operária (cada uma gera 1 Comida/s × multiplicadores) | 25 | 1.12^n |
| Câmara de Fungos | +8% na produção das Operárias | 500 | 1.18^n |
| Berçário | +2 de limite de Larvas | 200 | 1.20^n |
| Despensa | +30 min de limite de progresso offline (base 8h; máx. 24h, com pesquisa) | 2.000 | 1.35^n |
| Quartel | +1 slot de horda (capacidade de larvas na Guerra) | 1.000 | 1.25^n |
| Trono da Rainha | +10% de HP da Rainha, +2% de dano global | 5.000 | 1.30^n |

Larvas iniciais: 6. A Rainha produz 1 larva a cada 20s até o limite (mecânica visual: larvas surgem no ninho).

### 3.2 Progresso offline
- Ao voltar, calcula-se `Δt = min(agora − últimoSave, limiteOffline)`; relógio negativo → 0; Δt > 30 dias → limita a 30 dias.
- Ganho offline = `ComidaIdle/s × Δt` + `ComidaDeOndas/s_estimada × Δt × 0.5`, onde `ComidaDeOndas/s_estimada` = média móvel (últimos 5 min online) da comida por segundo obtida em ondas **na maior onda estável**.
- As ondas **não avançam** offline (evita injustiça); só farmam. A pesquisa "Patrulha Noturna" permite avançar até +10 ondas offline.
- Tela "Bem-vinda de volta, Rainha!" com resumo e botão ×2 (no V1 o botão aparece só se `RewardProvider.available()`; no no-op ele fica oculto).

---

## 4. Modo Defesa (núcleo)

### 4.1 Mapa
- Grade isométrica de 16×16 tiles por bioma, com terreno decorativo procedural (grama, pedras, folhas, gotas).
- **Formigueiro/Rainha** num tile-alvo; **1 a 3 trilhas** fixas (spawns) convergem até ela. A 2ª trilha abre na onda 20 do bioma e a 3ª na onda 35.
- Tiles **construíveis** (marcados com terra fofa) ficam adjacentes às trilhas. Trilhas não são construíveis, exceto por bloqueadoras (Cortadeira, Soldada-Sentinela), que vão **na trilha**.
- Câmera: pan (arrastar), zoom (pinça/scroll, 0.6×–2×), duplo toque centraliza a Rainha.

### 4.2 Ondas
- Contínuas e automáticas, com 3s de intervalo entre ondas (encurtável). Velocidade de jogo x1/x2/x3 (x3 é desbloqueado por pesquisa).
- Fórmulas (todas em `src/data/balance.ts`, tunáveis):

```
inimigosNaOnda(n)  = min(8 + floor(0.6 * n), 45)
hpInimigo(n)       = hpBase * 1.09^(n-1) * multBioma
recompensa(n)      = recBase * 1.078^(n-1)
chefe              = a cada 10 ondas; HP = 30 × hpInimigo(n); 1 chefe + escolta
chefe-marco        = ondas 50, 100, 150, 200, 250 (300 no conteúdo máximo): desbloqueia o próximo bioma
```

- Composição da onda: pesos por bioma. Inimigos especiais entram gradualmente (tabela 4.5). Ondas "temáticas" a cada 5 (enxame rápido, blindados, voadores…).
- **Derrota:** se o HP da Rainha zera, a onda falha, o jogador recua 3 ondas e entra em **Modo Farm** (repete a onda atual) até apertar "Avançar" ou até a opção Auto-Avançar tentar de novo após 60s. **Não existe game over.**

### 4.3 Bioma e progressão
| # | Bioma | Ondas | Paleta | Mecânica ambiental |
|---|---|---|---|---|
| 1 | Jardim | 1–50 | verdes e marrons quentes | nenhuma (tutorial) |
| 2 | Floresta | 51–100 | verdes escuros e musgo | Neblina: alcance −10% a cada 3ª onda |
| 3 | Deserto | 101–150 | areia e laranja | Calor: Curandeiras curam −20% e inimigos +10% de velocidade ao meio-dia (ciclo de 4 ondas) |
| 4 | Pântano | 151–200 | verde-água e roxo | Poças: tiles aleatórios lentificam inimigos (bom) e formigas (ruim) |
| 5 | Cidade (quintal urbano) | 201–250 | cinza, concreto e neon | Pisadas: a cada 7 ondas, um "pé gigante" atordoa uma área (aviso de 3s) |
| 6* | Selva Amazônica | 251–300 | verde vivo e vermelho | Chuva tropical: ácido +20%, fogo −30% |
| ∞ | Abismo Infinito | 301+ | escuro e bioluminescente | Mutadores aleatórios por onda (ex.: inimigos invisíveis, regeneração, velocidade) |

*Conteúdo máximo.

Após o Enxamear, o jogador volta à onda 1. A pesquisa "Memória da Colônia" permite começar em ondas mais altas (10% da maior onda, até 50%).

### 4.4 Formigas-Torre
Cada formiga ocupa 1 tile e custa **Comida** (compra) + **Larvas** (ocupação). Ela tem nível (1–100; o teto sobe até 200 com pesquisa).

```
custoNivel(L)  = custoBase * 1.15^(L-1)
dano(L)        = danoBase * L * 2^floor(L/25) * multGlobais
hpFormiga(L)   = hpBase * (1 + 0.12*(L-1)) * 1.5^floor(L/25)
```

**Evolução em ramos:** no **Nv 25** o jogador escolhe o ramo A ou B; no **Nv 50** escolhe uma das 2 especializações do ramo escolhido (total de 6 formas por formiga). A escolha é livre para refazer por 50 Gemas ou grátis após o Enxamear.

Tipos de dano: **Físico** (reduzido por Armadura), **Ácido** (reduzido por Resistência Ácida), **Fogo**, **Veneno** (DoT, ignora armadura). Alvos: só terrestres, só aéreos ou ambos.

| # | Formiga | Papel | Dano/atq·s/alcance | Custo · Larvas | Personalidade (bordão) |
|---|---|---|---|---|---|
| 1 | **Soldada** | Melee, alvo único, terrestre | 10 · 1.0 · 1.2 | 50 · 1 | Sargento durona. "Ninguém passa pelo meu formigueiro!" |
| 2 | **Atiradora de Ácido** | Ranged, ambos | 8 · 1.2 · 3.5 | 80 · 1 | Química nerd de óculos. "Ciência, baby!" |
| 3 | **Cortadeira** | Bloqueadora (na trilha), segura 3 inimigos, HP 200 | 4 · 0.8 · 1.0 | 100 · 2 | Grandona gentil que carrega uma folha como escudo. "Desculpa… mas não." |
| 4 | **Bombardeira** | AoE (raio 1.2), terrestre | 20 · 0.4 · 3.0 | 150 · 2 | Piromaníaca risonha. "BUM! Hehehe." |
| 5 | **Curandeira** | Cura formigas (15 HP/s, raio 2.5) e a Rainha (2 HP/s) | — | 120 · 1 | Enfermeira zen. "Respira… e morde." |
| 6 | **Tecelã** | Lentidão de 35% com seda, ambos | 3 · 1.0 · 3.0 | 140 · 1 | Artesã vaidosa. "Seda de grife!" |
| 7 | **Formiga-Bala** | Sniper com atordoamento de 0.5s | 60 · 0.33 · 2.5 | 250 · 2 | Silenciosa, só diz "…ai." |
| 8 | **Correição** | Invoca 3 mini-formigas a cada 6s (HP 30, dano 5) | — | 300 · 3 | Comandante de enxame. "NÓS somos a horda!" |
| 9* | **Pote-de-Mel** | Economia: +5% de comida por abate num raio de 2.5; gera Comida/s | — | 200 · 1 | Rechonchuda feliz. "Docinho?" |
| 10* | **Saltadora** | Anti-aérea, salta até o alvo (dano ×2 em voadores) | 25 · 1.0 · 3.0 | 220 · 1 | Atleta hiperativa. "Pula! Pula! Pula!" |
| 11* | **Lava-pés de Fogo** | Fogo em cone com queimadura (DoT) | 6/tick · 4/s · 2.0 | 260 · 2 | Esquentadinha. "Tá pegando fogo, bicho!" |
| 12* | **Cabeçuda** | Escudo: aura que absorve dano das formigas próximas e reduz o dano à Rainha em 10% | — | 280 · 2 | Porteira cabeça-dura. "Fechado pra balanço." |

*Conteúdo máximo (Fase 16).

**Árvore de evolução (Nv 25 → Nv 50):**

| Formiga | Ramo A (Nv25) → A1 / A2 (Nv50) | Ramo B (Nv25) → B1 / B2 (Nv50) |
|---|---|---|
| Soldada | **Mandíbula** (cleave em 3 alvos) → Berserker (+dano com HP baixo) / Lâmina Dupla (2 golpes) | **Sentinela** (vai na trilha, bloqueia 2, +armadura) → Muralha Viva (bloqueia 4) / Guardiã Real (aura de +30% de armadura) |
| Atiradora | **Corrosiva** (−25% de armadura no alvo) → Derretedora (poça de DoT ácido) / Perfurante (atravessa 3) | **Congelante** (lentidão de 30%) → Criogênica (congela 1s a cada 5 tiros) / Névoa Gélida (lentidão em área) |
| Cortadeira | **Jardineira** (regen + 2 Comida/s) → Fazendeira de Fungo (+10 Comida/s) / Espinhosa (reflete 30% do dano) | **Muralha de Folhas** (HP ×2, provoca) → Fortaleza (bloqueia 6) / Colosso (atordoa ao bloquear) |
| Bombardeira | **Fragmentação** (3 sub-bombas) → Tapete de Bombas / Mina Terrestre | **Resina Napalm** (fogo + lentidão) → Inferno / Âmbar (prende inimigos 2s) |
| Curandeira | **Médica de Campo** (revive 1 formiga a cada 30s) → Cirurgiã (revive instantânea) / Vacina (imunidade a status) | **Inspiradora** (aura de +20% de dano) → Maestrina (+20% de velocidade de ataque) / Hino da Rainha (cura a Rainha ×5) |
| Tecelã | **Casulo** (enraíza 1.5s) → Múmia (enraizado recebe +50% de dano) / Rede Larga (casulo em 3) | **Teia Grudenta** (área persistente de lentidão) → Labirinto (redireciona inimigos para trás 1 tile) / Teia Elétrica (DoT) |
| Formiga-Bala | **Dor Lancinante** (atordoamento de 1.5s) → Choque em Cadeia / Pesadelo (medo: o inimigo recua) | **Executora** (×3 em HP < 30%) → Ceifadora (execução instantânea em HP < 10% de não-chefes) / Caçadora de Chefes (+100% vs chefes) |
| Correição | **Enxame** (5 minis) → Maré Negra (10 minis menores) / Kamikaze (minis explodem) | **Marabunta** (minis com 3× HP/dano) → Legião (minis com armadura) / Generala (1 mini-elite) |
| Pote-de-Mel* | **Banco de Mel** (juros: +1% da Comida a cada 60s, com teto) → Tesouraria / Mercado | **Néctar** (cura + aceleração) → Hidromel (frenesi) / Geleia Real (+XP de nível) |
| Saltadora* | **Acrobata** (salta em cadeia por 3 alvos) → Trapezista / Bumerangue | **Caçadora Aérea** (×4 vs voadores) → Falcoeira / Para-raios |
| Lava-pés* | **Brasa** (queima mais tempo) → Vulcânica / Fênix (renasce) | **Picada Tóxica** (veneno + fogo) → Peste / Toxina Paralisante |
| Cabeçuda* | **Porta Blindada** (escudo maior) → Cofre / Bunker | **Espelho** (reflete projéteis) → Prisma / Retaliação |

Nomes, descrições e números dos ramos finais ficam em `src/data/ants.ts`. O agente completa os números seguindo esta regra: **cada especialização do Nv 50 ≈ +60% de efetividade sobre a forma Nv 25 no seu nicho**.

### 4.5 Inimigos
Atributos: HP base, Velocidade (tiles/s), Armadura (% de redução física), Resistência Ácida (%), Dano à Rainha, Recompensa base, Traços.

| Bioma | Inimigo | HP | Vel | Arm | ResÁc | Rainha | Rec | Traços |
|---|---|---|---|---|---|---|---|---|
| Jardim | Cupim Operário | 30 | 1.0 | 0 | 0 | 1 | 2 | básico |
| Jardim | Cupim Soldado | 70 | 0.8 | 30% | 0 | 2 | 5 | blindado |
| Jardim | Joaninha | 40 | 1.3 | 0 | 20% | 1 | 4 | **voadora** |
| Jardim | Lesma | 200 | 0.4 | 0 | −30% | 3 | 10 | deixa gosma que acelera aliados em 20% |
| Jardim | Pulgão | 15 | 1.4 | 0 | 0 | 1 | 1 | enxame (×3 por slot) |
| Jardim | Cupim Rei *(chefe w10/w30)* | ×30 | 0.6 | 20% | 0 | 10 | ×20 | invoca cupins |
| Jardim | **Louva-a-Deus Rei** *(chefe-marco w50)* | ×60 | 0.7 | 25% | 10% | 25 | ×50 | golpe em área a cada 5s que atordoa formigas |
| Floresta | Aranha Saltadora | 60 | 1.6 | 10% | 0 | 2 | 6 | pula bloqueadoras |
| Floresta | Centopeia | 150 | 0.9 | 15% | 0 | 3 | 9 | ao morrer, divide-se em 2 metades (40% de HP) |
| Floresta | Vespa | 55 | 1.8 | 0 | 0 | 2 | 6 | voadora, rápida |
| Floresta | Besouro-Rinoceronte | 400 | 0.5 | 60% | 0 | 4 | 18 | muito blindado |
| Floresta | **Viúva-Mãe** *(w100)* | ×70 | 0.6 | 20% | 20% | 30 | ×60 | solta aranhinhas e prende formigas em teia |
| Deserto | Escorpião | 180 | 0.9 | 30% | 0 | 3 | 12 | atordoa a formiga que o bloqueia |
| Deserto | Larva de Formiga-Leão | 120 | 0.8 | 10% | 0 | 3 | 10 | **escava** (invisível por 2s a cada 4s) |
| Deserto | Escaravelho | 250 | 0.7 | 20% | 40% | 3 | 14 | rola bola de esterco: escudo de 100 HP |
| Deserto | Gafanhoto | 35 | 2.0 | 0 | 0 | 1 | 3 | voador em enxame |
| Deserto | **Escorpião Imperador** *(w150)* | ×80 | 0.6 | 40% | 20% | 35 | ×70 | ferrão que desativa 1 formiga por 4s |
| Pântano | Mosquito | 25 | 2.2 | 0 | 0 | 1 | 2 | voador; suga: anula cura em área |
| Pântano | Sanguessuga | 160 | 0.8 | 0 | 0 | 2 | 10 | regenera 3% do HP/s |
| Pântano | Libélula | 90 | 2.0 | 10% | 10% | 2 | 8 | voadora; desvia de 25% dos projéteis |
| Pântano | Caramujo | 300 | 0.4 | 70%* | 0 | 4 | 16 | *entra na concha quando atingido (a armadura sobe para 90% por 2s) |
| Pântano | **Sapo-Boi Colossal** *(w200)* | ×90 | 0.5 | 30% | 30% | 40 | ×80 | língua engole 1 formiga (devolvida após 6s ou quando sofre 10% de dano) |
| Cidade | Barata | 140 | 1.5 | 20% | 20% | 3 | 10 | revive 1 vez com 50% de HP |
| Cidade | Lava-pés Rival | 110 | 1.2 | 10% | 0 | 3 | 9 | imune a fogo, envenena formigas |
| Cidade | Traça | 70 | 1.7 | 0 | 0 | 2 | 6 | voadora; atraída por Tecelãs (ataca-as) |
| Cidade | Tatu-Bola | 350 | 1.0 | 50% | 50% | 4 | 18 | rola rápido até ser atingido 3 vezes |
| Cidade | **Robô Aspirador** *(w250, chefe final V1)* | ×120 | 0.5 | 50% | 30% | 50 | ×120 | suga projéteis em cone; fases a 66% e 33% de HP |
| Selva* | Formiga-de-Correição Rival | 50 | 1.4 | 10% | 10% | 1 | 3 | enxames enormes |
| Selva* | Tarântula | 500 | 0.7 | 30% | 20% | 5 | 25 | pelos urticantes (−dano em área) |
| Selva* | Morcego | 80 | 2.0 | 0 | 0 | 2 | 7 | voador; ecolocalização revela invisíveis aliados |
| Selva* | **Imperatriz Vermelha** *(w300)* | ×150 | 0.6 | 40% | 40% | 60 | ×150 | rainha rival; usa habilidades de Rainha |

*Conteúdo máximo. Os chefes "×N" usam um multiplicador sobre o HP/recompensa de um inimigo comum da mesma onda.

### 4.6 Rainha (defesa)
- HP base 100 (+Trono, +Rainha equipada, +pesquisa). Regenera 1%/s fora de onda.
- **Habilidade ativa** da Rainha equipada (barra de energia que enche com abates). Habilidades padrão desbloqueadas por progressão:
  - **Chuva de Ácido** (área, dano = 50× o dano médio das formigas) — desbloqueada na onda 10.
  - **Frenesi** (+50% de velocidade de ataque por 10s) — onda 30.
  - **Chamado da Colônia** (invoca 20 operárias temporárias bloqueadoras) — onda 75.

---

## 5. Guerra de Hordas (ataque)

### 5.1 Mapa de Conquista
- Mapa-múndi estilizado por bioma, com **5 formigueiros rivais por bioma** (25 no V1, 30 no conteúdo máximo), desbloqueados conforme a onda máxima atingida (rival k do bioma b abre em `onda ≥ 50·(b−1) + 10·k`).
- Cada rival tem nome cômico (ex.: "Colônia dos Sem-Sapato", "Formigueiro Gourmet", "As Pernas-Longas"), uma rainha rival com retrato procedural, nível de poder e recompensa.

### 5.2 Montagem da Horda
- O jogador escolhe unidades a partir das formigas que já desbloqueou (as mesmas da defesa), com **estatísticas ofensivas** próprias (HP × 1.5, avançam pela lane).
- Capacidade = slots do Quartel (larvas de horda, separadas das larvas da defesa). Treinar custa Comida (`custoBase × 2 × 1.08^(nívelDaFormiga)`).
- Presets salvos (3 slots). Sugestão automática: o botão "Horda Recomendada" analisa os traços do rival.

### 5.3 Batalha
- Lane isométrica horizontal (3 faixas paralelas). Unidades avançam sozinhas; torres rivais (formigas rivais) defendem; o objetivo é zerar o HP do **Salão Real** rival em até 90s.
- O jogador **não controla unidades**. Controles: escolher a faixa de envio de cada grupo antes de começar, liberar reforços em ondas (3 levas) e ativar até 3 **habilidades da Rainha** (Chuva de Ácido, Frenesi, Feromônio de Recuo, que cura e recua as unidades por 2s), que usam energia.
- Resultado: ⭐ a ⭐⭐⭐ (vitória, + menos de 50% de baixas, + menos de 45s). Unidades mortas são perdidas; as sobreviventes voltam.

### 5.4 Recompensas
- **Território**: cada rival conquistado vale +3% de Comida/s idle permanente (+1% extra por estrela). Persiste após o Enxamear.
- **Troféu** (relíquia passiva única por rival, ex.: "Garfo de Prata": +5% de dano físico). Equipar até 3 (+1 slot por pesquisa).
- **Gemas**: primeira vitória 25, 3 estrelas +15.
- **Revanche**: rivais conquistados podem ser re-atacados 1×/dia para farmar Comida.
- **Contra-ataque** (conteúdo máximo): ocasionalmente um rival tenta retomar território; a defesa é uma onda especial no modo Defesa, e perdê-la só suspende o bônus por 1h.

---

## 6. Prestígio — "Enxamear"

- Disponível a partir da **onda 60** (primeira vez). Botão: "Enxamear: fundar nova colônia".
- `Ferômon ganho = floor( (ondaMax / 20)^2.2 × (1 + 0.05 × territórios) × multPesquisa )` menos o Ferômon já obtido com essa mesma ondaMax (padrão de "ganho incremental"; mostrar a prévia).
- **Reseta:** Comida, níveis e posicionamento das formigas, câmaras, onda atual e evoluções.
- **Mantém:** Ferômon, pesquisa, Gemas, rainhas, skins, conquistas, territórios, troféus, biomas descobertos, estatísticas.
- Bônus passivo: cada Ferômon **não gasto** dá +1% de dano e de comida (incentiva a decisão entre gastar e guardar).
- Meta de ritmo: 1º Enxamear em ~2–3h de jogo ativo; depois a cada 1–4h.

## 7. Árvore de Pesquisa (Ferômon)

4 ramos com cerca de 12 nós cada (~48 nós). Os nós têm níveis (1–5 ou 1–∞ para os nós "infinitos" do fim do ramo). Custo: `custoBase × 1.6^(nível)`.

| Ramo | Exemplos de nós |
|---|---|
| **Militar** | +10% de dano por nível · +5% de velocidade de ataque · Teto de Nível +25 (até 200) · Crítico 5%/×2 · Alcance +5% · Fúria do Chefe (+dano vs chefes) |
| **Economia** | +15% de Comida · Operárias +20% · Juros de Migalha (migalhas valem ×2) · Despensa +2h offline · Custo de formigas −3% · Comida inicial após o Enxamear |
| **Colônia** | +2 larvas iniciais · HP da Rainha +15% · Memória da Colônia (começa em X% da onda máxima) · Velocidade x3 · Auto-Evoluir (escolhe o último ramo usado) · Patrulha Noturna |
| **Guerra** | +1 slot de horda · Unidades de horda +10% HP · Energia da Rainha +20% · +1 slot de Troféu · Treino −10% de custo · Revanche extra/dia |

O layout é um grafo (nós com pré-requisitos), renderizado em canvas DOM com pan.

---

## 8. Rainhas colecionáveis

Uma Rainha fica equipada por vez (troca livre fora de onda). Cada uma tem **aura passiva** + **habilidade ativa própria** (substitui a 1ª habilidade padrão) + visual único.

| Rainha | Raridade | Aura | Ativa | Obtenção |
|---|---|---|---|---|
| Formosa | Comum | +10% Comida | Chuva de Ácido | Inicial |
| Ácida | Rara | +15% dano ácido | Tempestade Corrosiva | Chefe w50 |
| de Ferro | Rara | +20% HP de formigas | Muralha de Ferro | Loja (900💎) |
| Tecelã | Rara | +10% lentidão | Grande Teia | Loja (900💎) |
| do Deserto | Épica | Imune ao Calor | Tempestade de Areia | Chefe w150 |
| Correição | Épica | +1 mini por invocação | Marcha Sem Fim | Loja (1.400💎) |
| do Mel | Épica | +25% Comida offline | Banquete | Loja (1.400💎) |
| Abóbora 🎃 | Épica | +dano à noite | Nuvem de Morcegos | Evento Halloween |
| Noel 🎄 | Épica | +Gemas de missões | Saco de Presentes | Evento Natal |
| Lunar 🧧 | Épica | +crítico | Dragão de Papel | Evento Ano Novo Lunar |
| Junina 🌽 | Épica | +Comida por abate | Fogueira | Evento Festa Junina |
| Imperatriz Vermelha | Lendária | +25% de tudo na Guerra | Decreto Imperial | Derrotar a Imperatriz w300* / Loja 2.500💎 |

Sem duplicatas e sem gacha. Rainhas de evento voltam à loja rotativa fora da época, por 2× o preço, depois de 1 ano.

## 9. Gemas, Loja rotativa e Skins

### 9.1 Fontes de Gemas (meta: ~80–120💎/dia para um jogador ativo)
| Fonte | Quantidade |
|---|---|
| Primeiro abate de chefe (a cada 10 ondas, por run, só na 1ª vez por número de onda) | 5 (chefe-marco: 50) |
| Missões diárias (3/dia) | 10–20 cada · bônus de 30 pela completude |
| Conquistas (~70) | 10–100 |
| Rival conquistado / 3 estrelas | 25 / +15 |
| Login diário (sequência de 7 dias) | 5 → 50 |
| Eventos | trilha de recompensa do evento |

### 9.2 Loja rotativa
- Renova à **meia-noite local**. A semente vem de `hash(AAAA-MM-DD)`, então é determinística e testável.
- Slots: **4 skins** + **1 rainha** (não-evento, ainda não possuída) + **1 oferta de conveniência**.
- 1 renovação manual por dia (20💎).
- Preços: skin comum 120💎 · rara 250💎 · épica 450💎 · conjunto 900💎 · rainha 900–2.500💎.
- Conveniências (sem pay-to-win pesado): Salto Temporal 1h (60💎, concede 1h de ganho offline), Re-especializar formiga (50💎), Slot de preset de horda extra (150💎, único).

### 9.3 Skins (cosméticas, procedurais)
- **Skins de formiga**, por tipo: paleta + acessório desenhado em código (capacete, chapéu de pirata, óculos escuros, coroa, cachecol, máscara de ninja, cartola…). São ~6 por formiga no V1, num total de ~50 no conteúdo máximo.
- **Skins de Rainha**: paleta + coroa/manto.
- **Temas de formigueiro**: decoração do tile da Rainha e das câmaras (Castelo, Nave Espacial, Doceria, Pirata).
- **Efeitos de projétil**: ácido arco-íris, bombas de confete.
- Implementação: `SkinDef { id, target, palette, accessory: AccessoryDrawFn, rarity, source }`.

## 10. Eventos sazonais (detectados pela data local)

| Evento | Período | Moeda | Conteúdo |
|---|---|---|---|
| Ano Novo Lunar 🧧 | 7 dias a partir da data (tabela de datas 2026–2035 em `events.ts`) | Envelopes | Rainha Lunar, skins de dragão, inimigos com lanterna |
| Páscoa 🐰 | domingo de Páscoa ±5 dias (algoritmo de Computus) | Ovinhos | Skins de coelho, "ovos" bônus caem nas trilhas |
| Festa Junina 🌽 | 1–30 de junho | Pamonhas | Rainha Junina, chapéus de palha, bandeirinhas no mapa |
| Festival de Verão ☀️ | 15 de julho–15 de agosto | Conchas | Óculos de sol, boias, picolés |
| Halloween 🎃 | 20 de outubro–3 de novembro | Doces | Rainha Abóbora, inimigos fantasmas, mapa noturno |
| Natal 🎄 | 15 de dezembro–6 de janeiro | Biscoitos | Rainha Noel, gorros, neve |

Durante o evento: os inimigos ganham reskin temático e dropam moeda do evento, há uma **trilha de recompensas** (10 marcos) e uma **loja do evento**, e um "chefe do evento" aparece a cada 25 ondas. Para testes e debug, o menu de dev permite forçar um evento (`?event=halloween`).

## 11. Missões diárias, Conquistas e Estatísticas
- **Missões diárias:** 3 sorteadas de um pool de 25 (ex.: "Derrote 500 inimigos", "Evolua uma formiga", "Vença 1 batalha de horda", "Colete 50 migalhas"). 1 rerrolagem grátis por dia. Renovam à meia-noite local.
- **Conquistas:** ~70, em categorias (Combate, Economia, Colônia, Guerra, Coleção, Segredos engraçados, como "Deixe a Rainha com 1 HP e vença").
- **Estatísticas:** abates por inimigo, comida total, tempo jogado, maior onda, enxameações etc.

## 12. Tutorial / FTUE (primeiros 10 minutos)
1. Uma cutscene curta em 3 quadros (estática, procedural) mostra cupins invadindo e a Rainha Formosa acordando.
2. Posicionamento guiado: "Toque no tile brilhante para posicionar uma Soldada" (spotlight + seta, com o resto da UI bloqueado).
3. Primeira onda fácil e garantida; em seguida o tutorial de coleta de migalha.
4. Comprar a Atiradora; tutorial de nível (upgrade).
5. Onda 5 com a Joaninha voadora, que ensina que a Soldada não acerta voadores.
6. Colônia: comprar uma Operária e explicar o idle.
7. Chefe na onda 10, com a habilidade da Rainha liberada e destacada.
8. Os tutoriais contextuais seguintes disparam por gatilho: 1ª evolução (Nv25), Guerra (rival 1), Enxamear (onda 60), Loja (primeiras Gemas).
- O tutorial pode ser pulado; o estado é salvo (`tutorialFlags`).

## 13. UI/UX

### 13.1 Layout responsivo
- **Desktop/landscape:** mapa ao centro; recursos no topo; barra lateral direita com o painel contextual; abas na base.
- **Mobile/portrait:** mapa em cima (60%), painel deslizante (bottom sheet) e tab bar inferior.
- Abas: **Defesa** · **Colônia** · **Formigas** · **Guerra** · **Pesquisa** · **Rainhas** · **Loja** · **Missões** (Conquistas e Estatísticas como sub-abas) · ⚙️ **Configurações**.
- Botões de compra mostram "Comprar ×1 / ×10 / ×Máx".
- Feedback: números de dano flutuantes, kills com "pop" e partículas, contador de Comida animado, chacoalhar de tela leve em chefes (respeita "reduzir movimento").

### 13.2 Configurações
Idioma · volume de música/SFX · qualidade gráfica (partículas) · notação numérica · reduzir movimento · modo daltônico (troca de paletas de dano e de status) · escala da UI (80–140%) · exportar/importar save · resetar save (com confirmação dupla) · créditos.

### 13.3 Acessibilidade
Alvos de toque ≥ 44px, contraste AA na UI, nenhuma informação apenas por cor (status com ícones), pausa sempre disponível, fonte legível.

## 14. Direção de Arte (procedural)
- **Estilo:** cartoon flat com contorno escuro de 2px, sombras elípticas suaves no chão e cores chapadas saturadas. Formigas com olhos grandes e expressivos (dois círculos brancos + pupila), o que dá a personalidade.
- **Formiga procedural:** cabeça (círculo) + tórax (elipse) + abdômen (elipse maior) + 6 pernas (linhas com animação senoidal de caminhada) + antenas (curvas). A cor-base vem do tipo e o acessório vem da função de desenho da skin.
- **Inimigos:** primitivas distintas por silhueta (aranha = corpo redondo + 8 pernas; besouro = carapaça oval com divisória; vespa = listras + asas translúcidas que batem).
- **Pipeline:** no Boot, `TextureFactory` desenha cada entidade em `Phaser.GameObjects.Graphics` e chama `generateTexture()` → frames de spritesheet (4–6 frames de animação). Cache por chave `tipo:skin:frame`.
- **Isometria:** tile diamante 64×32. `screenX = (x − y) × 32`, `screenY = (x + y) × 16`; depth = `screenY` (ordenação por y). Tiles têm variação procedural com ruído (seed por bioma).
- **Paletas por bioma** em `src/data/biomes.ts`. O modo daltônico usa paletas alternativas.
- **Fonte:** stack do sistema com suporte a CJK e cirílico: `"Nunito", "Noto Sans", "Noto Sans SC", "Microsoft YaHei", "PingFang SC", "Segoe UI", system-ui, sans-serif`. Nunito (latim/cirílico) fica embutida via @fontsource; para CJK usa-se a fonte do sistema.

## 15. Áudio (procedural, WebAudio)
- **SFX sintetizados** (`src/audio/sfx.ts`): mordida (ruído curto + filtro), cuspe de ácido (sweep descendente), explosão (ruído + envelope), moeda (dois senos ascendentes), level-up (arpejo), chefe (grave + distorção), UI click.
- **Música generativa** por bioma: sequenciador com escala (Jardim = pentatônica maior alegre; Floresta = dórico; Deserto = frígio; Pântano = lídio com reverb; Cidade = synth-pop; Selva = percussiva), loop de 8 compassos com variações aleatórias e seed. Intensidade sobe em ondas de chefe.
- O áudio só inicia após a primeira interação (política de autoplay). Os volumes ficam salvos.

## 16. Arquitetura técnica

```
ant-battle-fun/
├─ docs/ (GDD, DECISIONS, prompts/)
├─ PROGRESS.md · AGENTS.md · README.md
├─ public/ (ícones PWA gerados por script, manifest)
├─ scripts/ (balance-sim.ts, gen-icons.ts, check-i18n.ts)
├─ src/
│  ├─ core/        # simulação pura e determinística (SEM Phaser/DOM)
│  │  ├─ sim/      # loop de tick fixo (20 TPS), sistemas: spawn, movimento, alvo, combate, status, economia
│  │  ├─ math/     # Decimal helpers, fórmulas, RNG com seed (mulberry32)
│  │  ├─ state/    # GameState tipado, reducers/ações, EventBus
│  │  ├─ offline/  # cálculo de progresso offline
│  │  ├─ prestige/ research/ war/ shop/ events/ missions/ achievements/
│  │  └─ save/     # serialização, versão, migrações, checksum
│  ├─ data/        # dados declarativos + schemas zod (ants, enemies, biomes, waves, research, queens, skins, events, achievements, missions, balance)
│  ├─ render/      # Phaser: cenas (Boot, Defense, Colony, War), iso, TextureFactory, FX, câmera
│  ├─ ui/          # Preact: HUD, painéis, modais, abas; signals ligados ao estado
│  ├─ i18n/        # pt-BR.json (fonte), en-US, es-ES, zh-CN, ru-RU; t(), pluralização (Intl.PluralRules)
│  ├─ audio/       # sfx, música generativa, mixer
│  ├─ platform/    # storage, RewardProvider (no-op), clock, visibility
│  └─ main.ts
└─ tests/ (unit/ e e2e/)
```

**Regras de arquitetura**
- `src/core` não importa Phaser nem DOM, para rodar em Node nos testes, na simulação de balanceamento e no cálculo offline.
- Determinismo: o mesmo seed + as mesmas ações produzem o mesmo resultado (há teste para isso).
- Tick fixo de 50 ms com acumulador; o render interpola. A velocidade x2/x3 = mais ticks por frame.
- Pools de objetos para inimigos, projéteis e partículas. Meta: **60 FPS com 300 inimigos + 150 projéteis** em notebook médio; 30+ FPS em celular médio.
- Estado da UI via `@preact/signals`, derivado do `GameState` (snapshot por frame com throttle de 10 Hz para a UI).
- Dados validados por zod no boot (em dev) e nos testes.
- Save: `localStorage['abf.save.v{N}']` + backup do save anterior; autosave a cada 10s, em `visibilitychange` e em `beforeunload`. O export é base64(JSON comprimido com LZ-string) + checksum.
- O debug/dev menu (`?dev=1`) permite adicionar recursos, pular ondas, forçar eventos e mostrar FPS.

## 17. Metas de balanceamento (validadas pelo script `npm run balance`)
| Marco | Tempo-alvo (jogo ativo, sem pesquisa) |
|---|---|
| Chefe onda 10 | 4–6 min |
| Primeira evolução Nv 25 | 15–25 min |
| Onda 50 (Louva-a-Deus) | 60–90 min |
| Primeiro Enxamear (onda 60+) | 2–3 h |
| Bioma 2 com pesquisa básica | dia 1–2 |
| Robô Aspirador (w250) | 2–4 semanas |
| Rainha da loja (900💎) | ~8–12 dias |

O simulador usa uma IA "jogador guloso" (compra o upgrade com melhor ROI de DPS/custo, coloca formigas em tiles de maior cobertura de trilha) e relata os tempos de cada marco.

## 18. Escopo por marco
- **MVP (v0.1):** Jardim, formigas 1–5, inimigos do Jardim, chefe w10 + Louva-a-Deus, Colônia básica, save/offline, HUD, pt-BR.
- **V1 (v1.0):** 5 biomas, formigas 1–8 com evoluções, inimigos e chefes completos, Guerra de Hordas (25 rivais), Enxamear, Pesquisa, Rainhas, Gemas, Loja, Skins, Missões, Conquistas, áudio, 5 idiomas.
- **Lançamento (v1.1):** tutorial, balanceamento por simulação, polimento, acessibilidade, PWA, deploy.
- **Conteúdo máximo (v1.2):** eventos sazonais completos, Selva + Imperatriz, formigas 9–12, Abismo Infinito, contra-ataques, mais skins e temas.

## 19. Riscos
| Risco | Mitigação |
|---|---|
| Isometria + arte procedural ficar feia | Diretrizes rígidas de paleta e contorno, revisão por screenshot via Playwright a cada fase visual |
| Números explodirem (Infinity/NaN) | Decimal em todas as moedas, testes de fórmulas nas ondas 1, 100, 1000 e 10000 |
| Performance mobile | Pools, texturas pré-geradas, limite de partículas, qualidade gráfica ajustável |
| Fontes CJK pesadas | Fonte do sistema para CJK; teste visual com zh-CN |
| Escopo enorme | Fases sequenciais com gates; o MVP precisa ficar jogável antes de seguir |
