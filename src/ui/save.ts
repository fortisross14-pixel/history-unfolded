/**
 * Save slots in the browser (IndexedDB, see store.ts). Each game (identified by its seed and start) keeps a ring of three
 * autosaves, one manual save and the saves the player named; an index lists the games. A save,
 * its index entry and the saves it replaces are written as one transaction, so a failed or
 * interrupted write leaves the previous save exactly as it was. Loading tries
 * the newest save of a game and falls back to older ones if it is damaged.
 */
import { deserialize, serialize, SaveError } from '../engine/game.ts';
import type { GameState } from '../engine/types.ts';
import { store } from './store.ts';

const INDEX = 'hu-saves-index-v2';
const LEGACY = 'history-unfolded-forge-save-v1';
const RING = 3;
/** games kept with autosaves only: beyond these the oldest goes. A game the player saved by hand
 *  or under a name is theirs to delete, never cleared automatically. */
const MAX_AUTO_GAMES = 4;
/** named saves a game can hold; at the limit the player is asked to delete one, none is dropped */
export const MAX_NAMED = 12;

export interface SaveEntry {
  key: string;
  turn: number;
  savedAt: number;
  manual: boolean;
  /** a save the player named */
  name?: string;
}
export interface GameEntry {
  id: string;
  civ: string;
  mapType: string;
  turn: number;
  savedAt: number;
  saves: SaveEntry[];
}

/** One game's id: its map, and (for newer games) its own tag, so a rematch is a game of its own. */
const gameId = (s: GameState) =>
  `${s.settings.map.seed}-${s.settings.map.type}-${s.settings.map.size}${s.uid ? `-${s.uid}` : ''}`;

function readIndex(): GameEntry[] {
  try {
    const raw = store.get(INDEX);
    return raw ? (JSON.parse(raw) as GameEntry[]) : [];
  } catch {
    return [];
  }
}

function writeIndex(games: GameEntry[]) {
  store.set(INDEX, JSON.stringify(games));
}

/** How a save ended once the disk has answered. */
export type SaveOutcome = { ok: true } | { ok: false; reason: string };
export type SaveResult =
  | {
      ok: true;
      /** settles once the save is truly on the disk (or says why it is not) */
      done: Promise<SaveOutcome>;
    }
  | { ok: false; reason: string; done?: undefined };

export function saveGame(s: GameState, manual = false, name?: string): SaveResult {
  try {
    const id = gameId(s);
    const label = name?.trim().slice(0, 40);
    const had = readIndex().find(x => x.id === id);
    if (
      label &&
      had &&
      !had.saves.some(x => x.name === label) &&
      had.saves.filter(x => x.name).length >= MAX_NAMED
    )
      return {
        ok: false,
        reason: `this game already has ${MAX_NAMED} named saves; delete one or reuse a name`,
      };
    const payload = serialize(s);
    // the save, its index entry and the saves it replaces go to the disk as one write
    const committed = store.atomic(() => {
      const games = readIndex();
      let g = games.find(x => x.id === id);
      if (!g) {
        g = {
          id,
          civ: s.civs.find(c => c.isPlayer)!.name,
          mapType: s.map.type,
          turn: s.turn,
          savedAt: 0,
          saves: [],
        };
        games.push(g);
      }
      const key = label
        ? `hu-save-${id}-named-${Date.now()}`
        : manual
          ? `hu-save-${id}-manual`
          : `hu-save-${id}-auto-${s.turn % RING}`;
      store.set(key, payload);
      // a name used again replaces that save
      for (const old of g.saves.filter(x => label && x.name === label && x.key !== key))
        store.remove(old.key);
      g.saves = [
        ...g.saves.filter(x => x.key !== key && !(label && x.name === label)),
        { key, turn: s.turn, savedAt: Date.now(), manual: manual || !!label, name: label },
      ];
      for (const k of store.keys())
        if (k.startsWith(`hu-save-${id}-named-`) && !g.saves.some(x => x.key === k))
          store.remove(k);
      g.turn = s.turn;
      g.savedAt = Date.now();
      g.civ = s.civs.find(c => c.isPlayer)!.name;
      // games never saved by hand: only the newest few are kept
      games.sort((a, b) => b.savedAt - a.savedAt);
      const auto = games.filter(x => x.id !== id && !x.saves.some(e => e.manual));
      for (const old of auto.slice(MAX_AUTO_GAMES - 1)) {
        for (const e of old.saves) store.remove(e.key);
        games.splice(games.indexOf(old), 1);
      }
      writeIndex(games);
    });
    const done: Promise<SaveOutcome> = committed.then(why =>
      why ? { ok: false, reason: why } : { ok: true },
    );
    // a single write the browser refused earlier (settings, a delete)
    const refused = store.takeFailure();
    return refused ? { ok: false, reason: refused } : { ok: true, done };
  } catch (e) {
    const full = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22);
    return { ok: false, reason: full ? 'browser storage is full' : 'browser storage is blocked' };
  }
}

