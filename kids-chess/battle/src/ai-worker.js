// Runs the chess AI off the main thread so the pieces keep moving while it thinks.
import { aiMove, scoreMoves } from './engine.js';

self.onmessage = (e) => {
  const { id, kind, state, level } = e.data;
  try {
    if (kind === 'move') {
      self.postMessage({ id, move: aiMove(state, level) });
    } else if (kind === 'hint') {
      const scored = scoreMoves(state, 2);
      self.postMessage({ id, move: scored.length ? scored[0].m : null });
    }
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
