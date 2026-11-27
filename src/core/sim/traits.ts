import { EVOLUTIONS, type EvoChoice, type EvoMod } from '../../data/evolutions';
import type { AntDef, AntInst } from '../types';

/** Retorna os modificadores de evolucao ativos para uma formiga (Nv25 e Nv50). */
export function resolveEvo(ant: AntInst): EvoMod {
  const table = EVOLUTIONS[ant.def];
  if (!table || !ant.branch1) return {};
  if (ant.branch2) {
    const key = `${ant.branch1}${ant.branch2}` as EvoChoice;
    return table[key] ?? table[ant.branch1] ?? {};
  }
  return table[ant.branch1] ?? {};
}

export function effectiveBlockCount(ant: AntInst, def: AntDef): number {
  const evo = resolveEvo(ant);
  return (def.blockCount ?? 0) + (evo.blockAdd ?? 0);
}

/** Verifica se o tile e uma poca deterministica no bioma Pantano. */
export function isSwampPuddle(biomeId: string | undefined, x: number, y: number): boolean {
  if (biomeId !== 'swamp') return false;
  const rx = Math.round(x);
  const ry = Math.round(y);
  return ((rx * 7 + ry * 13) % 19 === 3) && rx > 1 && rx < 14 && ry > 1 && ry < 14;
}
