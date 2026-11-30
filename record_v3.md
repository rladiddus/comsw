# 컴수원 관리 화면 V3 기록

> 이 파일에는 비밀 키·개인정보(신청자·강사 이름, 연락처)를 적지 않는다.
> 용도: **V3의 지금 모습(정책·메뉴별 상태·남은 일·배포/SQL 이력)**. 작업이 하나 끝날 때마다 해당 칸을 고친다.
> 대화를 이어 가기 위한 메모는 `claude-mem.md`, 작업 하나하나의 자세한 일지는 `record.md`.

마지막 갱신: 2026-11-11 · 브랜치 `redesign` · **2026-11-11 여섯 번 배포함**(마지막: Codex ①③⑤⑥ 고침) · 남은 운영 SQL 없음(`20261111010000` 2026-11-11 사용자 실행) · 메뉴 '승인 관리' 변경까지 배포함(`9491f30`) · 메뉴 끌어서 순서·AI 한도 문구 삭제까지 배포함(`4680618`) · 매뉴얼 4개 정리·사용 매뉴얼 버튼·강사 관리 숫자 카드 삭제까지 배포함(`40d0fcc`) · 매뉴얼 글 폭 넓히기까지 배포함(2026-11-12, `eefd16c`) · 공개 커리큘럼 단계 이미지 = 학과 관리 대표 이미지 우선 배포함(2026-11-12, `1b062b7`) · 강사 커리큘럼 5단계 이상 넘겨 보기까지 배포함(2026-11-12, `8f6e5c5`) · 타 강사 메인 학과 정하기까지 배포함(2026-11-12, `dae3f4a`) · 메인 학과 여러 개까지 배포함(2026-11-12, `8942efa`, 운영 SQL `20261112010000` 사용자 실행) · 스크롤 유지(`keep-scroll.mjs`)까지 배포함(2026-11-12, `f1e65d5`) · 학과추가·학과 탭 두 줄 편집까지 배포함(2026-11-17, `ffa376e`, 운영 SQL `20261117010000` 2026-11-17 사용자 실행) · 메뉴 알약 글자 고치기까지 배포함(2026-11-18, `c497560`, 운영 DB에 `menus.label` 칸 있음 확인) · 강사별 커리큘럼 메뉴까지 배포함(2026-11-18, `4e43f21`, 운영 SQL `20261118020000` 사용자 실행) · 안내 문구 속 사이트 메뉴 이름 따라가기까지 배포함(2026-11-18, `478fd08`) · 학과 설정(학과 추가·수정)까지 배포함(2026-11-18, `2c0ffbf`, 운영 SQL `20261118030000` 사용자 실행) · 학과 전체 커리큘럼 과목 = 학과 관리 과목까지 배포함(2026-11-18, `39b8685`) · 그 뒤 요청사항 묶음(이미지 업로드 고침 `6e79644`, 준비물 ◆·1과 같음 `e422a46`, 승인 그룹 팝업 `a5fc2e5`, 임시 저장 `d0a915b`, 단계별 커리큘럼 만들기 `57011f9`)까지 배포함(2026-11-19, SQL 필요 없음)

---

## 1. 기존 상황 (V3 이전)

- **운영 관리 화면** `admin/` — 빌드 없는 ES 모듈. GitHub Pages(main 브랜치)로 배포.
  - 데이터: Supabase 운영 DB.
  - 로그인: 쌤톡 Firebase(`ssamtalk-sbs`)이고, 역할은 관리자·학과장·선생님.
- **공개 사이트**는 관리 화면에서 **"사이트에 반영"**을 눌러 만든 스냅샷(`comsw_build_rows` 시트 모양)만 읽는다.
- 메뉴가 기능 단위로 흩어져 있었다. 커리큘럼 승인·학과 커리큘럼·로드맵·준비물이 각각 따로였다.
  - 사용자는 쓰기 불편하다고 느꼈고(UX), 구조를 통째로 바꾸기로 했다.

## 2. V3를 만들게 된 과정

| 날짜 | 한 일 |
|---|---|
| 2026-10-27 | `docs/관리화면-구조.md`: 지금 화면의 메뉴별 역할·데이터 흐름과 겹치는 곳 7가지를 정리했다. |
| 2026-10-28 | **`redesign` 브랜치**를 만들었다. `로컬실행.bat` → `http://localhost:8787/`이 운영 DB에 연결된다. |
| 2026-10-28 | V2 시안·설계서를 검토했다(Claude+Codex). 그 뒤 **V2 시험판** `admin-v2/`를 만들었다. |
| 2026-10-29 | 저장소 밖 **`컴수원_V3_최종설계/`**(정책 ①~⑨, 문서 00~12, 화면 시안)로 **V3 시험판 `admin-v3/`**를 만들었다. |
| 2026-10-29~30 | 사용자가 화면을 보며 고칠 점을 요청했고 반복해서 고쳤다. 특강·세미나, 강사 관리, 기본 설정 정리. |
| 2026-11-02 | **첫 배포**(redesign → main). 매뉴얼 `manual/v3-head.html`(학과장)·`manual/v3-teacher.html`(강사). |
| 2026-11-03 | 학과 관리(이름 변경)·과목 관리 새로·과목 그룹·타 강사 수업 설정. **두 번째 배포**. |
| 2026-11-05 | 승인 대기를 한 화면 세 쪽으로, 과목 로드맵 문구 칸, 준비물 작성·그룹 설정. |
| 2026-11-11 | 11-05 작업 **세 번째 배포**(테스트 352개 통과). 그 뒤 강사 줄 공개 체크·바로 갱신, '다시 만들기 필요' 정리, **로드맵 [저장]** → 같은 날 **네 번째 배포**(테스트 353개). 그 뒤 과목 관리 [과목 삭제] 탭 → **다섯 번째 배포**(테스트 354개). 로그인·첫 화면 빨리 열기(Codex 검토 후) → **여섯 번째 배포**(테스트 355개). 준비물 분류·[준비물 작성] 팝업·준비물 검토/대시보드 삭제 → **일곱 번째 배포** `2a54f70`(테스트 358개). Codex ①③⑤⑥ 고침 → **여덟 번째 배포**(테스트 360개). 메뉴 '승인 관리' → **아홉 번째 배포** `9491f30`. 메뉴 끌어서 순서·AI 한도 문구 삭제 → **열 번째 배포** `4680618`. 매뉴얼 정리·사용 매뉴얼 버튼·강사 숫자 카드 삭제 → **열한 번째 배포** `40d0fcc`. |

처음 원칙은 "운영 DB에 즉시 적용할 SQL은 포함하지 않는다"였다. 지금은 꼭 필요한 DB 칸만 **SQL 파일을 만들고 사용자가 직접 실행**한다(아래 6).

## 3. 정책 (설계 원안 → 사용자 결정으로 바뀐 것)

설계 원안(`먼저읽기.md`): 1A 강사×과목 전체 단계 한 번에 승인 · 2A 승인과 공개 반영은 따로 · 3 승인본 전부 통합 요약 · 4A 통합 결과는 학과장 확정 · 5 퇴사하면 집계에서 제외 · 6B 방특은 기수마다 과목 ID · 7B 학과가 다르면 같은 이름이어도 다른 과목 · 8A 로드맵 한 단계 = 과목 하나 · 9D 강사 직접 분류 → AI 검증 → 학과장 확정.

