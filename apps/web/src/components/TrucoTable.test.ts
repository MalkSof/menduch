import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { trucoEngine, truco } from '@menduch/engines';
import { i18n } from '../i18n';
import type { MatchSnapshot, SeatDTO } from '../lib/types';
import TrucoCard from './TrucoCard.vue';
import TrucoTable from './TrucoTable.vue';

const seats: SeatDTO[] = [
  {
    index: 0,
    user: { id: 'u1', name: 'Ana' },
    agent: null,
    mode: 'human',
    personality: 'clasico',
    playbook: null,
  },
  {
    index: 1,
    user: { id: 'u1', name: 'Ana' },
    agent: null,
    mode: 'fallback_bot',
    personality: 'picante',
    playbook: null,
  },
];

function snapshot(seat: number | null): MatchSnapshot<truco.TrucoView> {
  const state = truco.withHands(trucoEngine.setup(trucoEngine.defaultConfig(2), 2, 'web-test'), [
    ['1-espada', '7-oro', '4-copa'],
    ['3-basto', '2-copa', '5-oro'],
  ]);
  return {
    matchId: 'm',
    roomId: 'r',
    gameId: 'truco',
    status: 'playing',
    seq: 0,
    seat,
    view: trucoEngine.view(state, seat),
    awaiting: trucoEngine.currentSeats(state),
    legalMoves:
      seat === null
        ? []
        : trucoEngine.legalMoves(state, seat).map((m) => trucoEngine.encodeMove(m)),
    segment: 1,
    outcome: null,
    lastMove: { seat: 1, move: 'call:truco' },
  };
}

const mountTable = (seat: number | null, canAct: boolean) =>
  mount(TrucoTable, {
    props: { snapshot: snapshot(seat), seats, canAct },
    global: { plugins: [i18n] },
  });

describe('TrucoCard', () => {
  it('renders rank and suit, and hides face-down cards', () => {
    const up = mount(TrucoCard, { props: { card: '7-oro' }, global: { plugins: [i18n] } });
    expect(up.attributes('aria-label')).toBe('7 de oro');
    expect(up.text()).toContain('7');
    const down = mount(TrucoCard, {
      props: { card: null, faceDown: true },
      global: { plugins: [i18n] },
    });
    expect(down.attributes('aria-label')).toBe('carta boca abajo');
    expect(down.text()).not.toContain('7');
  });
});

describe('TrucoTable', () => {
  it('shows my cards and my legal calls when I can act', async () => {
    const w = mountTable(0, true);
    const labels = w.findAll('button').map((b) => b.attributes('aria-label') ?? b.text());
    expect(labels).toEqual(expect.arrayContaining(['1 de espada', '7 de oro', '4 de copa']));
    expect(w.text()).toContain('¡Truco!');
    expect(w.text()).toContain('Irse al mazo');
    const playable = w.findAll('button[aria-label="1 de espada"]:not([disabled])');
    expect(playable).toHaveLength(1);
    await playable[0]!.trigger('click');
    expect(w.emitted('move')?.[0]).toEqual(['play_card:1-espada']);
  });

  it('hides actions when my agent has control', () => {
    const w = mountTable(0, false);
    expect(w.text()).not.toContain('Irse al mazo');
    expect(w.findAll('button[aria-label="1 de espada"]:not([disabled])')).toHaveLength(0);
  });

  it('spectators never see cards in hand', () => {
    const html = mountTable(null, false).html();
    for (const card of ['1 de espada', '7 de oro', '3 de basto', '2 de copa']) {
      expect(html).not.toContain(card);
    }
  });

  it('shows what the last player said as a speech bubble', () => {
    expect(mountTable(0, true).find('.bubble').text()).toBe('¡Truco!');
  });
});

describe('la revelación y la voz de la mesa', () => {
  it('speech bubbles show what the seat said', () => {
    const snap = snapshot(0);
    snap.lastMove = { seat: 1, move: 'call:truco', line: '¡Truco, y no llores después!' };
    const w = mount(TrucoTable, {
      props: { snapshot: snap, seats, canAct: true },
      global: { plugins: [i18n] },
    });
    expect(w.find('.bubble').text()).toBe('¡Truco, y no llores después!');
  });

  it('after a hand, shows every hand and who bluffed', async () => {
    const { default: RevealPanel } = await import('./RevealPanel.vue');
    const w = mount(RevealPanel, {
      props: {
        hand: {
          number: 1,
          mano: 0,
          dealer: 1,
          points: [3, 0],
          scored: [{ kind: 'truco', team: 0, points: 1 }],
          trickWinners: [],
          foldedBy: null,
          shown: {},
          revealed: [
            ['4-copa', '5-oro', '6-basto'],
            ['1-espada', '7-oro', '12-copa'],
          ],
          highlights: [
            { seat: 0, kind: 'bluff_won', move: 'call:truco' },
            { seat: 1, kind: 'scared', card: '1-espada', move: 'answer:no_quiero' },
          ],
        },
        seatName: (i: number) => ['Ana', 'Bot'][i] ?? '?',
        teamLabel: (team: number) => (team === 0 ? 'Nosotros' : 'Ellos'),
      },
      global: { plugins: [i18n] },
    });
    const text = w.text();
    expect(text).toContain('La revelación');
    expect(text).toContain('Ana');
    expect(text).toContain('¡farol!');
    expect(text).toContain('no quiso teniendo el 1 de espada');
    expect(w.findAll('button[aria-label]')).toHaveLength(6);
  });
});
