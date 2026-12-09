import type { GameState, PlayerId, PlayerState } from "./types";

function emptyPlayer(id: PlayerId, name: string): PlayerState {
  return {
    id,
    name,
    front: [null, null, null, null, null],
    bench: [null, null, null],
    mainDeck: [],
    resourcePile: [],
    hand: [],
    graveyard: [],
    defeatedWizards: 0,
  };
}

export function createInitialState(): GameState {
  return {
    players: {
      p1: emptyPlayer("p1", "Player 1"),
      p2: emptyPlayer("p2", "Player 2"),
    },
    center: { landscapeL: null, realm: null, landscapeR: null },
    activePlayer: "p1",
    turnNumber: 1,
  };
}
