export const GAMES = [
    {
        id: 'drake', title: 'Drake’s World', note: 'the Sea Dogs campaign · a strategy game', kind: 'frame', trust: 'house', ages: 'older players',
        blurb: 'A real-time strategy game at sea: the Sea Dogs campaign, twelve missions from Plymouth to Gravelines. Mouse, touch or a gamepad.',
        href: '/play/drake', folder: 'drake', reader: () => import('./drake/plays.js'),
    },
    {
        id: 'masaq-risk', title: 'Sovereign Australia', note: 'sovereign strategy · Australia vs Edith Cowan', kind: 'frame', trust: 'house', ages: 'older players',
        blurb: 'Play as Australia across 70 charted nations against Edith Cowan: renegotiate treaties, trade critical minerals for silicon links, build clean-backed sovereign data centres, and train capable Australian models.',
        href: '/play/masaq-risk', folder: 'masaq-risk', reader: () => import('./masaq-risk/plays.js'),
    },
    {
        id: 'rock-giant', title: 'Rock Giant', note: 'a monster game in two stages · the town and the Colossus, the castle and the dragon', kind: 'cartridge', trust: 'house', ages: 'eight and up',
        blurb: 'A monster game in two stages: stomp through a Tudor town as a giant made of rock and beat the Clockwork Colossus, then smash the castle on the hill and pull the fire-breathing dragon out of the sky.',
        href: '/play/rock-giant', folder: 'rockgiant', load: () => import('./rockgiant/cartridge.js'),
    },
    {
        id: 'kraken', title: 'Inky the Kraken', note: 'a tapping game for little ones · throw the sailors, ink the crab', kind: 'cartridge', trust: 'house', ages: 'four and up, no reading',
        blurb: 'A tapping game for little ones, and it talks, so no reading needed: throw the sailors off the ships, squirt ink at the giant crab, win the crown.',
        href: '/play/kraken', folder: 'kraken', load: () => import('./kraken/cartridge.js'),
    },
    {
        id: 'harbour', title: 'The Harbour', note: 'two brothers at once · the giant on the docks, Inky in the sea', kind: 'cartridge', trust: 'house', ages: 'two players, eight and five (or one alone)',
        blurb: 'The brothers’ level: one plays the Rock Giant on the docks with the keys or buttons, the other taps the sea as Inky. Sink the ships, swat the cannonballs, beat the Admiral’s flagship together.',
        href: '/play/harbour', folder: 'harbour', load: () => import('./harbour/cartridge.js'),
    },
];
export const gameById = (id) => GAMES.find((g) => g.id === id);
