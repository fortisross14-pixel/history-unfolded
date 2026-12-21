/**
 * Game speed: how long a campaign runs and how fast it moves through the ages. A speed is more
 * than a turn limit: the costs that gate progress (research, culture, building, wonders, growth)
 * all scale together, so the five ages and the late victories fit inside the game's length.
 * Movement, upkeep and battles do not scale: armies cross the same map in the same turns.
 * Saves from before speeds existed play as Epic, the pace they were made at.
 */
import type { GameState } from './types.ts';

export type Speed = 'quick' | 'standard' | 'epic';

export interface SpeedInfo {
  id: Speed;
  name: string;
  /** the turn the game ends on, by score */
  turns: number;
  /** what progress costs, against Epic */
  pace: number;
  /** turns a dominance goal must be held */
  hold: number;
  note: string;
}

export const SPEEDS: Record<Speed, SpeedInfo> = {
  quick: {
    id: 'quick',
    name: 'Quick',
    turns: 150,
    pace: 0.22,
    hold: 6,
    note: 'About 150 turns. All five ages in short sittings.',
  },
  standard: {
    id: 'standard',
    name: 'Standard',
    turns: 250,
    pace: 0.52,
    hold: 8,
    note: 'About 250 turns. Room for rivalries to grow.',
  },
  epic: {
    id: 'epic',
    name: 'Epic',
    turns: 400,
    pace: 1,
    hold: 10,
    note: 'About 400 turns. The long game.',
  },
};
export const SPEED_ORDER: Speed[] = ['quick', 'standard', 'epic'];

export const speedOf = (s: GameState): SpeedInfo =>
  SPEEDS[s.settings.speed ?? 'epic'] ?? SPEEDS.epic;
export const pace = (s: GameState): number => speedOf(s).pace;
/** A progress cost at this game's speed (never below 1). */
export const paced = (s: GameState, n: number): number =>
  n <= 0 ? n : Math.max(1, Math.round(n * pace(s)));