**사용자 결정**

- **8A 변경**: 로드맵 한 단계에 과목을 **하나 이상** 넣을 수 있다.
- **정책 7(새로 정함)**: **과목은 하나이고 모든 학과가 같이 쓴다.** 과목 아래는 **강사별 커리큘럼**이다. 학과마다 다른 것은 **과목 목록과 순서**뿐이다.
- **6B 유지**: 방특은 기수마다 새 과목 ID. 새 기수는 지난 기수나 정규 과목을 복사해서 시작한다.
- **선생님 제출**: 학과를 고르지 않고 **과목만** 고른다. 과목 탭은 **수업 설정에서 고른 과목만**(본인·타강사 모두, 11-05).
- **로드맵 문구는 과목마다 하나**(공용, `subjects.roadmap_summary`). 과목을 묶은 단계의 문구는 그 과목들의 문구를 요약해서 만든다.
- **과목 그룹**(11-03): 그룹은 과목이 아니라 **이름만 있는 묶음**(관리 화면 정리용). 한 단계뿐이다. 그룹에 넣은 과목은 과목 정리에서 빠진다.
- **말 바꿈**
  - 4분류를 묶는 말 "재료" → **준비물**, 4분류 중 "준비물" → **물품**. 4분류: 교재 / 물품 / 사용 프로그램 / AI 도구.
  - 메뉴 "학과 커리큘럼" → "과목 통합 커리큘럼" → **"학과 관리"**(11-03).
  - 메뉴 "강사 커리큘럼" → **"커리큘럼 관리"**(11-03).
- **승인 대기에서 바로 승인**한다(기존 승인 화면 통로는 지움). 방특은 담을 기수를 골라서 승인한다.
- 강사 커리큘럼·학과 관리에서 방특을 뺐다(정규만). 방특은 **방학 특강**·**승인 대기**에서 다룬다.
- **화면마다 고른 것**(학과·정규/방특·기수)을 따로 기억한다.
- AI는 **켜고 끄는 스위치**로 쓴다(처음엔 꺼짐, 11-05).
- 색은 지금의 주황을 유지한다. 메뉴 이름은 익숙한 말로 쓴다.

## 4. 실행·구조

- 실행: `로컬실행.bat` 또는 `node scripts/preview-server.mjs`를 켠 뒤 **`http://localhost:8787/admin-v3/`**로 연다(`127.0.0.1` 말고 `localhost`).
  - **로컬이지만 운영 DB에 연결돼 있다.** 저장되는 기능은 운영 데이터를 바로 바꾼다.
  - 배포본: `https://rladiddus.github.io/comsw/admin-v3/`
- 파일
  - `admin-v3/js/app.mjs`: 메뉴(`GROUPS`)와 화면 전환. 선생님은 내 프로필·내 커리큘럼만 보인다(대시보드는 11-11 삭제).
  - `admin-v3/js/v3.mjs`: 공통 기능(state, `contextBar`, `deptSubjects`, `cohortSubjects`, `sortable`, `splitGrid`, `modal`, `deleteSubject`, `saveLocal`, `audit`).
  - `admin-v3/js/pages/*.mjs`: 화면별 코드. `admin-v3/v3.css`: V3 스타일.
  - 함께 쓰는 것: `admin-v2/js/ui.mjs` 조각과 `admin/js/*` 기존 모듈. `admin/js/pages/prep.mjs`·`seminars.mjs`·`teacher-workspace.mjs`는 운영 화면과 같이 쓰므로 기존 동작을 유지해야 한다.
- 테스트: `node --test --test-concurrency=1 "admin/test/*.test.mjs" "tools/test/*.test.mjs"` (352개, 약 7분). V3 화면 테스트는 `admin/test/v3.dom.test.mjs`, SQL 테스트는 `tools/test/*.test.mjs`(pglite).
  - 문법 검사: `node scripts/check-syntax.js`. `admin/` 파일을 고치면 `node scripts/stamp-admin.mjs`.
- 빨리 열기(11-11)
  - 새로고침: `admin/js/session.mjs` `currentRole()`이 지금 토큰의 `comsw_role`로 바로 들어가고, 쌤톡 권한 다시 계산(`refreshMyComswClaims`)은 뒤에서. 역할이 실제로 바뀌었으면 토큰을 새로 받아 화면을 다시 연다(그 사이 로그아웃·다른 사람 로그인이면 버림). 토큰에 역할이 없으면 예전처럼 끝까지 확인. 로그인 버튼으로 들어올 때는 그대로(끝까지 확인). 운영·V2·V3 공용.
  - `admin-v3/index.html`: 외부 서버 preconnect + 시작·첫 화면 모듈 modulepreload(28개). 첫 화면 = 주소 없이 열 때 관리자·학과장 '기본 설정 등'(legacy → site.mjs), 선생님 '내 프로필'. 목록은 `admin/test/v3-preload.test.mjs`가 실제 import와 같은지 검사 → **import를 바꾸면 목록도 고친다**.
  - Codex 검토(11-11): ① 권한이 낮아진 사람이 새로고침 직후 약 1초·확인 실패 시 다음 새로고침까지 예전 권한 → 토큰이 원래 최대 1시간 유효해 위험이 크게 늘지 않아 **그대로 두기로**(사용자 승인). ② 로그아웃 뒤 다시 열기 → 고침. ③ 미리 받기 목록이 대시보드 기준이었음 → 실제 첫 화면으로 고침.
  - 잰 시간: 쌤톡 함수 0.25~0.75초(잠들어 있으면 더), 토큰 새로 받기 약 0.3초, DB 요청 0.15~0.2초, GitHub Pages 파일 하나 약 0.3초(10분 캐시). 시작 모듈 6단계·화면 5~8단계.

## 5. 메뉴별 지금 상태 (2026-11-11)

표시: **[저장]** = 운영 DB에 실제 저장 · **[브라우저]** = 이 브라우저(localStorage)에만 저장 · **[화면]** = 새로고침하면 사라짐

