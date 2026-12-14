/**
 * Drake's World: who says what (look-and-feel plan, phase 3, 26 November). Every spoken line is a file of its own,
 * named by a hash of who says it and the words, so a line re-recorded by a person later replaces the synthetic one
 * by name, and a line whose words change is simply made again.
 *
 * Two kinds of line: the story lines the missions and the admiral already say in the speech bubble, and the short
 * answers a crew gives when you select it or give it an order. The words of the answers live here.
 */

/** Ship classes as the answers group them. */
export type AckClass = 'worker' | 'small' | 'large' | 'troop' | 'hero';
export type AckKind = 'select' | 'move' | 'attack';

/** The crews' answers. A few of each so they do not repeat at once. */
export const ACKS: Record<AckClass, Record<AckKind, string[]>> = {
  worker: {
    select: ['Aye, Captain?', 'Ready to work.', 'What needs doing?'],
    move: ['Aye aye.', 'Right away.', 'Pulling for it.'],
    attack: ['We are no fighters, Captain!', 'If we must.'],
  },
  small: {
    select: ['Standing by.', 'Your orders, Captain?', 'Ready to sail.'],
    move: ['Making sail.', 'Aye, Captain.', 'Bearing away.'],
    attack: ['Run out the guns!', 'Engaging!', 'Have at them!'],
  },
  large: {
    select: ['Guns are loaded.', 'At your command.', 'All hands ready.'],
    move: ['All sails set.', 'Heading out.', 'As you say, Captain.'],
    attack: ['Give them a broadside!', 'Fire as she bears!', 'Open the gun ports!'],
  },
  troop: {
    select: ['Sir?', 'Ready, sir.', 'Awaiting orders.'],
    move: ['Forward!', 'Marching.', 'On our way.'],
    attack: ['At them, lads!', 'Pikes forward!', 'Charge!'],
  },
  hero: {
    select: ['Drake here.', 'What would you have of me?', 'The Hind is ready.'],
    move: ['We sail.', 'Set a course.', 'Onward.'],
    attack: ['Close and engage!', 'Singe his beard!', 'For the Queen!'],
  },
};

/** Who answers for each class: the name the voice script gives a voice to. */
export const ACK_SPEAKER: Record<AckClass, string> = { worker: 'Bosun', small: 'Gunner', large: 'Gunner', troop: 'Sergeant', hero: 'Drake' };

/** A line's id: FNV-1a over the speaker and the words, as 8 hex digits. */
export function lineId(who: string, text: string): string {
  let h = 0x811c9dc5;
  const s = who + '|' + text;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** The ids of one class's answers of one kind, for picking one at random. */
export function ackIds(cls: AckClass, kind: AckKind): string[] {
  return ACKS[cls][kind].map((t) => lineId(ACK_SPEAKER[cls], t));
}
