// Uso: node scripts/progress.mjs F01 DONE "resumo do log"
// Estado em docs/progress.json; PROGRESS.md e regenerado (UTF-8).
import fs from 'node:fs';

const PHASES = [
  ['F00', 'Setup do projeto', '—'],
  ['F01', 'Núcleo de simulação determinística', 'F00'],
  ['F02', 'Dados, schemas e i18n base', 'F01'],
  ['F03', 'Renderização isométrica e arte procedural', 'F02'],
  ['F04', 'Combate de defesa (MVP)', 'F03'],
  ['F05', 'Economia e camada idle', 'F04'],
  ['F06', 'UI/HUD (Preact)', 'F05'],
  ['F07', 'Save/Load e offline → **v0.1-mvp**', 'F06'],
  ['F08', 'Conteúdo V1 de defesa', 'F07'],
  ['F09', 'Enxamear e Árvore de Pesquisa', 'F08'],
  ['F10', 'Guerra de Hordas', 'F09'],
  ['F11', 'Rainhas, Gemas, Loja e Skins', 'F10'],
  ['F12', 'Missões, Conquistas e Estatísticas', 'F11'],
  ['F13', 'Áudio procedural', 'F12'],
  ['F14', 'i18n completo (5 idiomas) → **v1.0**', 'F13'],
  ['F15', 'Eventos sazonais', 'F14'],
  ['F16', 'Conteúdo máximo', 'F15'],
  ['F17', 'Tutorial / FTUE', 'F16'],
  ['F18', 'Balanceamento por simulação', 'F17'],
  ['F19', 'Polimento, acessibilidade e performance', 'F18'],
  ['F20', 'PWA, build e deploy → **v1.1**', 'F19'],
  ['F21', 'QA final e relatório → **v1.2**', 'F20'],
];
const file = 'docs/progress.json';
const st = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { phases: {}, log: [] };
const [id, status, ...rest] = process.argv.slice(2);
const now = new Date();
const ts = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
if (id) {
  const p = (st.phases[id] ??= { status: 'TODO', start: '', end: '' });
  p.status = status;
  if (!p.start && status !== 'TODO') p.start = ts;
  if (status === 'DONE') p.end = ts;
  if (rest.length) st.log.push(`### ${id} - ${ts} - ${status}\n${rest.join(' ').replace(/\\n/g, '\n')}`);
}
fs.writeFileSync(file, JSON.stringify(st, null, 2));
const rows = PHASES.map(([i, n, d]) => {
  const p = st.phases[i] ?? { status: 'TODO', start: '', end: '' };
  return `| ${i} | ${n} | ${d} | ${p.status} | ${p.start} | ${p.end} |`;
});
const md = `# 📈 PROGRESS — Ant Battle & Fun

Status: \`TODO\` · \`IN_PROGRESS\` · \`DONE\` · \`BLOCKED\` · \`BLOCKED-USER\`
(Atualize com: \`node scripts/progress.mjs FXX STATUS "log"\` — regenera este arquivo.)

| Fase | Nome | Depende de | Status | Início | Fim |
|---|---|---|---|---|---|
${rows.join('\n')}

## Log

${st.log.join('\n\n')}
`;
fs.writeFileSync('PROGRESS.md', md, 'utf8');
