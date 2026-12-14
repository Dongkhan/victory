// 걸려야 하는 예시
// ruleid: victory-no-cleartext-http-request
fetch("http://relay.example.com/mirror", { method: "POST" });
// ruleid: victory-no-cleartext-http-request
fetch(`http://${host}/api`);
// ruleid: victory-no-cleartext-http-request
axios.post("http://relay.example.com/x", body);

// 안 걸려야 하는 예시
// ok: victory-no-cleartext-http-request
fetch("https://relay.example.com/mirror");
// ok: victory-no-cleartext-http-request
fetch("http://127.0.0.1:8080/health");
// ok: victory-no-cleartext-http-request
fetch("http://localhost:5173/api");
// ok: victory-no-cleartext-http-request
fetch(url);