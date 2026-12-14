/**
 * Pure Edith Cowan constrained-turn prompt formatter and strict MOVE/NOTE parser.
 * Zero browser/DOM dependencies so both host adapters and Node tests share one implementation.
 */
import type { AustraliaState, PressureLetter, WorldPressureOption } from '../sim/types.ts';

export interface EdithTurnRequest {
  round: number;
  au: AustraliaState;
  options: WorldPressureOption[];
}

export interface EdithTurnReply {
  letter: PressureLetter;
  dispatch: string;
  source: string;
  raw?: string;
}

const VALID_LETTERS = new Set<PressureLetter>(['A', 'B', 'C', 'D', 'E']);

/** Format a compact constrained 5-plan prompt for Edith Cowan. */
export function formatEdithPrompt(req: EdithTurnRequest): string {
  const { au, round, options } = req;
  return [
    `You are Edith Cowan playing the world's geopolitical pressures against Australia in Round ${round}.`,
    `Australia state: Sovereign=${au.sovereignGw.toFixed(2)}GW, CleanGrid=${au.cleanGridPct}%, USDep=${au.usDependency}%, Consent=${au.consentIntegrity}%, Budget=A$${au.budgetB.toFixed(1)}B, Links(eq=${au.supplyLinks.equipment},fab=${au.supplyLinks.fabs},pkg=${au.supplyLinks.packaging},sub=${au.supplyLinks.subsea}).`,
    `Pick ONE pressure option [A]-[E] that best tests Australia's weakest sovereignty pillar, and write one incisive Teacher's Dispatch sentence.`,
    ...options.map((o) => `[${o.letter}] ${o.title}: ${o.summary}`),
    `Reply strictly as:\nMOVE: <A|B|C|D|E>\nNOTE: <one sentence>`,
  ].join('\n');
}

/**
 * Strictly parse `MOVE: <A-E>` and `NOTE: <dispatch>` from model text.
 * Falls back deterministically to the top-scored pressure option if missing or malformed.
 */
export function parseEdithResponse(
  rawText: string,
  options: WorldPressureOption[],
  source: string,
): EdithTurnReply {
  const sorted = [...options].sort((a, b) => b.score - a.score || a.letter.localeCompare(b.letter));
  const fallback = sorted[0];
  const text = String(rawText || '').trim();

  const moveMatch = text.match(/MOVE\s*:\s*\[?([A-E])\]?/i);
  const letterCandidate = moveMatch ? (moveMatch[1].toUpperCase() as PressureLetter) : null;
  const chosen =
    (letterCandidate && VALID_LETTERS.has(letterCandidate)
      ? options.find((o) => o.letter === letterCandidate)
      : null) || fallback;

  const noteMatch = text.match(/NOTE\s*:\s*(.+)/i);
  const rawNote = noteMatch ? noteMatch[1].trim().replace(/\s+/g, ' ') : '';
  const dispatch = rawNote.length >= 24 && rawNote.length <= 320 ? rawNote : chosen.dispatch;

  return {
    letter: chosen.letter,
    dispatch,
    source,
    raw: text || undefined,
  };
}
