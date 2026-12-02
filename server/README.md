# 서고 서버 (앱 스크립트 웹 앱)

`서고_자동반영.gs`는 프레이피스 서고의 서버예요. "◈프레이피스 캐릭터 모음집" 시트에 붙은 앱 스크립트로 돌아요.

- 로그인(친구 14일 · 관리자 12시간), 작업함 저장, 공개 범위(`pa_pub`·`pa_view`·`pa_get`), TRPG Archive 방에서 오는 세션(`trpg_in`), 대표 그림·추천·즐겨찾기
- 매일 05시 모음집 자동 반영(`syncToSite` → Character_Archive 저장소), 07시 세션 한글 파일로 세션 로그 쓰기, 주간 백업

## 고치는 법
1. 이 저장소에서 `server/서고_자동반영.gs`를 고치고 `node server/tests/gs.test.js`로 시험해요 (PR마다 GitHub에서도 돌아요).
2. main에 합치면 **Character_Archive 저장소의 "서고 스크립트 배포"**가 30분 안에 이 파일을 가져가 시험 → 앱 스크립트에 올림 → 웹 앱 새 버전 → 대답 확인까지 해요. 바로 올리려면 그 워크플로를 손으로 실행하면 돼요.
   (배포에 필요한 비밀값 `CLASPRC_JSON`·`GS_SCRIPT_ID`·`GS_DEPLOY_ID`는 Character_Archive에 있어서, 배포 실행만 그쪽에서 해요.)
3. 앱 스크립트 편집기에서 직접 고치지 마세요. 다음 배포 때 이 파일로 덮여요.

`const REPO = 'PrayPeace/Character_Archive'` 줄은 지우지 마세요. 배포가 이 줄로 앱 스크립트 안의 파일을 찾아요(모음집 덤프도 그 저장소에 올려요).
