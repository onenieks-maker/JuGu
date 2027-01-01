# JuGu Racing 3D — 드라이버 에셋 출처 (v2.0 · 2027-01-01)

- `luna.webp` · `kairo.webp` · `rei.webp` · `bruno.webp` · `mika.webp` (480×640, 투명 배경 WebP q86)
  — 사용자가 제공한 오리지널 5인 레이싱 크루 컨셉 레퍼런스 이미지에서 상반신을 분리(알파 누끼)한 버스트 포트레이트.
  차고 카드·스테이지 카드·HUD 칩용(다크 그라디언트 배경 위 표시).
- `stand/luna.webp` · `stand/kairo.webp` · `stand/rei.webp` · `stand/bruno.webp` · `stand/mika.webp`
  (435~515 × 1314~1445, 투명 배경 WebP q86) — 같은 레퍼런스에서 배경 그라디언트·바닥선·그림자를 제거하고
  닫힌 배경 주머니(팔-몸통·머리카락 사이)까지 제거, 외곽 1~2px 색상 디컨태미네이션으로 흰 테두리 없이 분리한
  **고해상도 전신 스탠딩 일러스트**(1.38× Lanczos 업스케일 + 언샤프 마스크). 3D 쇼룸 빌보드 전용.
- `garage-banner.webp` (1280×720) · `showroom-hero.webp` (900×384)
  — 같은 레퍼런스(하이테크 개러지의 미래형 하이퍼카)를 로딩 배너·2D 폴백 배경용으로 최적화한 로컬 에셋.
- 외부 IP 명칭·로고 없이 오리지널 캐릭터(루나·카이로·레이·볼트·미카)로 재해석. 모든 이미지는 저장소 내 상대경로
  로컬 파일이며 외부 CDN 요청이 없다. 생성 스크립트: `work/jugu_racing_hq_20270101/assets/build_driver_assets.py`(작업 기록).
