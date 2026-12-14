/**
 * Bespoke 14px SVG vector glyphs for Masaq's Reach — Sovereign Australia (zero system emojis).
 */

export type IconName =
  | 'bolt'
  | 'sun'
  | 'shield'
  | 'cloud'
  | 'factory'
  | 'coin'
  | 'mineral'
  | 'book'
  | 'pillar'
  | 'scale'
  | 'info'
  | 'check'
  | 'arrow'
  | 'deck';

const PATHS: Record<IconName, string> = {
  bolt: '<path d="M9 1.5L3.5 8.5H8L7 14.5L12.5 7.5H8L9 1.5Z" fill="currentColor"/>',
  sun: '<circle cx="8" cy="8" r="3.2" fill="currentColor"/><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="8" y1="1.5" x2="8" y2="3.2"/><line x1="8" y1="12.8" x2="8" y2="14.5"/><line x1="1.5" y1="8" x2="3.2" y2="8"/><line x1="12.8" y1="8" x2="14.5" y2="8"/><line x1="3.4" y1="3.4" x2="4.6" y2="4.6"/><line x1="11.4" y1="11.4" x2="12.6" y2="12.6"/><line x1="12.6" y1="3.4" x2="11.4" y2="4.6"/><line x1="4.6" y1="11.4" x2="3.4" y2="12.6"/></g>',
  shield: '<path d="M8 1.5L13.5 3.8V7.8C13.5 11.2 11.1 13.8 8 14.8C4.9 13.8 2.5 11.2 2.5 7.8V3.8L8 1.5Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M5.6 8.1L7.3 9.8L10.6 6.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  cloud: '<path d="M4.5 12.5H11.8C13.3 12.5 14.5 11.3 14.5 9.8C14.5 8.4 13.4 7.3 12 7.2C11.6 4.9 9.7 3.2 7.3 3.2C4.7 3.2 2.6 5.2 2.5 7.8C1.6 8.3 1.2 9.2 1.2 10.2C1.2 11.5 2.4 12.5 4.5 12.5Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  factory: '<path d="M2 13.5V7.5L6 9.5V7.5L10 9.5V3.5H13.5V13.5H2Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  coin: '<circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 4.8V11.2M6.2 6.5C6.2 5.7 7 5.3 8 5.3C9 5.3 9.7 5.8 9.7 6.5C9.7 7.3 9 7.6 8 7.9C7 8.2 6.2 8.6 6.2 9.4C6.2 10.2 7 10.7 8 10.7C9 10.7 9.8 10.2 9.8 9.4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
  mineral: '<polygon points="8,1.8 13.5,5.5 11.8,13.5 4.2,13.5 2.5,5.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><line x1="2.5" y1="5.5" x2="13.5" y2="5.5" stroke="currentColor" stroke-width="1.1"/>',
  book: '<path d="M2.5 3.5H6.8C7.5 3.5 8 4 8 4.7V13C8 12.4 7.5 12 6.8 12H2.5V3.5ZM13.5 3.5H9.2C8.5 3.5 8 4 8 4.7V13C8 12.4 8.5 12 9.2 12H13.5V3.5Z" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>',
  pillar: '<path d="M2.5 5L8 2L13.5 5H2.5ZM4 6.5V12M8 6.5V12M12 6.5V12M2 13.5H14" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>',
  scale: '<path d="M8 2.5V13.5M4.5 13.5H11.5M3 5.5H13M3 5.5L1.8 9.2H4.2L3 5.5ZM13 5.5L11.8 9.2H14.2L13 5.5Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>',
  info: '<circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.4"/><line x1="8" y1="7" x2="8" y2="11.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="4.7" r="0.9" fill="currentColor"/>',
  check: '<path d="M3 8.5L6.4 11.8L13 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  arrow: '<path d="M3 8H12.5M9 4.5L12.8 8L9 11.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  deck: '<path d="M2.5 4H13.5M2.5 8H13.5M2.5 12H13.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
};

export function icon(name: IconName, size = 13, cls = ''): string {
  return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true">${PATHS[name]}</svg>`;
}
