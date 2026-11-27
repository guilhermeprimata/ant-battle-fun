export interface HiscoreEntry {
  name: string;
  wave: number;
  kills: number;
  territories: number;
  date: string;
  player?: boolean;
}

const KEY = 'abf.hiscores.v1';

const DEFAULT_BOARD: HiscoreEntry[] = [
  { name: 'IMPERATRIZ VERMELHA', wave: 120, kills: 4200, territories: 18, date: '1984-07-04' },
  { name: 'BARÃO DO PIQUENIQUE', wave: 60, kills: 1650, territories: 10, date: '1983-11-12' },
  { name: 'CUPIM REI', wave: 25, kills: 520, territories: 4, date: '1982-05-19' },
  { name: 'LIGA DA MIGALHA', wave: 10, kills: 140, territories: 1, date: '1981-09-02' },
];

export function loadHiscores(): HiscoreEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [...DEFAULT_BOARD];
    const parsed = JSON.parse(raw) as HiscoreEntry[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...DEFAULT_BOARD];
  } catch {
    return [...DEFAULT_BOARD];
  }
}

export function recordHiscore(wave: number, kills: number, territories: number, name = 'RAINHA FORMOSA'): HiscoreEntry[] {
  const list = loadHiscores().filter((e) => !e.player || e.wave !== wave || e.kills !== kills);
  if (wave >= 2 || kills >= 5) {
    list.push({
      name,
      wave,
      kills,
      territories,
      date: new Date().toISOString().slice(0, 10),
      player: true,
    });
  }
  const sorted = list
    .sort((a, b) => b.wave - a.wave || b.kills - a.kills)
    .slice(0, 8);
  try {
    localStorage.setItem(KEY, JSON.stringify(sorted));
  } catch {
    // ignore quota errors
  }
  return sorted;
}
