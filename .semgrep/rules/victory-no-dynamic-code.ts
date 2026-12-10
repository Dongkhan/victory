// 걸려야 하는 예시
// ruleid: victory-no-dynamic-code-or-raw-html
eval(userText);
// ruleid: victory-no-dynamic-code-or-raw-html
const f = new Function("a", "return a + 1");

// 안 걸려야 하는 예시
// ok: victory-no-dynamic-code-or-raw-html
const parsed = JSON.parse(text);
// ok: victory-no-dynamic-code-or-raw-html
el.textContent = name;
// ok: victory-no-dynamic-code-or-raw-html
const retrieval = evaluate(score);