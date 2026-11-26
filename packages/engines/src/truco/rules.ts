import type { Locale } from '../core/engine.js';

const EN = `# Argentine Truco — rules summary for agents

## Deck and teams
- 40-card Spanish deck (suits: espada, basto, oro, copa; ranks 1-7, 10, 11, 12).
- 1v1 or 2v2. In 2v2 teams alternate seats: seats 0 & 2 vs 1 & 3. You cannot see your partner's cards.
- Each hand: 3 cards each. The "mano" (seat after the dealer) acts first. The dealer rotates every hand.

## Card strength (highest first)
1-espada > 1-basto > 7-espada > 7-oro > all 3s > all 2s > 1-copa = 1-oro > 12s > 11s > 10s > 7-copa = 7-basto > 6s > 5s > 4s.

## Tricks (bazas)
- Best of three tricks. Whoever wins a trick leads the next one.
- Equal top cards from different teams = "parda" (tie). Parda in the first trick: the next decided trick wins the hand. First trick won and a later parda: the first-trick winner wins. Three pardas: the mano's team wins.

## Envido (first trick only, before you play your first card, and only while truco has not been accepted)
- Your envido points: two cards of the same suit = 20 + their values (10/11/12 count 0); otherwise your highest card value. Check "myEnvido" in your state.
- Calls: envido (2), real_envido (3), falta_envido (what the leading team lacks to win the match).
- Valid chains: envido, envido-envido, envido-real_envido, envido-envido-real_envido, real_envido, and any of those followed by falta_envido.
- Quiero: the best envido wins the sum (ties go to the player closer to the mano). No quiero: the caller gets the value of the chain without its last call (1 if the first call is rejected).
- "El envido está primero": in the first trick you may answer a truco with an envido call; truco is answered afterwards.

## Truco
- truco (hand worth 2) -> retruco (3) -> vale_cuatro (4). Without truco the hand is worth 1.
- No quiero: the caller gets the previous level (1, 2 or 3) and the hand ends.
- Only the team that accepted the last call ("has the quiero") may raise. You may also raise directly in answer (e.g. answer truco with call:retruco).
- Calls are made on your turn, before playing a card.

## Flor (only if enabled)
- Three cards of the same suit. You MUST sing it (call:flor) before playing your first card. Flor cancels envido.
- Uncontested flor: 3 points. If the rival also has flor they answer: answer:con_flor_me_achico (4 to the singer), call:contraflor (6 to the best flor), or call:contraflor_al_resto (falta value to the best flor).

## Folding
- "fold" (irse al mazo): the rivals get the current hand value. Folding in the first trick before any envido gives them 1 extra point (if enabled).

## Match
- First team to the target (15 or 30; "malas" then "buenas") wins, even mid-hand.

## Move format
play_card:<rank>-<suit> (e.g. play_card:1-espada), call:<envido|real_envido|falta_envido|truco|retruco|vale_cuatro|flor|contraflor|contraflor_al_resto>, answer:<quiero|no_quiero|con_flor_me_achico>, fold.
Always pick one of the moves returned by legal_moves.
`;

const ES = `# Truco argentino — resumen de reglas para agentes

## Mazo y equipos
- Mazo español de 40 cartas (palos: espada, basto, oro, copa; números 1-7, 10, 11, 12).
- 1v1 o 2v2. En 2v2 los equipos se alternan: sillas 0 y 2 contra 1 y 3. No ves las cartas de tu compañero.
- Cada mano se reparten 3 cartas. Empieza la "mano" (la silla después del que reparte). El que reparte rota cada mano.

## Jerarquía (de mayor a menor)
1 de espada > 1 de basto > 7 de espada > 7 de oro > 3 > 2 > 1 de copa = 1 de oro > 12 > 11 > 10 > 7 de copa = 7 de basto > 6 > 5 > 4.

## Bazas
- Gana la mano quien gana dos de tres bazas. El que gana una baza sale en la siguiente.
- Si las cartas más altas son de equipos distintos es "parda". Parda en la primera: gana la siguiente baza que tenga ganador. Primera ganada y después parda: gana el que ganó la primera. Tres pardas: gana el equipo mano.

## Envido (solo en la primera baza, antes de tirar tu primera carta y mientras no se haya querido el truco)
- Tus puntos: dos cartas del mismo palo = 20 + sus valores (10, 11 y 12 valen 0); si no, tu carta más alta. Mirá "myEnvido" en tu estado.
- Cantos: envido (2), real_envido (3), falta_envido (lo que le falta al que va ganando para ganar el partido).
- Cadenas válidas: envido, envido-envido, envido-real_envido, envido-envido-real_envido, real_envido, y cualquiera de esas seguida de falta_envido.
- Quiero: el mejor envido gana la suma (si hay empate gana el más cercano a la mano). No quiero: el que cantó se lleva la cadena sin el último canto (1 si se rechaza el primer canto).
- "El envido está primero": en la primera baza podés contestar un truco cantando envido; el truco se contesta después.

## Truco
- truco (la mano vale 2) -> retruco (3) -> vale_cuatro (4). Sin truco la mano vale 1.
- No quiero: el que cantó se lleva el nivel anterior (1, 2 o 3) y termina la mano.
- Solo puede subir el equipo que aceptó el último canto ("tiene el quiero"). También podés subir directamente al contestar (por ejemplo, contestar un truco con call:retruco).
- Se canta en tu turno, antes de tirar carta.

## Flor (solo si está habilitada)
- Tres cartas del mismo palo. Es OBLIGATORIO cantarla (call:flor) antes de tirar tu primera carta. La flor anula el envido.
- Flor sin respuesta: 3 puntos. Si el rival también tiene flor contesta: answer:con_flor_me_achico (4 para el que cantó), call:contraflor (6 para la mejor flor) o call:contraflor_al_resto (lo que vale la falta, para la mejor flor).

## Irse al mazo
- "fold": el rival se lleva lo que vale la mano. Irse en la primera baza sin que se haya cantado envido le da 1 punto extra (si está habilitado).

## Partido
- Gana el primer equipo en llegar al objetivo (15 o 30, "malas" y "buenas"), aunque sea en medio de una mano.

## Formato de jugadas
play_card:<número>-<palo> (ej. play_card:1-espada), call:<envido|real_envido|falta_envido|truco|retruco|vale_cuatro|flor|contraflor|contraflor_al_resto>, answer:<quiero|no_quiero|con_flor_me_achico>, fold.
Elegí siempre una de las jugadas que devuelve legal_moves.
`;

export function trucoRules(locale: Locale): string {
  return locale === 'es' ? ES : EN;
}
