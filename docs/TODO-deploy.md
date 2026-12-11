# 나중에 할 일 (MVP 구현 이후)

qqueue-it와 같은 방식으로 포트폴리오 허브(`decalin-projects`)에 편입한다.

## 1. Cloudflare Pages 배포 (앱)
- [ ] `.github/workflows/deploy.yml` 추가 (qqueue-it의 워크플로를 기준으로 프로젝트 이름만 `cammulator`로 변경)
- [ ] GitHub 저장소 Secrets에 `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` 등록
- [ ] Build command: `npm run build` / Output directory: `dist` / Production branch: `main`
- [ ] 단일 페이지이고 라우팅이 없으므로 SPA 폴백 설정은 필요 없음

## 2. 문서 사이트 (포트폴리오 허브 모노레포)
- 대상 저장소: `D:\dev\workspace\decalin-projects` (`c10f18/decalin-projects`)
- [ ] `apps/_template-web`을 복사해 `apps/cammulator-docs` 생성 (앱 본체는 이 저장소에서 따로 배포)
- [ ] `package.json` name, `astro.config.mjs` site, `wrangler.toml` name 수정
- [ ] 루트 `package.json`에 `build:cammulator-docs` 스크립트 추가
- [ ] 콘텐츠 이식
  - `docs/design.md` 1~3장(요구사항·레이아웃) → `src/content/wiki/`
  - 4~7장(컴포넌트·데이터 모델·프리셋·엔진) → `src/content/architecture.md`
  - 물리 모델과 시각 근사의 구분, 평균 측광 정규화 등 설계 결정 → `src/content/devnote/`
  - 단계별 완료 내용 → `src/content/changelog/`
- [ ] Cloudflare Pages 프로젝트 추가 (저장소는 `decalin-projects`, Build: `pnpm install && pnpm build:cammulator-docs`, Output: `apps/cammulator-docs/dist`)

## 3. 허브 카드 등록
- [ ] `apps/hub/src/data/projects.ts`에 항목 추가: `kind: 'web'`, `url`=앱 주소, `repoUrl`=`https://github.com/c10f18/cammulator`, `infoUrl`/`wikiUrl`/`archUrl`/`devNoteUrl`=문서 사이트 주소
- [ ] 허브 README 프로젝트 표에 한 줄 추가
- [ ] 카드 썸네일: 실사 레이어 에셋으로 교체한 뒤 대표 화면을 캡처해 사용