### 운영 메뉴
- **학과 관리 단계별 커리큘럼**(11-18, 예전 제목 '주차별 커리큘럼 · 과목'): 사이트 단계가 없으면 [단계별 커리큘럼 만들기] → 넣은 강사 승인 단계를 단계마다 AI(week) 요약해 `subject_weeks`에 한 번에 넣음(원문=강사 글, 이미지=첫 강사 이미지 → [대표 이미지 수정]).
- **임시 저장**(11-18, 모든 화면 공통, `admin/js/drafts.mjs`): 입력칸이 있는 화면 오른쪽 아래(팝업이 열리면 팝업 안) [임시 저장] → 화면(주소)·사용자별로 이 브라우저(localStorage)에 본문+팝업 입력칸 값. 다시 왔을 때 지금 입력란과 다르면 [임시저장(내용있음)] → 누르면 채움(입력·변경 이벤트, 고르기로 새로 그려진 칸까지 최대 4번). [버리기]. 칸은 DOM 위치(태그 순서)+칸 이름으로 찾음.
- **이미지 업로드**(11-18 고침): 브라우저 줄이기가 10-27부터 늘 실패(`toBlob?.() ?? done(null)`)해 원본이 서버로 → 큰 이미지는 서버 변환 CPU 한도로 '요청에 실패했습니다'. 고침 + 커리큘럼은 800만 화소 기준(긴 웹툰 폭 유지), 원본 20MB까지(서버에는 줄인 WebP, 서버 한도 10MB 그대로).
- **준비물**(11-18): 항목 ◆ = 고치기([추가]→[수정]), 내 커리큘럼 '○○1과 같음'(이름 끝 숫자만 다른 1번 과목 준비물 가져오기). 승인 [적용] 때 그룹이 없으면 그 자리에서 [그룹 설정] 팝업 → 정하면 이어서 적용.
- **스크롤 유지**(11-12, 모든 화면 공통, `admin/js/keep-scroll.mjs`, V3·운영 화면 `startApp`에서 켬): 스크롤은 사용자가 움직일 때만(휠·터치·스크롤 키·스크롤바 끌기, 코드의 `scrollIntoView`는 허용). 설정 변경·입력 뒤 다시 그려져 맨 위로 당겨지면 되돌린다 — 상자는 DOM 경로로 구분해 새로 만든 상자도 같은 자리면 이어받음, 사용자 것이 아닌데 끝까지 당겨진 스크롤은 기억하지 않음(브라우저가 늦게 보내도), DOM이 바뀔 때마다 기억한 위치로 다시 맞춤. 다른 메뉴로 가면 기억을 지움(같은 메뉴 안 주소 변화는 유지).
- **왼쪽 메뉴 맨 아래 '사용 매뉴얼'**(11-11): 새 창, 학과장·관리자 = `manual/v3-head.html`, 선생님 = `v3-teacher.html`. 끌기 대상 아님.
- **왼쪽 메뉴 순서**(11-11): 묶음 안에서 끌어서 바꿈(주황 점선, `sortable`), **[브라우저]** `v3.navOrder`. 주소 없이 열면 바꾼 순서의 첫 메뉴(`savedOrder`).
- **기본 설정 등**: 사이트 화면 넓게 보기·[페이지 편집] 팝업(11-17: '학과 커리큘럼'은 학과 관리로 가지 않고 **학과 탭 편집** 팝업 — 사용 학과 탭을 끌어 윗줄·아랫줄·순서, 탭 경계·줄 테두리 점선, [저장] = `departments.sort_order` + `site_settings.dept_tab_top`(윗줄 개수), [학과 관리로 이동] 버튼. 공개 `Curriculum_onepage*.html`은 '학과 탭' 시트 값만큼 윗줄, 없으면 5개; 11-18부터 과목 목록·순서 = 학과 관리 과목(컴수원_전체수업 B열, 예전엔 로드맵 학과 행이라 로드맵에 없는 과목이 빠짐)), '강사별 커리큘럼' 페이지(11-18, 사이트 페이지 목록, [페이지 편집] → 강사 관리, 공개 `Curriculum_full*.html?view=instructors` = 학과 강사소개만, 학과별 자료에서는 강사소개 뺌, 강의 과목 = 수업 설정 담당 과목·커리큘럼 없으면 '준비 중입니다'), 안내 문구 속 사이트 메뉴 이름은 고친 이름으로 보임(11-18, `admin/js/site-names.mjs`, 관리 화면·매뉴얼 공통 — 사이트 전용 이름은 어디서나, 학과 커리큘럼·수업별 준비물·방학 특강은 사이트 'X' 꼴만), 알약 메뉴(체크·자리 이동·11-18 글자 고치기 = `menus.label`, 원래 이름 `name`은 그대로 → 공개 메뉴·사이트 페이지 목록에 고친 이름, 이동은 원래 이름으로), 메인·로딩화면, 학과별 자료(학과 추가·수정·순서), 방학 특강·기타 설정, 시스템 설정 프롬프트 탭 **[저장]**. 시스템 설정의 AI 예산 카드에서 '한도·남음' 문구 삭제(11-11).
- **강사 관리**: 위쪽 숫자 카드(재직·퇴사·공개·계정 연결) 삭제(11-11). 학과·강사 고르기, 탭 전체/공개/비공개/계정 연결, 줄을 누르면 강사 카드 팝업 **[저장]**. 쌤톡 숨김 회원 제외. 강사 추가는 새 강사를 만들고 팝업으로.
  - 줄 오른쪽 끝 **공개 체크**로 바로 공개/비공개 **[저장]**. 전체 탭은 공개 위·비공개 아래.
  - 팝업에서 저장(공개 체크·수정·삭제)하면 뒤 목록을 바로 다시 읽는다(`card-list.mjs`의 `onSaved`).
- **커리큘럼 관리**(옛 강사 커리큘럼): 탭 [강사별 과목 커리큘럼] [과목별 강사 커리큘럼] [타강사 커리큘럼]. 정규만. 과목 순서는 학과 관리와 같다.
- **과목 관리**: 과목을 지우는 곳은 이 메뉴뿐(11-11). 탭 [과목 생성](학과 + 이름 → `comsw_create_subject`, 학과 드롭다운 맨 위 '전체 학과'가 처음 값 = 확인 후 모든 학과에) [과목 삭제](학과 드롭다운(처음 '전체 학과')·과목명 검색 → 과목 / 강사(커리큘럼 냈거나 담당) / 체크, [삭제 (N)]로 한 번에 `comsw_delete_subjects`, 쓰이는 곳은 모두 더해 확인) [과목 정리](커리큘럼 없음·어디에도 안 쓰임 → [삭제][연결]) [그룹 만들기] **[저장]**.
  - [연결] 팝업: 그룹 연결(새 그룹/기존 그룹), 학과·방학 특강 지정.
- **학과 관리**(옛 과목 통합 커리큘럼): 정규만. 탭 [주차별 커리큘럼] [과목별 커리큘럼].
  - **[학과 설정]**(11-18, 예전 [+ 학과추가]): 탭 '학과 추가'(아래와 같음) / '학과 수정'(기본 설정 › 학과별 자료와 같은 학과 소개 화면, 학과명 바꾸면 트리거가 같은 이름 학과 탭도 바꾸고 옛 이름은 `former_names` → 수업 설정·내 커리큘럼이 쌤톡 옛 이름을 알아봄). 창 닫으면 학과 목록 다시 읽음.
  - 학과 추가(11-17, 학과 칸과 탭 사이): 팝업(학과명·영문 선택) → `departments`에 사용 체크·맨 뒤 순서로 넣고 드롭다운에서 바로 고름 **[저장]**. 같은 표라 학과별 자료·사이트 학과 탭(사이트 반영 뒤)에도 나옴.
  - 왼쪽 과목: 끌어서 순서, [+ 과목 추가], [저장] → **DB 저장**(`comsw_save_subject_layout`). 과목마다 강사 명단은 아직 **[브라우저]**(`v3.picks`).
  - 주차별: 단계 카드, 대표 이미지·단계 문구(AI생성/직접) **[저장]**.
  - 과목별: 학과별 커리큘럼 요약 AI생성·저장 **[저장]**, [제외](이 학과 연결만 뺌, 과목·커리큘럼은 남음) **[저장]**. [과목 삭제] 버튼은 없앰(11-11, 과목 관리 › 과목 삭제로).
  - '다시 만들기 필요': 강사 명단을 바꿨거나 퇴사 강사가 있을 때. 지금 명단으로 AI생성하면 사라진다(마지막 AI생성 때 명단을 **[브라우저]** `v3.made`에 기억).
