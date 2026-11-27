import { deserializeState, serializeState } from '../core/save/save';
import type { GameState } from '../core/types';

export const SAVE_KEY = 'abf.save.v1';
export const BACKUP_KEY = 'abf.save.bak';

export function saveToStorage(state: GameState, nowMs = Date.now()): void {
  try {
    const prev = localStorage.getItem(SAVE_KEY);
    if (prev) {
      try {
        deserializeState(prev);
        localStorage.setItem(BACKUP_KEY, prev);
      } catch {
        // nao sobrescreve backup valido com save corrompido
      }
    }
    localStorage.setItem(SAVE_KEY, serializeState(state, nowMs));
  } catch {
    // ignore quota errors
  }
}

export function loadFromStorage(): { state: GameState; lastSavedAt: number } | null {
  for (const key of [SAVE_KEY, BACKUP_KEY]) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      return deserializeState(raw);
    } catch {
      // tenta o backup
    }
  }
  return null;
}

export function clearStorage(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(BACKUP_KEY);
  } catch {
    // ignore
  }
}
