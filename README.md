# 연구 데이터 흐름도 공동 작성 웹서비스

5년짜리 연구과제 기획 단계에서 팀원들이 **공통 플랫폼 위의 연구주제·데이터·흐름**을 실시간으로 함께 작성·검토할 수 있는 웹 기반 흐름도 협업 도구입니다.

## 주요 기능 (MVP 1~9 구현 완료)
1. **캔버스 편집**: React Flow(`@xyflow/react`) 기반 노드 드래그 추가, 이동, 리사이즈(플랫폼 영역), 연결, 삭제, 줌/팬, 그리드 스냅, `elkjs` 좌→우 자동 레이어 배치.
2. **실시간 공동 편집**: Yjs CRDT + WebSocket 서버 통합. 다른 사용자의 실시간 커서와 선택 노드가 표시되며 새로고침·서버 재시작 후에도 상태가 영속화됩니다.
3. **속성 패널**: 이름, 데이터 유형, 담당자(복수), 소속 연구주제, 연차 범위(1~5차년도), 상태, 보안등급, 규모/형식, 설명, 태그 및 엣지(설명/주기/시작 연차/비고) 편집.
4. **연차 탭(전체 / 1~5차년도)**: 선택한 연차에 활성인 노드·흐름만 강조하고 나머지는 흐리게 표시.
5. **필터 및 상·하류 하이라이트**: 담당자·연구주제·데이터 유형 필터 지원. 노드 선택 시 상류(upstream) 및 하류(downstream) 경로 전체 강조.
6. **스레드 댓글**: 노드/엣지별 스레드형 답글, `@멘션` 자동완성, 해결 처리.
7. **버전 관리**: 스냅샷 저장, 버전 간 추가/수정/삭제 비교(diff), 원클릭 복원(전체 접속자 즉시 반영).
8. **내보내기**: PNG, SVG, PDF 이미지 + Excel(`.xlsx`, 노드/흐름/연차별 요약 3시트) + JSON.
9. **로그인 및 권한(RBAC)**: 이메일/비밀번호 로그인(JWT), 프로젝트 단위 역할(`소유자 / 편집자 / 댓글러 / 뷰어`).
10. **보너스 포함**: 관리자 데이터 유형 추가/수정 UI, 검증 경고(고아 노드, 사용처 없는 도출 데이터, 출처 없는 사용 데이터, 연차 역전).

---

## 기본 시연 계정 (시드 데이터 자동 생성)

서버 첫 실행 시 샘플 프로젝트(**정밀의료 AI 데이터 플랫폼 구축 — 연구주제 4개, 데이터 15개 이상, 5개년**)와 아래 계정이 자동 생성됩니다.

| 역할 | 이메일 | 비밀번호 |
|---|---|---|
| 과제책임자 (`OWNER`) | `pm@research.kr` | `password123` |
| 주제1 담당 (`EDITOR`) | `lee@research.kr` | `password123` |
| 주제2 담당 (`EDITOR`) | `park@research.kr` | `password123` |
| 외부 자문 (`COMMENTER`) | `advisor@research.kr` | `password123` |

---

## 1. 로컬 실행 방법

Node.js 22 이상 권장(로컬 개발 시 내장 SQLite를 자동 사용하므로 PostgreSQL 설치 없이 바로 실행됩니다).

```bash
# 1) 의존성 설치
npm install

# 2) 공용 패키지 빌드
npm --workspace=@timeline/shared run build

# 3) 백엔드(4000) + 프론트엔드(5173) 동시 실행
npm run dev
```

브라우저에서 `http://localhost:5173` 접속 → 시연 계정 버튼으로 로그인하세요.
- 두 개의 브라우저 창(또는 시크릿 창)에서 각각 다른 계정으로 열면 실시간 커서·편집 동기화를 바로 확인할 수 있습니다.

샘플 데이터를 초기 상태로 되돌리고 싶다면:
```bash
npm run seed
```

---

## 2. Docker Compose 배포 (PostgreSQL 포함)

기관 내부 서버(온프레미스)나 클라우드에서 한 번에 실행할 수 있습니다.

```bash
cp .env.example .env
# .env 파일의 JWT_SECRET, POSTGRES_PASSWORD 등을 운영 값으로 변경하세요.

docker compose up -d --build
```

- 웹 서비스: `http://localhost:8080`
- 백엔드 API / WS: `http://localhost:4000` (Nginx가 `/api/`, `/ws/`를 자동 프록시)
- PostgreSQL 데이터는 Docker 볼륨 `pgdata`에 영구 저장됩니다.

---

## 3. 사용자 추가 및 권한 부여

1. **회원가입**: 로그인 화면의 `회원가입` 탭에서 새 연구팀원 계정을 생성합니다.
2. **프로젝트 초대**: 과제책임자(`OWNER`)로 로그인 → 프로젝트 에디터 상단의 **`공유`** 버튼 클릭 → 이메일 입력 및 역할(`소유자 / 편집자 / 댓글러 / 뷰어`) 선택 후 **`초대`**.
3. **API로 직접 추가** (운영 스크립트용):
   ```bash
   curl -X POST http://localhost:4000/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{"name":"홍길동","email":"hong@research.kr","password":"StrongPassword!"}'
   ```

---

## 4. 환경 변수 (`.env`)

| 변수 | 기본값 | 설명 |
|---|---|---|
| `PORT` | `4000` | 백엔드 HTTP/WebSocket 포트 |
| `JWT_SECRET` | 개발용 기본값 | 운영 환경에서는 반드시 긴 랜덤 문자열로 변경 |
| `DATABASE_URL` | (미설정) | 미설정 시 로컬 SQLite(`backend/data/timeline_data.sqlite`), `postgresql://...` 설정 시 PostgreSQL 사용 |
| `CORS_ORIGIN` | `http://localhost:5173` | 허용할 프론트엔드 Origin |