- **특강·세미나**: 특강 목록 + 오른쪽 신청자 명단(330px, 경계 끌기). 특강 팝업(포스터·공개 체크), [특강 만들기], 엑셀 내려받기·신청 취소 **[저장]**.
- **방학 특강**: 제목 옆 시기·추가·탭. 왼쪽 강사, 오른쪽 과목·단계별 이미지. 과목별 강사 탭.
- **로드맵**: 정규만. 왼쪽 학과 관리 순서의 과목을 끌어 오른쪽 스텝 박스에 넣는다. 스텝·과목 끌어서 순서, 과목 옆 '−'(늘 보임)로 빼기, 스텝 삭제(확인, [취소][삭제] 그대로), AI 요약.
  - 과목 문구는 `subjects.roadmap_summary`를 먼저 쓴다.
  - [저장] 버튼 **[저장]**(바뀐 것이 있을 때만 켜짐): 학과의 로드맵 줄(`roadmap_tracks`)에 스텝 `position` 1..n, 스텝 안 과목 `sort_order` 0..; 빈 스텝은 빠짐. 줄이 없으면 학과 이름으로 만들고, 줄이 여럿이면 저장을 막는다(지금 사이트는 학과마다 한 줄). 순서: 새 스텝을 임시 위치(1000+)에 넣기 → 과목 연결 → 옛 스텝 삭제 → 위치 1..n. 공개 사이트는 '사이트 반영' 후.
- **수업별 준비물**: 탭 교재·물품·사용 프로그램·AI 도구, 모든 학과를 학과별로 묶어 보여 준다 **[저장]**. 같은 학과·같은 **그룹**은 그룹 이름으로 한 묶음(11-05).

### 선생님
- **내 프로필**: 수업 설정. 학과장·관리자는 □ 타 강사 수업 설정 → [학과][강사][이름 검색]으로 다른 강사의 학과·과목 저장 **[저장]**. 타 강사도 위쪽 **메인 학과**를 정한다(11-12, 표에 바로 저장, staff_all 권한). 메인 학과는 **체크로 여러 개**(11-12 `8942efa`, `main_department_ids`, SQL `20261112010000` 실행·배포함). 다른 학과장의 관리 학과를 강사소개에서 빼는 용도.
- **내 커리큘럼**: 과목 탭 = 수업 설정에서 고른 과목. 방특은 방학 특강을 고르면 그 특강에 넣어 둔 과목도 나온다. 준비물은 [분류 ▾ 물품·교재·AI 도구][내용][추가] 목록 + "없음" 체크(`admin/js/prep-items.mjs`, 운영 화면과 공용, SQL 전에는 물품만). 타강사 체크 + 이름 검색(한 명이면 바로 선택) **[저장]**.

### 운영 메뉴 › 승인 관리 (11-11: '업무 › 승인 대기'에서 이름 바꾸고 운영 메뉴 '기본 설정 등' 바로 아래로, '업무' 묶음 없어짐)
- (대시보드는 11-11 삭제: 승인 관리·내 커리큘럼과 겹침. 'V3 전환 점검'은 사이트 반영 화면에 남음)
- **승인 관리**(옛 승인 대기): 한 강사·한 과목을 **한 화면 세 쪽**으로 처리한다 **[저장]**.
  1. **제출된 커리큘럼**: 이미지 왼쪽·글 오른쪽, 단계마다 "AI 요약" 스위치(켜면 요약, 끄면 원문이 사이트 문구). 아래에 준비물(분류별 보기). [그룹 설정](과목 그룹 팝업) · **[준비물 작성]** 팝업(교재·물품·사용 프로그램 칸, AI 도구는 [이름][링크][추가], 제목 오른쪽 '준비물 없음' = 모든 칸 막고 없음으로). 방특은 여기서 바로 [적용].
  2. **과목별 커리큘럼**: 학과 요약(AI생성 스위치·직접 수정), 기간·프로그램·준비물(없음 체크)·학습 수준(별 1~5).
  3. **로드맵 문구**: 이 과목 문구(AI 요약 스위치). 로드맵에 들어 있으면 그 줄도 함께 바뀐다.
  - **준비물 검토 = [준비물 작성]**(11-11, 사용자가 팝업 방식 선택): 따로 검토를 먼저 할 필요 없음(안 열면 선생님이 적은 그대로). ② 준비물 칸은 보기만(없음 체크 없음), 팝업 저장 시 ② 프로그램 칸에도 반영. [적용] 때 선생님 칸(tools·supplies·textbook·ai)을 작성한 그대로 바꾸고, 승인 함수가 수업별 준비물에 분류대로(AI 도구는 '이름 | 링크' → link_url) 넣음. 과목 준비물 칸은 승인 함수가 교재+물품을 합침.
  - [적용] = 선생님 칸(`instructor_subject_materials`)을 ②에서 정한 몫(`teacherPart`: 남긴 것 + 과목에 없던 새 것, 없음이면 준비물 비움)으로 바꾼 뒤 단계 승인(승인 함수가 이 칸을 과목 값·수업별 준비물 '물품'에 넣음) + 학과 요약·과목 칸·로드맵 문구 저장. 준비물(프로그램 포함)이 있는데 그룹이 없으면 막는다. [적용] 버튼은 늘 주황.
  - 프로필 승인은 따로.
- (준비물 검토 메뉴는 11-11 삭제. 분류는 선생님이 처음부터 고르고 승인 대기 ②에서 확인)

### 사이트 운영
- **사이트 반영**: 미리보기·반영 **[저장]**.

## 6. 운영 SQL 이력 (모두 사용자가 직접 실행)

| 파일 (`supabase/migrations/`) | 하는 일 | 실행 |
|---|---|---|
| `20261030010000_teacher_new_subject.sql` | 선생님 새 과목명 제출 | 11-02 |
| `20261030020000_seminar_listed.sql` | 특강 공개 체크(`seminars.is_listed`) | 11-02 |
| `20261103010000_teacher_dept_subjects.sql` | 내 학과 과목이면 수업 설정에서 안 골라도 제출 허용 | 11-03 |
| `20261103020000_subject_groups.sql` | 대표 과목·방학 특강 과목 표·방특 제출 허용 | 11-03 |
| `20261103030000_subject_group_table.sql` | 대표 과목 → 과목 그룹 표(`subject_groups`, `subjects.group_id`) | 11-03 |
| `20261105010000_subject_roadmap_summary.sql` | 과목 로드맵 문구 칸(`subjects.roadmap_summary`) | 11-05 |
| `20261111010000_material_categories.sql` | 선생님 준비물 교재·AI 도구 칸(`instructor_subject_materials.textbook·ai`), 제출 함수가 저장, 승인 함수가 수업별 준비물에 분류대로(AI 도구 '이름 \| 링크' → 링크 칸)·과목 준비물 칸에 교재+물품 | 11-11 |
| `20261112010000_head_main_departments.sql` | 학과장 메인 학과 여러 개(`instructors.main_department_ids`, 옛 하나짜리 값 옮김), `comsw_set_my_main_departments(uuid[])`, 옛 함수도 새 칸에, 적용 행 강사페이지 학과 칸 = 메인 학과들 | 11-12 |
| `20261117010000_dept_tab_rows.sql` | 적용 행에 '학과 탭' 시트(윗줄 개수 = `site_settings.dept_tab_top`). 실행 전에는 사이트가 예전처럼 위 5개 | 11-17 |
| `20261118010000_menu_labels.sql` | `menus.label`(보이는 메뉴 이름) + 적용 행 '메인 페이지' 메뉴 행 K열 = label. 실행 전에는 알약 글자 칸이 잠김 | 11-18 |
| `20261118020000_instructor_menu.sql` | `menus`에 '강사별 커리큘럼'(켜짐, 오른쪽 끝, 있으면 그대로) | 11-18 |
| `20261118030000_department_rename.sql` | `departments.former_names` + 학과명 바뀌면 같은 이름 학과 탭(`curriculum_sets`)도 바꾸는 트리거 | 11-18 |

