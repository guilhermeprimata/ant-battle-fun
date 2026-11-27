// Uso: tsx scripts/check-i18n.ts [--strict]
// Falha se uma chave usada no codigo nao existir em pt-BR. Com --strict (F14+) tambem falha se faltar em qualquer idioma.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('src');
const strict = process.argv.includes('--strict');
const locales = ['en-US', 'es-ES', 'zh-CN', 'ru-RU'];
const load = (l: string): Record<string, string> => JSON.parse(fs.readFileSync(path.join(root, 'i18n', `${l}.json`), 'utf8'));
const base = load('pt-BR');

function walk(dir: string, out: string[] = []): string[] {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(f.name)) out.push(p);
  }
  return out;
}

const used = new Set<string>();
for (const f of walk(root)) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/\bt\(\s*['"`]([\w.-]+)['"`]/g)) used.add(m[1]!);
}

// chaves dinamicas por convencao: ant.<id>.name, enemy.<id>.name, biome.<id> sao checadas por dados
const missing = [...used].filter((k) => !(k in base));
let fail = false;
if (missing.length) {
  console.error('Chaves usadas e ausentes em pt-BR:', missing);
  fail = true;
}
for (const l of locales) {
  const d = load(l);
  const lack = Object.keys(base).filter((k) => !(k in d));
  if (lack.length) {
    const msg = `${l}: faltam ${lack.length} chaves`;
    if (strict) {
      console.error(msg);
      fail = true;
    } else console.warn(`[aviso] ${msg}`);
  }
}
console.log(`i18n: ${used.size} chaves usadas, ${Object.keys(base).length} em pt-BR.`);
process.exit(fail ? 1 : 0);
