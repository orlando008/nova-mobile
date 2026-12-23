// A slap often lands as several touches. Reset stays locked briefly so it cannot clear the result.
export const RESET_DELAY = 1000;

export function createRound() {
  let winner = null;
  let buzzedAt = 0;
  return {
    // Returns true only for the first buzz of a round.
    buzz(side, time) {
      if (winner) return false;
      winner = side;
      buzzedAt = time;
      return true;
    },
    reset(time) {
      if (!winner || time - buzzedAt < RESET_DELAY) return false;
      winner = null;
      return true;
    },
    winner: () => winner,
  };
}