배포할 때 사용자에게 운영 SQL을 다시 정리해 알린다(파일·순서·하는 일·실행 전후 차이·테스트).

## 7. 남은 일·결정 대기

- **공개 페이지가 관리 화면 값을 덮는 규칙 점검(2026-11-12)**:
  - **고침·배포** `1b062b7`: `assets/js/supabase-client.js` `pickWeekImages`가 방문마다 단계 이미지를 강사 이미지 후보(전체수업 25번째 칸, `20261021020200_publish_candidates.sql`)에서 무작위로 골라 학과 관리 '대표 이미지'를 덮었음 → 대표 이미지가 있으면 그대로, 빈 단계만 무작위.
  - **그대로 두기로(사용자 2026-11-12)** `index_tablet.html` 645~651줄: 태블릿 메인은 관리 화면 '메인·로딩화면' 미디어 대신 고정 드라이브 이미지 3장을 무작위 순서로(2026-07 `ff3b35b`, 태블릿 영상 대신). 캡션 글만 관리 값.
  - **고침·배포** `8f6e5c5` `Curriculum_full*.html` 강사 커리큘럼(학과 강사소개 → 과목): 원래 `weeks.slice(0, 4)`로 앞 4단계만 보였음 → 4단계까지는 그대로, 5단계 이상은 3단계씩 나눠 박스 아래 [‹ 1 / 2 ›]로 넘김(학과 커리큘럼 `chunkWeeks`와 같은 방식). 로컬 브라우저에서 PC 6단계·태블릿 5단계로 확인.
  - 알아 둘 것(막는 규칙 아님): 과목 순서는 전체 하나라 여러 학과가 같이 쓰는 과목(예: 포토샵 6개 학과)은 한 학과에서 순서를 바꾸면 다른 학과에도 반영. 공개 사이트는 강사 공개 체크·승인된 커리큘럼·켜진 메뉴/학과만 보여 줌(의도). 로딩 화면은 등록한 것 중 무작위 하나(의도). 취업 프로세스 5단계 카드는 페이지에 고정 글(관리 화면에 없음). 로드맵 로고는 비어 있을 때만 기본 로고.

