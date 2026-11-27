// Uso: node scripts/progress.mjs F01 DONE "resumo do log"
import fs from 'node:fs';
const [id, status, ...rest] = process.argv.slice(2);
const log = rest.join(' ');
let md = fs.readFileSync('PROGRESS.md', 'utf8');
const now = new Date();
const ts = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
const re = new RegExp(`^(\\| ${id} \\|.*?\\| )(TODO|IN_PROGRESS|DONE|BLOCKED|BLOCKED-USER)( \\| )(.*?)( \\| )(.*?)( \\|)$`, 'm');
md = md.replace(re, (_m, a, _s, b, start, c, _end, d) => `${a}${status}${b}${start || ts}${c}${status === 'DONE' ? ts : ''}${d}`);
if (log) md += `\n### ${id} - ${ts} - ${status}\n${log}\n`;
fs.writeFileSync('PROGRESS.md', md);
