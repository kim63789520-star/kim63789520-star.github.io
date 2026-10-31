# 우리집 식단 달력 (Netlify)

점심·간식·저녁과 외식 여부를 부부가 함께 기록하는 달력 앱이에요.
같은 **가족 코드**를 입력한 사람끼리 같은 달력을 보고, 한 사람이 저장하면 다른 사람 화면에도 20초 안에(또는 앱을 다시 열 때) 반영돼요.

- 화면: `public/` (휴대폰 홈 화면에 추가하면 앱처럼 열려요)
- 서버: `netlify/functions/meals.mjs` → `/api/meals`
- 저장소: Netlify Blobs (추가 가입·설정 없음, 무료 플랜에서 동작)

## Netlify에 올리는 법 (처음 한 번)

1. https://app.netlify.com 로그인 → **Add new project → Import an existing project → GitHub**
2. 저장소 `kim63789520-star.github.io` 선택
3. **Base directory** 에 `meal` 입력 (나머지 칸은 비워 두면 `meal/netlify.toml` 설정이 쓰여요)
4. **Deploy** → 끝나면 `https://<이름>.netlify.app` 주소가 생겨요. Project configuration → Change project name 에서 주소 이름을 바꿀 수 있어요.

> 배포할 브랜치(Branch to deploy)는 이 폴더가 들어 있는 브랜치로 골라 주세요. main에 합친 뒤라면 main.

## 쓰는 법

1. 주소를 열고 가족 코드를 정해요 (6자 이상, 남이 짐작하기 어렵게).
2. 오른쪽 위 ⚙︎ → **남편에게 보내기** → 카톡으로 링크 전송. 그 링크로 열면 코드가 자동으로 들어가요.
3. 예전 Claude 달력 기록은 ⚙︎ → **예전 기록 가져오기** 에서 JSON 파일로 넣을 수 있어요 (기록이 없는 날만 채워요).

## 보안 메모

가족 코드가 곧 열쇠예요. 코드를 아는 사람은 누구나 그 달력을 보고 고칠 수 있으니, 짧거나 흔한 코드는 피하세요.
코드는 서버에 그대로 저장되지 않고 해시값으로만 구분해요.
