# Cammulator

ISO·셔터 스피드·조리개·화이트밸런스를 직접 조작하며 결과 이미지가 어떻게, 왜 바뀌는지 배우는 카메라 작동 원리 시뮬레이터.

- 설계 문서: [docs/design.md](docs/design.md)
- 스택: React · TypeScript · Vite · Tailwind CSS · Zustand · Canvas(Web Worker)

## 현재 상태 (MVP)

- 카메라 설정 6종(ISO, 셔터, 조리개, WB, Tint, 노출 보정) 슬라이더와 설정별 설명
- 촬영 환경 프리셋 8종: 아침, 한낮, 저녁, 흐린 날, 맑은 날, 백열등, 주광등, 형광등
- 이미지 시뮬레이션: 노출, 센서 노이즈, 피사계 심도, 모션 블러, 광원 색과 화이트밸런스
- 노출계, Before/After 비교(전환·분할), 노출·심도·잔상 정보 패널

> ⚠️ **임시 장면**: 장면 8종은 코드로 그린 임시 레이어입니다. 실사 레이어 에셋으로 교체하는 방법은
> 설계 문서 8장에 있습니다.

결과 이미지는 시뮬레이션입니다. 어떤 효과가 물리 모델이고 어떤 효과가 시각 근사인지는 화면의
"모델 구분"과 설계 문서 7.3장에 정리했습니다.

## 개발

```bash
npm install
npm run dev     # 개발 서버
npm test        # 단위 테스트
npm run build   # 타입체크 + 프로덕션 빌드 (dist/)
```

## 배포 구조

앱(이 저장소)은 Cloudflare Pages로 단독 배포하고, 위키·아키텍처·개발노트는 포트폴리오 허브
모노레포(`decalin-projects`)의 별도 문서 사이트에서 제공합니다. 남은 작업은
[docs/TODO-deploy.md](docs/TODO-deploy.md)에 정리했습니다.
