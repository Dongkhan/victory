#!/usr/bin/env node
// Victory 푸시 전 검사 도우미. lefthook.yml 에서만 호출한다(새 검사 로직 없이 기존 도구를 찾아서 실행).
//   node scripts/guard/guard.mjs pytest
//   node scripts/guard/guard.mjs pycompile <파일...>
//   node scripts/guard/guard.mjs semgrep-test
//   node scripts/guard/guard.mjs semgrep-scan [파일...]
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const env = { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" };

function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { cwd: ROOT, env, encoding: "utf8", shell: false, ...opts });
}

function usable(cmd, probeArgs) {
  const r = run(cmd[0], [...cmd.slice(1), ...probeArgs]);
  return r.status === 0;
}

function findPython(needPytest) {
  const probe = needPytest ? ["-c", "import pytest"] : ["--version"];
  const candidates = [];
  if (process.env.PYTHON) candidates.push([process.env.PYTHON]);
  candidates.push(["python3"], ["python"], ["py", "-3"]);
  return candidates.find((c) => usable(c, probe));
}

function findSemgrep() {
  const candidates = [];
  if (process.env.SEMGREP_BIN) candidates.push([process.env.SEMGREP_BIN]);
  candidates.push(["semgrep"], ["pysemgrep"]);
  return candidates.find((c) => usable(c, ["--version"]));
}

function stream(cmd, args) {
  const r = run(cmd[0], [...cmd.slice(1), ...args], { stdio: "inherit" });
  return r.status ?? 1;
}

function fail(msg) {
  console.error(`[guard] ${msg}`);
  process.exit(1);
}

const [task, ...rest] = process.argv.slice(2);

if (task === "pytest") {
  const py = findPython(true);
  if (!py) fail("pytest 가 있는 Python 을 찾지 못했습니다. `pip install pytest` 후 다시 실행하거나 PYTHON 환경변수로 경로를 지정하세요.");
  const listFile = join(ROOT, "scripts", "guard", "known-failing-tests.txt");
  const deselect = existsSync(listFile)
    ? readFileSync(listFile, "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
    : [];
  const args = ["-m", "pytest", "tests", "-q", ...deselect.flatMap((id) => ["--deselect", id])];
  console.log(`[guard] pytest 실행 (알려진 기존 실패 ${deselect.length}건 제외: scripts/guard/known-failing-tests.txt)`);
  process.exit(stream(py, args));
}

if (task === "pycompile") {
  if (rest.length === 0) process.exit(0);
  const py = findPython(false);
  if (!py) fail("Python 을 찾지 못했습니다.");
  process.exit(stream(py, ["-m", "py_compile", ...rest]));
}

if (task === "semgrep-test" || task === "semgrep-scan") {
  const sg = findSemgrep();
  if (!sg) fail("semgrep 을 찾지 못했습니다. `pip install semgrep` 후 다시 실행하거나 SEMGREP_BIN 환경변수로 경로를 지정하세요.");
  const common = ["--metrics=off", "--disable-version-check"];
  if (task === "semgrep-test") {
    // .semgrep 은 숨김 폴더라 semgrep 이 시험 파일을 찾으려면 대상으로 .semgrep 을 직접 지정해야 한다.
    const r = run(sg[0], [...sg.slice(1), "--config", ".semgrep", "--test", ...common, ".semgrep"]);
    process.stdout.write(r.stdout ?? "");
    process.stderr.write(r.stderr ?? "");
    if ((r.stdout ?? "").includes("No unit tests found")) fail("semgrep 규칙 시험을 하나도 찾지 못했습니다.");
    process.exit(r.status ?? 1);
  }
  // 규칙 시험 파일(.semgrep)에는 일부러 가짜 비밀값이 들어 있으므로 검사 대상에서 뺀다(직접 지정한 파일에는 --exclude 가 안 먹는다).
  const picked = rest.filter((f) => !f.replace(/\\/g, "/").startsWith(".semgrep/"));
  if (rest.length && picked.length === 0) process.exit(0);
  const targets = rest.length ? picked : ["."];
  const args = [
    "--config", ".semgrep", "--error", "--quiet", ...common,
    "--exclude", ".semgrep", "--exclude", "node_modules", "--exclude", "dist", "--exclude", ".venv",
    ...targets,
  ];
  process.exit(stream(sg, args));
}

fail(`알 수 없는 작업: ${task ?? "(없음)"}`);