export const stateEpisodes = [
  [["A", -1], ["B", -1], ["A", -1], ["C", 10]],
  [["B", -2], ["A", -1], ["B", 6]],
  [["A", -2], ["C", 8]]
];
export const actionEpisodes = [
  [["A · Advance", -1], ["B · Deliver", 10]],
  [["A · Wait", -2], ["A · Advance", -1], ["B · Deliver", 8]],
  [["A · Advance", -1], ["A · Advance", -1], ["B · Deliver", 6]]
];

export function returnsFor(rewards, gamma) {
  const returns = new Array(rewards.length);
  let total = 0;
  for (let t = rewards.length - 1; t >= 0; t--) {
    total = rewards[t] + gamma * total;
    returns[t] = total;
  }
  return returns;
}

export function collectReturns(episodes, gamma, firstVisit) {
  const samples = new Map();
  for (const episode of episodes) {
    const returns = returnsFor(episode.map(([, reward]) => reward), gamma);
    const visited = new Set();
    episode.forEach(([state], t) => {
      if (firstVisit && visited.has(state)) return;
      visited.add(state);
      if (!samples.has(state)) samples.set(state, []);
      samples.get(state).push(returns[t]);
    });
  }
  return samples;
}

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

export function learningCurve(rewards, alpha) {
  let estimate = 0;
  return rewards.map((reward, i) => {
    estimate += (alpha ?? 1 / (i + 1)) * (reward - estimate);
    return estimate;
  });
}

export const gridStart = 12, gridGoal = 3;
const moves = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const nextState = (state, [dr, dc]) => {
  const row = Math.floor(state / 4) + dr, col = state % 4 + dc;
  return row < 0 || row > 3 || col < 0 || col > 3 ? state : 4 * row + col;
};

export function trueGridValues(gamma = .9) {
  let values = Array(16).fill(0);
  for (let i = 0; i < 1000; i++) {
    const updated = values.map((_, state) => state === gridGoal ? 0 : moves.reduce((sum, move) => {
      const next = nextState(state, move);
      return sum + (next === gridGoal ? 10 : -1 + gamma * values[next]);
    }, 0) / 4);
    const change = Math.max(...updated.map((value, state) => Math.abs(value - values[state])));
    values = updated;
    if (change < 1e-10) break;
  }
  return values;
}

export function trainGrid(count = 20000, gamma = .9, seed = 42) {
  const rng = seededRandom(seed);
  const first = Array(16).fill(0), every = Array(16).fill(0);
  const nFirst = Array(16).fill(0), nEvery = Array(16).fill(0);
  for (let i = 0; i < count; i++) {
    let state = gridStart;
    const states = [], rewards = [];
    while (state !== gridGoal) {
      states.push(state);
      state = nextState(state, moves[Math.floor(rng() * 4)]);
      rewards.push(state === gridGoal ? 10 : -1);
    }
    const returns = returnsFor(rewards, gamma), visited = new Set();
    for (let t = 0; t < states.length; t++) {
      const current = states[t], target = returns[t];
      every[current] += (target - every[current]) / ++nEvery[current];
      if (!visited.has(current)) {
        visited.add(current);
        first[current] += (target - first[current]) / ++nFirst[current];
      }
    }
  }
  return { first, every, truth: trueGridValues(gamma) };
}
