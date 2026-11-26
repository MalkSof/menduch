import type { EnvidoCall, FlorCall, Team, TrucoConfig } from './types.js';

export function teamOf(seat: number): Team {
  return (seat % 2) as Team;
}

export function otherTeam(team: Team): Team {
  return team === 0 ? 1 : 0;
}

/** Points a won falta envido (or contraflor al resto) is worth. */
export function faltaValue(
  config: TrucoConfig,
  score: readonly [number, number],
  winner: Team,
): number {
  const target = config.targetScore;
  const half = target / 2;
  const leader = Math.max(score[0], score[1]);
  if (config.faltaEnvido === 'malas_wins_game' && score[0] < half && score[1] < half) {
    return target - score[winner];
  }
  return target - leader;
}

/** Valid next calls for an envido chain. */
export function nextEnvidoCalls(chain: readonly EnvidoCall[]): EnvidoCall[] {
  if (chain.includes('falta_envido')) return [];
  const out: EnvidoCall[] = [];
  const onlyEnvidos = chain.every((c) => c === 'envido');
  const envidoCount = chain.filter((c) => c === 'envido').length;
  if (onlyEnvidos && envidoCount < 2) out.push('envido');
  if (!chain.includes('real_envido')) out.push('real_envido');
  out.push('falta_envido');
  return out;
}

function envidoCallValue(call: Exclude<EnvidoCall, 'falta_envido'>): number {
  return call === 'envido' ? 2 : 3;
}

/**
 * Points for an accepted envido chain. A falta envido replaces everything
 * before it, so `falta` is the falta value for the winner.
 */
export function envidoQueridoPoints(chain: readonly EnvidoCall[], falta: number): number {
  if (chain.includes('falta_envido')) return falta;
  return chain.reduce(
    (sum, c) => sum + envidoCallValue(c as Exclude<EnvidoCall, 'falta_envido'>),
    0,
  );
}

/**
 * Points for a rejected envido chain: the value of everything that was
 * already accepted (all calls but the last), or 1 if the first call is rejected.
 */
export function envidoNoQueridoPoints(chain: readonly EnvidoCall[]): number {
  if (chain.length <= 1) return 1;
  return chain
    .slice(0, -1)
    .reduce((sum, c) => sum + envidoCallValue(c as Exclude<EnvidoCall, 'falta_envido'>), 0);
}

/** Hand value by accepted truco level: none 1, truco 2, retruco 3, vale cuatro 4. */
export function trucoValue(level: number): number {
  return level + 1;
}

/** Points for an accepted flor contest. `falta` is used by contraflor al resto. */
export function florQueridoPoints(chain: readonly FlorCall[], falta: number): number {
  const last = chain[chain.length - 1];
  if (last === 'contraflor_al_resto') return falta;
  return 6; // contraflor
}

/**
 * Points for a rejected flor escalation, given to the team that made the last call:
 * the previous level, where "flor vs flor" is worth 4 and contraflor 6.
 */
export function florNoQueridoPoints(chain: readonly FlorCall[]): number {
  return chain.includes('contraflor') && chain[chain.length - 1] === 'contraflor_al_resto' ? 6 : 4;
}