/** Delete one save of a game (the player's choice; the game itself stays). */
export function deleteSave(s: GameState, key: string) {
  void store.atomic(() => {
    const games = readIndex();
    const g = games.find(x => x.id === gameId(s));
    if (!g) return;
    g.saves = g.saves.filter(x => x.key !== key);
    store.remove(key);
    writeIndex(games);
  });
}

export interface LoadResult {
  state: GameState | null;
  warning?: string;
}

/** Load a game's newest save, falling back to older ones if it is damaged. */
export function loadGame(id?: string): LoadResult {
  migrateLegacy();
  const games = readIndex().sort((a, b) => b.savedAt - a.savedAt);
  const g = id ? games.find(x => x.id === id) : games[0];
  if (!g) return { state: null };
  let warning: string | undefined;
  for (const e of [...g.saves].sort((a, b) => b.savedAt - a.savedAt)) {
    try {
      const raw = store.get(e.key);
      if (!raw) continue;
      const state = deserialize(raw);
      return { state, warning };
    } catch (err) {
      warning = `The save from turn ${e.turn} could not be loaded (${err instanceof SaveError ? err.message : 'damaged'}); using an older one.`;
    }
  }
  return { state: null, warning: warning ?? 'No loadable save was found.' };
}

/** Load one particular save. */
export function loadSave(key: string): LoadResult {
  try {
    const raw = store.get(key);
    if (!raw) return { state: null, warning: 'That save is gone.' };
    return { state: deserialize(raw) };
  } catch (err) {
    return {
      state: null,
      warning: `That save could not be loaded (${err instanceof SaveError ? err.message : 'damaged'}).`,
    };
  }
}

/** A game as a file the player can keep, move to another browser and import. */
export function exportSave(s: GameState): { filename: string; text: string } {
  const civ = s.civs.find(c => c.isPlayer)?.name ?? 'game';
  const safe = civ.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase();
  return { filename: `history-unfolded-${safe}-turn-${s.turn}.json`, text: serialize(s) };
}

/** Read a save file; throws a readable error when it is not a save or too new or old. */
export function importSave(text: string): GameState {
  try {
    return deserialize(text);
  } catch (err) {
    if (err instanceof SaveError) throw err;
    throw new SaveError('This file is not a History Unfolded save.');
  }
}

/** The saves of this game, newest first. */
export const savesOf = (s: GameState): SaveEntry[] =>
  [...(readIndex().find(g => g.id === gameId(s))?.saves ?? [])].sort(
    (a, b) => b.savedAt - a.savedAt,
  );

export function listGames(): GameEntry[] {
  migrateLegacy();
  return readIndex().sort((a, b) => b.savedAt - a.savedAt);
}

export function hasSave(): boolean {
  return listGames().length > 0;
}

export function deleteGame(id: string) {
  const games = readIndex();
  const g = games.find(x => x.id === id);
  if (!g) return;
  void store.atomic(() => {
    for (const e of g.saves) store.remove(e.key);
    writeIndex(games.filter(x => x !== g));
  });
}

/** One-time move of the single save slot used before slots existed. */
function migrateLegacy() {
  try {
    const raw = store.get(LEGACY);
    if (!raw) return;
    store.remove(LEGACY);
    const s = deserialize(raw);
    saveGame(s);
  } catch {
    /* an old save from an earlier build: nothing to keep */
  }
}
