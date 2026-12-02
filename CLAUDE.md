# Quiz platform: notes for new sessions

**Read first:** the design & handoff doc, https://claude.ai/artifact/1CCkyfm9ihXKs6wLh86FKs
(status, architecture, run guide, API reference, design system, known issues, and the
backlog B1–B8 with a brief per task). It's a Claude Doc: read it with the docs tools,
not a web fetch. When you finish a task, update its Status column and the Status /
Known issues sections there.

If the doc can't be read, everything below is enough to start.

## Layout

- Spring Boot 3.5 / Java 21 services, one folder each: `api-gateway` (8765), `auth-service` (7999),
  `quiz-service` (8090), `question-service`, `api-content-service` (8085), `user-data` (8095),
  `notification-service` (7900). Consul discovery; the gateway routes `/auth /quiz /question /trivia /user`.
- `frontend/`: Next.js 15 App Router + TypeScript, **static export** (`output: "export"`), Tailwind v4,
  TanStack Query, Zod. It talks only to the gateway through `lib/data/` (the `DataSource` interface).
- Postgres 17 runs natively on port 6543 (DBs `securitydb`, `quizdb`, `questiondb`, `userdb`).
  Consul, Kafka and Redis run in Docker (`docker start consul kafka redis`).
- Schemas live in `<service>/schema.sql`; Hibernate is `ddl-auto=validate`, so apply SQL changes yourself.

## Gotchas

- Start Spring jars with `-Djdk.net.unixdomain.tmpdir=C:/Temp/jdk-uds`, or they die with
  "Unable to establish loopback connection" on this Windows machine.
- `user-data` reads its DB password only from the `POSTGRES_PASSWORD` env var.
- Restart `npm run dev` after editing `frontend/app/layout.tsx` (Turbopack misses it). Stop the dev
  server before `npm run build`: both use `frontend/.next/`.
- quiz-service and question-service log at WARN, so check Consul or `/actuator/health`, not "Started".

## Rules

- **Secrets:** several `application.properties` files hold real passwords. Never commit them, never
  echo them into chat, URLs or external services. Backlog B1 (move to env vars) comes before any commit.
- Work on a feature branch; commit or push only when the owner asks.
- A response-shape change updates the Java DTO, `frontend/lib/schemas.ts`, the `DataSource` method and
  the doc's API table together.
- Frontend design rules: colours, fonts and radii come only from tokens in `frontend/app/globals.css`;
  every clickable element gets the `interactive` class; text links use `link`. Screens must work in all
  14 themes (defaults: Exam Hall light, Graphite dark).
- Verify for real: `./mvnw -q -o test-compile` for each changed service; `npx tsc --noEmit`,
  `npm run lint` and `npm run build` for the frontend; then exercise the change through the gateway and
  in a browser (one light and one dark theme). Say what you could not check.
- Test data: throwaway `e2e_*` accounts with generated passwords; delete them afterwards (`users` +
  `user_role`, plus their `quiz_attempt` / `user_profile` rows). Never touch the owner's accounts.
