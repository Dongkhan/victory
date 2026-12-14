// 걸려야 하는 예시
// ruleid: victory-utc-date-used-as-local-day
const today = new Date().toISOString().slice(0, 10);
// ruleid: victory-utc-date-used-as-local-day
const day2 = new Date().toISOString().split("T")[0];
// ruleid: victory-utc-date-used-as-local-day
const day3 = when.toISOString().substring(0, 10);

// 안 걸려야 하는 예시
// ok: victory-utc-date-used-as-local-day
const local = new Date().toLocaleDateString("sv-SE");
// ok: victory-utc-date-used-as-local-day
const stamp = new Date().toISOString();
// ok: victory-utc-date-used-as-local-day
const y = String(new Date().getFullYear());