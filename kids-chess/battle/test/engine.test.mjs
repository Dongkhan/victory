// Engine regression check: perft counts must match the published values.
import { startState, parseFEN, legalMoves, makeMove, aiMove, gameResult } from '../src/engine.js';

function perft(s, d) {
  if (d === 0) return 1;
  let n = 0;
  for (const m of legalMoves(s)) n += perft(makeMove(s, m), d - 1);
  return n;
}
const checks = [
  ['start', startState(), [20, 400, 8902]],
  ['kiwipete', parseFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), [48, 2039]],
];
let ok = true;
for (const [name, s, want] of checks) {
  want.forEach((w, i) => {
    const got = perft(s, i + 1);
    const pass = got === w;
    ok &&= pass;
    console.log(`${pass ? 'PASS' : 'FAIL'} perft ${name} d${i + 1} = ${got} (want ${w})`);
  });
}
// AI returns a legal move at every level
for (const lv of [1, 2, 3, 4, 5]) {
  const s = startState();
  const m = aiMove(s, lv);
  const legal = legalMoves(s).some((x) => JSON.stringify(x) === JSON.stringify(m));
  ok &&= legal;
  console.log(`${legal ? 'PASS' : 'FAIL'} ai level ${lv} legal move`);
}
// fool's mate is detected
let s = startState();
for (const uci of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) {
  const m = legalMoves(s).find((x) => 'abcdefgh'[x.from[1]] + (8 - x.from[0]) + 'abcdefgh'[x.to[1]] + (8 - x.to[0]) === uci);
  s = makeMove(s, m);
}
const res = gameResult(s, {});
ok &&= res.reason === 'checkmate';
console.log(`${res.reason === 'checkmate' ? 'PASS' : 'FAIL'} fool's mate = ${res.reason}`);
process.exit(ok ? 0 : 1);
