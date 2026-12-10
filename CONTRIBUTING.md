# 기여 안내 (Victory)

## 처음 한 번 설치

```bash
npm install                      # 루트: lefthook 설치 + git 훅 등록(prepare)
npm ci --prefix DH-TALK_V2/app   # 푸시 전 시험(vitest, tsc)에 필요
pip install pytest semgrep       # 또는 SEMGREP_BIN, PYTHON 환경변수로 경로 지정
```

- 커밋할 때(pre-commit): 바뀐 파일만 빠르게 검사합니다(node/python 문법, DH-TALK_V2 타입 검사, semgrep).
- 푸시할 때(pre-push): 기존 시험 전체를 돌립니다(`pytest tests`, `dh-talk` 의 `npm test`, `DH-TALK_V2/app` 의 `tsc` 와 `npm test`, semgrep 규칙 시험과 전체 검사). 수동 실행은 `npx lefthook run pre-push`.
- semgrep 규칙은 `.semgrep/rules/` 에 있고, 규칙마다 걸리는 예시와 안 걸리는 예시 시험 파일이 같은 이름으로 붙어 있습니다. 시험은 `semgrep --config .semgrep --test .semgrep` 로 돌립니다(숨김 폴더라 끝에 `.semgrep` 을 꼭 붙여야 시험 파일을 찾습니다).
- `scripts/guard/known-failing-tests.txt` 는 이미 깨져 있던 pytest 4건의 제외 목록입니다. 새 실패를 여기에 넣지 마세요. 고치면 줄을 지웁니다.

## 작동 증명 (완료 보고 전 필수)

변경 작업을 끝냈다고 보고하기 전에 "되겠지"가 아니라 실제로 돌려 본 결과를 남깁니다. 변경한 부분에 해당하는 시험이나 빌드를 직접 실행하고, 보고(PR 설명, 커밋 본문, 채팅)에 시험 출력 요약(예: `vitest 17 files, 36 tests passed`, `pytest 86 passed`)과 빌드 성공 로그 한 줄(예: `vite build ... built in 3.2s`)을 그대로 붙입니다. 실행하지 못한 검사는 "확인 못 함"과 이유를 적고, 실행 결과가 없으면 완료라고 쓰지 않습니다. 푸시 전 `npx lefthook run pre-push` 가 exit 0 이어야 합니다.