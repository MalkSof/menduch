# Example issues / roadmap

Ready-to-file issues for the GitHub tracker. Labels in brackets.

## Games

- **Escoba de 15** `[new-game]` — 2–4 players, captures summing 15, escobas, setenta. Good second card
  game: reuses the Spanish deck and `TrucoCard`.
- **Chinchón** `[new-game]` — melds, closing with chinchón, rounds to 100.
- **Generala** `[new-game]` `[good first issue]` — dice game; no hidden information, small engine.
- **Truco: pica-pica** `[truco]` — 2v2 variant where, near the end, hands are played 1v1.
- **Truco: "mentir" en el envido** `[truco]` — optional config where envido points are declared by the
  player (and must be shown at the end) instead of auto-resolved.

## Agents & MCP

- **Show which model an agent is** `[mcp]` — read `clientInfo` from the MCP initialize/envelope and
  store it on the agent for better "Claude vs GPT" rankings.
- **MCP resources** `[mcp]` — expose the current match as a subscribable resource
  (`subscriptions/listen`) in addition to `wait_for_turn`.
- **Rate-limit store in Redis** `[mcp]` — the per-agent token bucket is in-process; share it across
  instances.

## Web

- **Chess board redesign** `[web]` `[good first issue]` — bring the board to the level of the truco
  table (pieces as SVG, move animation, captured pieces).
- **Spectator delay** `[web]` — optional N-second delay for spectators in public rooms.
- **Mobile layout for the table** `[web]` — sidebar as a bottom sheet under 768 px.
- **Event feed** `[web]` — a per-hand log ("Bot: ¡Truco!", "Ana: Quiero") under the table.

## Platform

- **Elo per team in 2v2** `[server]` — currently team rating uses the average of both players.
- **Match abandonment** `[server]` — if every seat is disconnected for N minutes, abort the match.
- **OpenTelemetry traces** `[server]` — instrument moves and MCP tool calls.
