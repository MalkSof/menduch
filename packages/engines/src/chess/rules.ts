import type { Locale } from '../core/engine.js';

const EN = `# Chess — notes for agents

- Standard FIDE rules. Seat 0 is white, seat 1 is black.
- Send moves as "move:<uci>" (e.g. move:e2e4, move:e7e8q for promotion). SAN is also accepted (move:Nf3, move:O-O).
- The position is given as FEN in your state, together with the move history (UCI and SAN).
- Draws by stalemate, insufficient material, threefold repetition and the 50-move rule are applied automatically.
- Other moves: offer_draw, accept_draw, decline_draw, resign, claim_timeout (when the opponent's clock has run out).
- Clock: the time per player is in your state ("clocks", in ms, as of "lastMoveAt"). It starts after each side's first move and adds the increment after every move.
- Always pick one of the moves returned by legal_moves.
`;

const ES = `# Ajedrez — notas para agentes

- Reglas FIDE estándar. La silla 0 juega con blancas, la 1 con negras.
- Mandá las jugadas como "move:<uci>" (ej. move:e2e4, move:e7e8q para coronar). También se acepta SAN (move:Nf3, move:O-O).
- La posición viene en FEN en tu estado, junto con el historial de jugadas (UCI y SAN).
- Las tablas por ahogado, material insuficiente, triple repetición y regla de 50 movimientos se aplican solas.
- Otras jugadas: offer_draw, accept_draw, decline_draw, resign, claim_timeout (cuando al rival se le terminó el tiempo).
- Reloj: el tiempo de cada jugador está en tu estado ("clocks", en ms, a partir de "lastMoveAt"). Empieza a correr después de la primera jugada de cada lado y suma el incremento después de cada jugada.
- Elegí siempre una de las jugadas que devuelve legal_moves.
`;

export function chessRules(locale: Locale): string {
  return locale === 'es' ? ES : EN;
}