- **Codex 검토(11-11, 준비물 분류)** — ①③⑤⑥ 고쳐서 배포(사용자 승인), ②④ 보류:
  - ① 높음·**고침**: 링크는 http(s)만(다른 형식은 버림, 형식 없으면 https://) — SQL 승인 함수·공개 4개 화면(Curriculum_full*·item*의 데이터 읽는 곳)·관리 화면(`safeLink`) 같은 규칙. 원래 지적: AI 도구 링크 스킴 검사 없음 → `javascript:` 링크가 수업별 준비물 → 공개 사이트 href로 갈 수 있음(공개 화면 escapeAttr은 따옴표만 막음). SQL 실행 전에는 선생님 링크가 안 들어가서 지금은 영향 없음. 고칠 것: SQL에서 http(s)만 저장 + 공개 화면도 검사.
  - ⑤ 중간·**고침**(이미지 없으면 이름 알약에 링크): 공개 화면(Curriculum_full*.html)은 AI 도구 링크를 이미지가 있을 때만 걸어 줌 → 선생님 링크(이미지 없음)는 안 눌림. 고칠 것: 이름 pill에도 링크.
  - ③ 중간·**고침**(과목·로드맵 저장 → 단계 승인 순서): 원래 [적용]이 단계 승인 뒤 과목·로드맵 저장 → 그 사이 실패하면 새로고침 뒤 다시 못 함. 고칠 것: 과목·로드맵 저장을 먼저(승인 함수 merge가 같은 값이라 결과 같음).
  - ⑥ 낮음·**고침**(replaceState): 옛 `#/dashboard` 주소는 첫 메뉴를 보여 주지만 주소는 그대로. 고칠 것: 주소도 바꿔 주기.
  - ② 중간·확인함(예전 설계): 승인은 더하기만 해서 지운 준비물·바꾼 분류가 수업별 준비물·과목 칸에 남음 → 출처 강사 칸 등 DB 변경 필요, 이번엔 보류 제안.
  - ④ 중간·확인함(예전 형식): 이름에 쉼표가 있으면 둘로 나뉨 → 형식 변경 필요, 보류 제안.
- (정리됨 11-11) 로드맵 [저장] 만듦. 스텝 삭제 팝업 버튼 순서는 그대로 두기로.
- **DB 칸이 필요한 것**(SQL은 사용자가 실행): 기수별 과목 순서, 과목별 강사 명단(지금 브라우저), 방특 단계 문구·대표 이미지, 선생님 "과목만" 제출(set_id를 빼는 이관).
- AI 줄 수: 서버 `department` 지시가 "두 문장" 고정. 3·4줄이 정확하려면 서버 함수 수정(배포 필요).
- 로드맵 단계 '원문'(`roadmap_steps.source_text`, 시트 2행)은 V3에서 고치지 않는다. 저장 때 옛 스텝의 원문을 그대로 옮기고, 새 스텝은 비어 있다.
- 매뉴얼(`manual/v3-head.html`, `v3-teacher.html`)에 화면 사진이 아직 없다. 매뉴얼 글은 박스 너비만큼 넓게(11-11, `manual.css`의 70~80ch 제한 삭제, 매뉴얼 4개 공통). V3 화면을 바꾸면 매뉴얼도 고친다.
- 브라우저 확인은 대부분 사용자가 화면을 보며 피드백한다.

## 8. 커밋 기록 (redesign, 오래된 순, 큰 것만)

| 커밋 | 내용 |
|---|---|
| 7c10ca1 | 구조 변경용 로컬 실행(운영 데이터 연결) |
| 16255f6 · 5c7961c | V2 시험판(admin-v2) |
| d65ebe7 | **V3 시험판(admin-v3)**: 16메뉴를 운영 데이터에 연결 |
| 36390c2 ~ 17d3046 | 로드맵 여러 과목, 정책 7, 과목 통합 커리큘럼, 강사 커리큘럼 두 탭, 방특은 기수, 로드맵 스텝 박스 (10-29~30) |
| 10-30 커밋들 | 기본 설정 정리, 강사 관리 새 화면, 특강·세미나 메뉴·공개 체크, 학과 관리·학과별 과목 순서 메뉴 삭제, 메뉴 접기 |
| 2783ed8까지 | 11-02·11-03 배포: 매뉴얼, 학과 관리, 과목 관리, 과목 그룹, 타 강사 수업 설정, 커리큘럼 관리 |
| 34070e5 · a409bfe | 썸네일 고르기 미리보기 크게·테두리 (11-05) |
| a283eca | 대시보드에서 제출 커리큘럼 바로 보기, 준비물 없음 체크 (11-05) |
| 9c0818d ~ 0cf25d5 | 승인 대기 한 화면 세 쪽, 과목 로드맵 문구 칸, AI 스위치 (11-05) |
| 00f8778 · 7afd72f | 준비물 작성·그룹 설정, 수업별 준비물 그룹 묶음 (11-05) |

자세한 내용은 `record.md`에 있다.
- 2026-11-19 사용자용 업데이트 기록: 저장소 밖 `../컴수원_업데이트기록.txt`(날짜별, ~함체). 새 배포 때 맨 위에 추가하면 됨.
- 2026-11-19 V4 시작: 설계서 `docs/v4-설계.md`, 브랜치 `v4`(redesign에서 갈라짐). V3는 그대로.
- 2026-11-19 V4 1단계(읽기 화면) 브랜치 `v4`에 커밋, 배포 안 함.
- 2026-11-19 V4 2단계: 운영 SQL `20261119010000_v4_foundation.sql` 사용자 실행 대기.
- 2026-11-19 V4 3단계: 운영 SQL `20261119020000_v4_review.sql` 사용자 실행 대기.
- 2026-11-19 V4 4단계: 운영 SQL `20261119030000_v4_common.sql` 사용자 실행 대기. 공개 학과 페이지 4개 파일 순서 정렬 추가(배포 전).
- 2026-11-19 V4 로드맵: 운영 SQL `20261119040000_v4_roadmap.sql` 사용자 실행 대기. 그 전에 기존 화면 '사이트에 반영' 한 번 필요.
- 2026-11-19 V4 5단계: 운영 SQL `20261119050000_v4_site.sql` 사용자 실행 대기.
- 2026-11-19 V4 배포함(`4b134fe`, https://rladiddus.github.io/comsw/admin-v4/). 운영 SQL 20261119010000~050000 모두 사용자 실행. V3도 그대로 사용 가능.
- 2026-11-19 V4 방학 특강 공통(B안): 운영 SQL `20261119060000_v4_vacation_common.sql` 사용자 실행 대기, 화면은 배포 전.
- 2026-11-19 V4 강사 팝업·방학 특강 B안 화면 배포함(`c5840e0`). 운영 SQL `20261119060000` 실행 대기.
- 2026-11-19 V4 학과 추가·이름 수정: 운영 SQL `20261119070000_v4_department.sql` 사용자 실행 대기.
- 2026-11-19 운영 SQL 20261119060000·070000 사용자 실행 확인. V4 남은 운영 SQL 없음.
- 2026-11-20 V4 과목 팝업 머리에 [사이트 적용](changes.applyTracked(id)), ui.modal에 actions 옵션. AI 버튼은 공통 4단계 박스 제목 줄로.
- 2026-11-20 V4 modal-small height:auto→fit-content(모달 dialog는 auto면 화면 높이로 늘어남).
- 2026-11-20 V4 publishBanner에 [같이 반영](data.publishPending = comsw_publish). data.call이 v4_guard 오류 문구를 [같이 반영] 안내로 바꿈.
- 2026-11-20 V4 commonEditor baseline.picked = 메타 sources의 강사 묶음. dialog.modal 높이 min(760px,100vh-32px), 팝업 단계 이미지 aspect 4/3.
- 2026-11-20 V4 로드맵 .rm-chain/.rm-subject/.rm-plus(aria-pressed).
- 2026-11-20 AI 종류 common 추가(policy PROMPTS.common, handler 허용, ai-settings 라벨). V4 commonEditor는 ai('common'). 서버 미배포면 '요약 권한' 오류를 안내 문구로 바꿈. V4 과목 팝업 .modal-fit(높이 fit-content).
- 2026-11-20 V4 commonEditor 단계 .cstep/.cstep-body/.cand, [빼기] 버튼 대신 고른 후보 다시 누르기. supabase CLI는 comsw 폴더(supabase/config.toml)에서 실행해야 함.
- 2026-11-20 comsw-tools 재배포 완료(common 지시문 반영).
- 2026-11-20 V4 commonEditor 기준 체크: meta 있으면 그 강사, 없으면 모든 unit. lost 판단은 단계별 후보가 아니라 고른 강사 전체 이미지 기준.
- 2026-11-20 comsw_ai_jobs kind 체크에 common 추가(20261120010000, 실행 대기). V4 .modal-fit 오른쪽 상자만 max-height 스크롤.
- 2026-11-20 V4 ui.busy finally에서 changes.check(). commonEditor AI는 Promise.all.
- 2026-11-20 V4 prep.mjs에서 prepEditor(base, {...}) 분리(준비물 메뉴·과목 팝업 공용). changes.unsaved(id) 한 편집기만 확인 가능. commonEditor aiOn(단계별, 저장 안 함). .modal-mid 860px.
- 2026-11-20 V4 ui.mjs 전역 스크롤 복원(input/change/click capture, body 자식 순번 경로로 칸 찾기). jsdom은 스크롤이 없어 자동 테스트 없음.
- 2026-11-20 V4 changes 전역 비교 이벤트에 drop/dragend/keyup 추가.
- 2026-11-20 V4 data.call이 반영 함수면 ui.blocker()(dialog.blocker showModal). changes 바는 blocker 안으로 안 들어감. .side sticky 100vh.
- 2026-11-20 V4 로드맵 상태 {order, joins, summaries}, remapJoins export. custom_order면 공개 순서가 기준. 20261120020000 실행 대기(그 전엔 순서 바꾼 적용만 'DB 준비 전').
- 2026-11-20 20261120020000 실행 확인.
- 2026-11-20 V4 drop-before/after 점선 var(--red) 3px.
- 2026-11-20 V4 로드맵 상태에 sync(gkey 목록), apply p_sync=[단계 번호]. SQL은 과목 묶음(정렬한 id 배열)이 같은 다른 트랙 단계 summary 갱신 후 공개. 20261120030000 실행 대기.
- 2026-11-20 baseName 정규식 \s*\d+(\s*~\s*\d+)?$ (화면·SQL 같게). 20261120040000 실행 대기.
- 2026-11-20 V4 ui.mjs fileInputAt/dropFiles + 전역 dragover/drop(Files만). 기존 파일 칸 change 처리를 그대로 탐.
- 2026-11-20 comsw_v4_edit_curriculum(강사,세트,과목,[{id,updated_at,summary,media_url}]) — 검수 완료 줄 전부·버전 확인·보관·공개. instructors keep.edit. CSS .step-col/.step-foot/.actions.end/.drop-zone. 20261120050000 실행 대기.
- 2026-11-20 20261120050000 실행 확인. V4 남은 운영 SQL 없음(20261120010000 AI common은 실행 여부 미확인).
- 2026-11-20 ui.pickImage(title, kind) → 올린 주소 Promise(닫으면 null). instructors 수정 모드 .img-pick.
- 2026-11-20 index.html 끝에 정비 블록(MAINTENANCE 상수, sessionStorage comsw_preview). index2.html 리디렉트(noindex).
- 2026-11-20 image-crop.mjs zoomCrop(factor, fx, fy) + wheel. V4 data.upload(kind curriculum)이 chooseThumbnail 거쳐 url+fragment. v4.css .crop-dialog.
- 2026-11-20 comsw_v4_save_subject_info([{id,duration,dept_curriculum,program,level}]) — program은 tools에 넣고 supplies 비움. confirm_curriculum p_steps media_url 선택. dept-layout 표(.dept-head/.dept-row), info 트래커 info:<학과>. PROMPTS.department 01~04. 20261120060000 실행·comsw-tools 재배포 대기.
- 2026-11-20 V4 commonEditor startEditing/setEditing/isEditing. instructors work Map + track curriculum:<unit>(isTracked로 한 번만), changes.isTracked. 과목 바꿀 때 canSwitch.
- 2026-11-20 instructors aiHead(모달 머리 버튼, 수정 중에만).
- 2026-11-20 subjects unique(name, is_vacation)(이름만 unique 제약은 찾아서 삭제), comsw_v4_create_subject(name, vacation) — 방특은 sort_order null. confirm_prep 일반 과목만. data.general(cat). vacation.mjs 재작성(pane 캐시로 편집기 유지). 20261120070000 실행 대기.
- 2026-11-20 060000·070000 실행 확인.
- 2026-11-20 vacation.mjs 공개 = toggleSwitch(st.show).
- 2026-11-23 vacation.mjs namePopup(v) — save_vacation에 공개 중인 과목·공개 그대로 넘겨 이름만 바꿈.
- 2026-11-23 prep.mjs render = table + modal(prepEditor). #/prep/<기준> 으로 오면 그 팝업 열기.
- 2026-11-23 ui.filterBar(fields, onChange)·hasText(공백 무시). 목록만 다시 그림.
- 2026-11-23 site.mjs 재작성: editPopup(fields), listEditor 카드, menuEditor(place). 메뉴 순서 = 양쪽 모두 왼→오 sort_order 0..
- 2026-11-23 drop 표시 = ::before/::after 곧은 점선(position relative). editPopup small 옵션.
- 2026-11-23 changes.cancelAll().
- 2026-11-23 courses 전체 과목 filterBar.
- 2026-11-23 vacation createBox into 선택 → create_subject 후 save_vacation(공개 구성+새 id).
- 2026-11-23 mine.mjs parseMat/serializeMat export, matBox, remember(library).
- 2026-11-23 mine.mjs card: img-pick + hidden file input(전역 끌어다 놓기). .step overflow-wrap:anywhere.
- 2026-11-23 profile.mjs form-field/photo-drop/consent.
- 2026-11-23 mine.mjs picker = .pick-row 세 select.
- 2026-11-23 changes.track load: write 후 t.saved = read()(기준과 같으면 drop). mine go() = stashAll 후 이동.
- 2026-11-23 mine.mjs .mine-body(2.2fr | 320px+).
- 2026-11-23 .navlabel 스타일(--soft 바탕, 800).
- 2026-11-23 admin-v4/help.html 추가(#head/#teacher), index.html #helpLink(target _blank), app.mjs 역할별 링크. 기능 바꾸면 help.html 동기화.
- 2026-11-23 help.html canHead(localStorage) — 아니면 #head 제거. app.mjs 로그인 때 기록·stopApp에서 지움.
- 2026-11-23 SQL save_departments/rename_subject/save_menus/save_instructor. courses deptMeta 트래커(departments), site 메뉴는 save_menus, instructors instructorForm. ui.toggleSwitch는 aria-checked 기준으로 뒤집음.
- 2026-11-23 20261123010000 실행 확인, help.html 보강.
- 2026-11-23 .form-field input:not([type=checkbox]) 등, .check-chip/.check-list :has(:checked).
- 2026-11-23 instructors subjectPicker, .pick-chip.
- 2026-11-23 changes.movable(bar)·place, localStorage comsw_v4_bar_pos.
- 2026-11-23 edit_curriculum 확장(written·delete·번호 다시). instructors work에 written/deleted(검수 완료 수정만), .step-x.
- 2026-11-23 20261123020000 실행(같은 이름 함수 교체라 바깥에서 확인 불가, 사용자 확인).
- 2026-11-23 v4_apply_steps(p_status, exact4). instructors 단계 목록 work {steps:[{key,id,written,summary,media}]}, 지운 단계는 payload 뒤에 delete.
- 2026-11-23 20261123030000 실행(함수 교체라 바깥 확인 불가, 사용자 확인).
- 2026-11-23 ui.media drive → driveThumbnail img, common-editor 후보 img도.
- 2026-11-24 PROMPTS.week·common 수정(재배포 대기), data.ai가 trimEnding 적용.
- 2026-11-24 dept-layout aiLines/groupSteps/plainLines/lineCountOf, .dept-count.
- 2026-11-24 dept-layout materialOf(steps, text), groupSteps(texts, n), courses는 stepsOf 그대로 넘김.
- 2026-11-24 instructors.profile .photo-tabs(home/source/ai), ui.sourcePhoto, data.profileSource(comsw-tools source). profile.mjs kept(대기 제출의 source_asset_id) 같이 제출.
- 2026-11-24 v4.css html:has(dialog[open]) overflow hidden, scrollbar-gutter stable.
- 2026-11-24 V4 pages/usage.mjs, SQL comsw_private.ai_limit·comsw_set_ai_limit·comsw_release_ai, reserve/finish/budget 교체. handler profile 예약 0.25*fx. (SQL·comsw-tools 실행 대기)
- 2026-11-24 usage.promptPopup → data.savePrompt(site_settings ai_prompt_<kind>, 기본과 같으면 null). 20261124010000 실행 확인.
- 2026-11-24 comsw_v4_confirm_profile에 p_photo_url(20261124020000, 실행 확인). instructors.profile chosen/publicUrl(원본 = profileSource → upload image).
- 2026-11-24 instructors shownPop(모듈 단위)로 다시 열 때 예전 dialog 제거, reload를 기다림.
- 2026-11-24 courses·vacation·instructors editBtn 글자 '돌아가기'.
- 2026-11-24 common-editor fillFrom(강사 자료 → 4단계 초안), touched(보기에서는 tracker read = baseline), bringBtn.
- 2026-11-24 courses draftOf(적용한 공통이 없는 과목만 fillFrom) → dept-layout materialOf(steps, text, draft)·stepPill.
- 2026-11-24 instructorUnits u.off, common-editor assignedFirst(courses 초안도 같은 함수), Curriculum_full(_tablet) getAllInstructorCurriculumFromSupabase 담당 과목 거르기.
- 2026-11-25 Curriculum_full(·_tablet) getInstructorListFromSupabase가 전체수업 B열로 학과 과목만 남김(학과 이름 정확히 일치), openPanel에서 closeInstructorLightbox(true), .instructor-close-btn 오른쪽 위 고정.
- 2026-11-25 assets/js/chat-widget.js(Shadow DOM, head에서 불러와 window capture로 키·휠 차단), supabase/functions/comsw-chat(handler.mjs: buildCatalog·chatInput·chatCost), 마이그레이션 20261125010000(chat_calls, comsw_chat_reserve/finish/budget, comsw_set_chat_limit), usage.mjs chatBox. 테스트 tools/test/site-chat, admin/test/chat-widget. ChatGPT 구독 로그인 방식은 불가로 안내.
- 2026-11-25 comsw-chat PROMPT 교체, MAX_OUTPUT 700→1200.
- 2026-11-25 comsw-chat buildCatalog({lessons,menu,instructors,prep,roadmap,seminars,vacation,curricula}) → {text,teachers,seminars}, tailOf(오늘·특강·이름이 나온 선생님 커리큘럼, 8,000자까지). 채용정보는 넣지 않음(학과별 자료 메뉴 꺼짐).
- 2026-11-25 comsw-chat linkOf·keepKnownLinks, chat-widget 링크 표시(?v=2).
- 2026-11-25 comsw-tools policy TEXT_RATE(0.6/2.4)·IMAGE_RATE(8/30).
- 2026-11-25 comsw-tools/comsw-chat model gpt-6-luna, reasoning.effort none, temperature 뺌(지원 확인 안 됨). TEXT_RATE 0.15/0.75, chatCost 0.125/0.01/0.5.
- 2026-11-25 comsw-chat reasoning.effort low, MAX_OUTPUT 4000.
- 2026-11-25 comsw-chat PROMPT 4·5·7번 보완(경력 그대로, 학과 이름, 문의 안내는 서버가 붙임).
- 2026-11-25 comsw-chat PROMPT "ask_mentor 정하기", AI가 쓴 멘토 문장은 떼고 서버가 한 번만 붙임.
- 2026-11-25 subjectPicker를 instructors.mjs에서 admin-v4/js/subject-picker.mjs로 옮겨 강사·학과 구성이 같이 씀(title 인자 추가), deptLayout에 cat 전달.
- 2026-11-25 changes.mjs applyNotice(text, id, {msg, kind, state}): 안내+버튼 공용, applyList(dirty, state)로 지금 보이는 설정 반영. roadmap·common-editor 사용, publishBanner는 .apply-notice 모양만.
- 2026-11-25 index.html MAINTENANCE false. 정비 코드와 index2.html은 다음 정비 때 쓰도록 남김.
- 2026-11-26 migration drop_unlinked_roadmaps: department_id null인 roadmap_tracks 보관 후 삭제, 실행 전 깨끗하면 site_snapshots 바로 공개. 테스트 tools/test/drop-unlinked-roadmaps.test.mjs.
- 2026-11-26 roadmap(.html/_tablet) subject-name flex-shrink 0, max-height 없앰, fitRowHeights로 행 높이. mergeNumberedSubjectNames·roadmapLabel 범위(n~m) 합침, 하나면 그대로. 공개 SQL v4_roadmap_label은 그대로(페이지가 합침).
- 2026-11-26 Curriculum_full(.html/_tablet) _showInstructorWeekLightbox에서 items를 누른 subjectName으로 거름. 테스트 tools/test/instructor-lightbox.test.mjs.
- 2026-11-26 comsw_v4_save_roadmap_order(uuid[]) → roadmap_tracks.sort_order, 트리거 roadmap_track_last(겹치면 맨 아래). roadmap.mjs deptChips, track id roadmap-order.
- 2026-11-26 courses.mjs deptChips 두 줄(.dept-tab-rows), site_settings dept_tab_top 읽음.
- 2026-11-26 Curriculum_onepage(.html/_tablet) .subject-cell.col-content align-items center, padding-top 28 없앰.
- 2026-11-26 usage.mjs view 탭(all/admin/chat), pct(used, limit) 소수 첫째 자리.
- 2026-11-26 instructors.mjs 성별 select 뺌, f.gender는 원래 값 그대로 저장.
- 2026-11-26 comsw_department_renamed에 roadmap_tracks.name 갱신 추가, 한 번 맞춤 + 깨끗하면 바로 공개. 테스트 tools/test/roadmap-track-dept-name.test.mjs.
- 2026-11-26 comsw-chat levelOf·seriesOf, PROMPT "과목 소개할 때"(난이도·이어지는 과목·먼저 들으면 좋은 과목·자격증 연계). chat-widget .grip 높이 조절(state.h).
- 2026-11-26 roadmap(.html/_tablet) loadCurriculumSimpleByDeptFromSupabase를 Curriculum_onepage getCurriculumSimpleByDeptFromSupabase와 같게(B열 학과, Z열 학과별 순서), splitRoadmapSubjects 삭제.
- 2026-11-26 comsw-chat 응답 {reply, choices?}(choicesOf 2~3개), json_schema choices. chat-widget choiceBox·forAI([고를 것] 붙여 보냄)·msgs.picked.
- 2026-11-26 comsw_private.chat_feedback, comsw_chat_feedback_add(service_role)·_list(admin/head). comsw-chat body.feedback → feedbackOf·maskPrivate. chat-widget openRating/thanks/resetChat, state.asked. usage.mjs feedbackBox·talkPopup.
- 2026-11-26 migration dedupe_instructor_curricula: 비교 칸 step_label·written·media_url·supplies·supplies_detail·class_time·status(순서·summary 제외), 강사의 학과 탭이 있는 묶음만. 테스트 tools/test/dedupe-instructor-curricula.test.mjs.
- 2026-11-26 migration move_cat2_curriculum: ghost id 862978ef-…, 남현우가 하나일 때만, 같은 탭 CAT 2급이 있으면 멈춤. 테스트 tools/test/move-cat2-curriculum.test.mjs.
- 2026-11-26 comsw-tools summaryOptions(kind)(feedback: 4만 자·medium·8000토큰), PROMPTS.feedback, comsw_ai_jobs kind에 feedback. usage.mjs feedbackText·reportPopup.
- 2026-11-26 item(.html/_tablet) buildPrepView(전체수업 시트로 공개 과목·순서, prepBaseName = V4 baseName 규칙), .item-sort. comsw-chat buildCatalog prep은 subjects에 있는 과목만.
- 2026-11-26 comsw_v4_confirm_prep에 image_url·extra(이미지 http(s), extra 200자). prepEditor 칸 추가.
- 2026-11-26 assets/js/subject-popup.js(ComswSubjectPopup.open/resolve/subjectsOf, sp- 접두 CSS·DOM), roadmap(.html/_tablet) openSubjectCurriculum. 테스트 tools/test/subject-popup.test.mjs.
- 2026-11-27 메뉴 H열 순서: String(v).trim()==="" ? 999 : Number(v)||0. footer-menu list에 right(G열) 정렬 키, index_tablet onMenuLoaded도 같은 정렬.
- 2026-11-27 옵저버: data.mjs setReadOnly/isReadOnly/READ_ONLY/HIDDEN, call()은 READ_RPCS(comsw_ai_budget·comsw_chat_budget·comsw_v4_unpublished)만, upload·ai·savePrompt·saveTeacherDraft guard, upsertDraft/dropDraft 막음, profileDrafts []. menus/main/app에 observer, changes 보기 전용 바. DB: observer_read select 정책(공개·운영 표 27개 + site_settings는 ai_prompt_% 뺌), comsw_ai_budget·comsw_chat_budget observer 허용. 테스트 tools/test/observer-role.test.mjs. comswRoleFor: users.observer === true면 승인 없이 observer(맨 앞에서 판정).
- 2026-11-30 admin/·admin-v2/·admin-v3/ index.html 머리에 meta refresh + location.replace("../admin-v4/"). 되살리려면 그 세 줄만 지우면 됨.
