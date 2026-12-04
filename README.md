# DotAim

DotAim is a practice platform for timed, exam-style quizzes. It is modelled on the GATE exam:
single-answer, multiple-answer and numerical questions, negative marking, and a question palette
you can drive from the keyboard. After a test you get a full review with explanations, and the
questions you got wrong come back later for revision.

Under the hood it is a set of Spring Boot microservices behind an API gateway, with a Next.js
frontend built as a static site. The frontend can also run on its own, with a complete demo
backend in the browser, so the whole product can be shown without starting a single service.

## What it does

- **Three question types.** MCQ (one right option), MSQ (one or more, all-or-nothing) and NAT
  (type a number; an exact value or a range is accepted). Questions, options and explanations are
  Markdown with KaTeX maths, highlighted code blocks and tables.
- **Real exam conditions.** Optional time limits with a countdown that submits by itself, and
  negative marking (a wrong MCQ costs a third of a mark; MSQ, NAT and skipped questions cost nothing).
- **A review after every test.** Your answer, the right one, a hint and a worked explanation for
  each question.
- **Progress tracking.** A dashboard with a year-long activity grid, a streak, accuracy by category
  and recent attempts.
- **Revision.** Questions you last answered wrong collect in a mistakes list, and any question can
  be bookmarked. Either list becomes a personal practice quiz in one click; answering a question
  correctly takes it off the list.
- **Question bank administration.** Admins search, edit (with a live preview), delete and bulk-import
  questions from JSON or CSV, with a dry run that reports every error before anything is saved.
- **Accounts.** Username and password, or Google and GitHub sign-in. Profiles store study details and
  the preferred theme.
- **Fourteen themes.** Light and dark originals plus popular editor palettes (Dracula, Nord, Tokyo
  Night and others), applied before the first paint, so pages never flash.
- **Demo mode.** The frontend runs without any backend, seeded with sample quizzes and history.

## Architecture

```
Browser (Next.js static site)
   |
   |  HTTPS, Authorization: Bearer <JWT>
   v
API gateway :8765  -- verifies the JWT, adds X-User-* headers, circuit breaker and retry
   |
   |  service discovery through Consul :8500
   +--> auth-service :7999          accounts, JWT, Google/GitHub OAuth      securitydb
   +--> quiz-service :8090          quizzes, scoring, attempts, revision     quizdb
   +--> question-service (dynamic)  question bank, answer keys, admin API    questiondb
   +--> user-data :8095             profiles, bookmarks                      userdb
   +--> api-content-service :8085   Open Trivia DB questions, Redis cache
   +--> notification-service :7900  score emails, consumed from Kafka
```

The browser only ever talks to the gateway. The gateway checks the token and passes the caller's
identity downstream as `X-User-ID`, `X-User-Name`, `X-User-Email` and `X-User-Roles`; services trust
those headers rather than parsing tokens themselves. Each service owns its own PostgreSQL database,
and services call each other through OpenFeign clients resolved by Consul. Submitting a quiz puts a
message on Kafka for the notification service, which turns it into a score email.

Gateway routes: `/auth/**` (public) goes to auth-service, `/quiz/**` to quiz-service, `/question/**`
to question-service, `/trivia/**` to api-content-service and `/user/**` to user-data. Every route
passes through a circuit breaker with a 10-second limit, which answers 503 with a short message when
a service is down or still starting.

The `analytics-service`, `logging-service` and `service-registry` (Eureka) folders are early
scaffolding and are not part of the running system; discovery moved to Consul.

## Repository layout

| Path | Contents |
| --- | --- |
| `api-gateway/` | Spring Cloud Gateway: routing, JWT filter, CORS, Resilience4j |
| `auth-service/` | Registration, login, JWT issuing, OAuth2 with Google and GitHub |
| `quiz-service/` | Quiz creation, scoring and negative marking, attempts, mistakes, practice quizzes |
| `question-service/` | Question bank, answer checking for all three types, admin and import endpoints |
| `user-data/` | Profiles, theme preference, bookmarks |
| `api-content-service/` | Open Trivia DB client with a Redis cache |
| `notification-service/` | Kafka consumer that sends score emails |
| `frontend/` | Next.js 15 frontend (static export) and the demo content in `frontend/demo/` |
| `docker/` | Compose file for Consul, Kafka and Redis |
| `scripts/` | `start-all.ps1` to build and run the stack, `load-demo.ps1` to load demo content |
| `*/schema.sql` | Each service's database schema, with idempotent migrations at the end |

## Tech stack

**Backend:** Java 21, Spring Boot 3.5, Spring Cloud 2025.0 (Gateway, OpenFeign, Consul discovery),
Spring Security with JWT and OAuth2, Spring Data JPA, Resilience4j, Kafka, Redis, PostgreSQL 17.

**Frontend:** Next.js 15 (App Router, static export), React 19, TypeScript, Tailwind CSS v4,
TanStack Query, Zod, react-markdown with KaTeX and Shiki, Playwright for end-to-end tests.

**Infrastructure:** Consul, Kafka 3.8 (KRaft) and Redis 7.2 in Docker; GitHub Actions for CI;
Cloudflare Pages for the static frontend.

## Getting started

### Option 1: the frontend on its own (no backend)

This is the quickest way to see everything. You need Node.js 22.

```powershell
cd frontend
npm install
$env:NEXT_PUBLIC_DATA_SOURCE = "demo"
npm run dev
```

Open http://localhost:3000 and sign in with any username and password. Demo accounts are admins
and start with a few weeks of sample history. Everything is stored in your browser; Profile, then
"Reset demo data", starts over.

### Option 2: the full stack

You need JDK 21, Node.js 22, Docker Desktop and PostgreSQL. The project has been developed on
Windows with PowerShell; the start script is PowerShell.

**1. Configure secrets.** Copy the template and fill it in. No `application.properties` file holds a
secret or a default for one, so a missing value stops that service at startup.

```powershell
Copy-Item .env.example .env
```

| Variable | Used by |
| --- | --- |
| `POSTGRES_USERNAME`, `POSTGRES_PASSWORD` | auth-service, quiz-service, question-service, user-data |
| `JWT_SECRET_KEY` (Base64, at least 32 bytes), `JWT_EXPIRATION` (ms) | auth-service signs tokens, the gateway verifies them; both need the same value |
| `MAIL_USERNAME`, `MAIL_PASSWORD` | notification-service (Gmail: use an app password) |
| `GOOGLE_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET` | auth-service; optional, leave a pair empty to turn that provider off |

**2. Create the databases.** PostgreSQL is expected on `localhost:6543`. Hibernate runs with
`ddl-auto=validate`, so the schemas must exist before the services start.

```sql
CREATE DATABASE securitydb;
CREATE DATABASE quizdb;
CREATE DATABASE questiondb;
CREATE DATABASE userdb;
```

```powershell
psql -h localhost -p 6543 -U postgres -d securitydb -f auth-service/schema.sql
psql -h localhost -p 6543 -U postgres -d quizdb     -f quiz-service/schema.sql
psql -h localhost -p 6543 -U postgres -d questiondb -f question-service/schema.sql
psql -h localhost -p 6543 -U postgres -d userdb     -f user-data/schema.sql
```

The schema files are safe to run again; that is also how an existing database picks up new tables.

**3. Start the backend.**

```powershell
.\scripts\start-all.ps1
```

The script loads `.env`, starts Consul, Kafka and Redis in Docker, builds any service that has no
jar yet, starts the seven services in the background (logs go to `logs/<service>.log`) and waits
until the gateway reports healthy. The other services take about 30 seconds more to show up in
Consul at http://localhost:8500.

- `.\scripts\start-all.ps1 -Build` rebuilds every jar first; `-Only quiz-service,user-data` limits it to some services.
- `.\scripts\start-all.ps1 -Stop` stops the services; the containers keep running.

**4. Start the frontend.**

```powershell
Copy-Item frontend\.env.example frontend\.env.local
npm --prefix frontend install
npm --prefix frontend run dev
```

The site is at http://localhost:3000 and talks to the gateway at http://localhost:8765.

**5. Load the demo content (optional).** `frontend/demo/` has 28 questions covering every question
type and rendering feature, and four quizzes built from them, including a timed one with negative
marking. With an admin account (see below):

```powershell
.\scripts\load-demo.ps1 -Username <admin>
```

The script asks for the password, dry-runs the import, then imports the questions and creates the
quizzes. Running it again skips whatever already exists.

### Making a user an admin

Admin rights come from `ROLE_ADMIN`, which `auth-service/schema.sql` creates. There is no screen for
granting it yet, so run this in `securitydb`:

```sql
INSERT INTO user_role (user_id, role_id)
SELECT u.id, r.id FROM users u, role r
WHERE u.username = '<username>' AND r.role_name = 'ROLE_ADMIN'
ON CONFLICT DO NOTHING;
```

The user then signs out and back in, so the new token carries the role, and the Admin link appears.

## API overview

Every call goes through the gateway at `http://localhost:8765`. Everything except `/auth/**` needs
`Authorization: Bearer <token>`; tokens last as long as `JWT_EXPIRATION`.

| Area | Endpoints |
| --- | --- |
| Accounts | `POST /auth/register`, `POST /auth/login`, `GET /auth/oauth2/{google,github}/auth-url` |
| Quizzes | `GET /quiz/all`, `GET /quiz/get/{id}`, `GET /quiz/get/random`, `POST /quiz/create`, `POST /quiz/submit/{id}`, `GET /quiz/attempts` |
| Revision | `GET /quiz/mistakes`, `POST /quiz/practice`, `GET/POST /user/bookmarks`, `DELETE /user/bookmarks/{questionId}` |
| Questions | `GET /question/categories`, `POST /question/getQuestions`; admin only: `GET /question/all`, `PUT` and `DELETE /question/{id}`, `POST /question/import?dryRun=` |
| Profile | `GET /user/profile`, `PUT /user/profile`, `PUT /user/profile/theme` |
| Trivia | `GET /trivia/get` (Open Trivia DB, cached in Redis for 20 minutes) |

Answers are sent as option numbers (`"2"` for an MCQ, `"1,3"` for an MSQ) or as the number typed for
a NAT question. The submit response carries the score in marks and a review of every answered
question. The exact request and response shapes are the Zod schemas in `frontend/lib/schemas.ts`.

## Frontend

The frontend is a Next.js 15 app built with `output: "export"`, so `npm run build` produces a plain
static site in `frontend/out/`: no server, API routes or edge functions. Pages that depend on an id
read it from the query string (`/play/?quiz=12`), because a static export cannot pre-render unknown
routes.

**Data layer.** Screens never call `fetch`. They use one `DataSource` interface (`lib/data/types.ts`),
and every response is checked against a Zod schema, so a backend change shows up as one clear error.
There are two implementations:

- `lib/data/spring.ts` talks to the gateway.
- `lib/data/demo/` is a complete backend that runs in the browser. It applies the same answer rules,
  scoring and limits as the services and keeps its data in localStorage.

`NEXT_PUBLIC_DATA_SOURCE=demo` fixes a build to demo mode. In a normal build, visitors can choose
"Try the demo" on the sign-in page, and the site offers it on its own when the gateway can't be
reached.

**Main screens.** Quiz catalogue, the player (question palette, keys 1 to 4 to answer, arrow keys to
move, M to mark for review), the result review, dashboard, Revise, quiz creation, profile, quick
trivia, and the admin question bank.

**Design system.** Colours, fonts and corner radii come from 13 CSS variables in `app/globals.css`;
a theme is one block of values for them. The defaults are Exam Hall (printed-paper look, serif
questions) in light mode and Graphite in dark mode. The choice is saved per browser and, when signed
in, to the profile. Adding a theme means adding one block to `globals.css` and one entry to
`lib/themes.ts`.

| Path | Contents |
| --- | --- |
| `app/` | One folder per route, the root layout and `globals.css` |
| `components/` | Shared UI: buttons, panels, header, theme controls, auth guard |
| `features/` | Larger pieces: the player, Markdown rendering, dashboard charts, admin, revision |
| `lib/data/` | The `DataSource` interface and its Spring and demo implementations |
| `lib/schemas.ts` | Zod schemas for every API response |
| `demo/` | Demo questions, quizzes and trivia, shared by demo mode and `load-demo.ps1` |
| `e2e/` | Playwright tests |

## Testing

**Backend.** quiz-service, question-service and user-data have fast unit and `@WebMvcTest` tests that
need no infrastructure: answer checking, scoring, revision, the admin endpoints and bookmarks. Tests
that need the live stack are tagged `integration` and skipped by default.

```bash
cd quiz-service
./mvnw test                                          # unit tests
./mvnw test -Dgroups=integration -DexcludedGroups=none   # needs the running stack and .env
```

On Windows, run the Maven wrapper from Git Bash: `mvnw.cmd` fails when the project path contains a space.

**Frontend.** Type checking, linting and three Playwright suites:

| Suite | Command (in `frontend/`) | What it covers |
| --- | --- | --- |
| mocked | `npm run build`, then `npm run test:e2e` | Sign-up, play, submit, review, timed and negatively marked quizzes, themes and sign-out, with every gateway call stubbed |
| demo | runs with `npm run test:e2e` | The whole site in demo mode with the gateway blocked: scoring, revision, admin, persistence |
| stack | `npm run test:e2e:stack` | The same flows against the real services; needs the stack and the dev server running |

The first run needs `npx playwright install chromium`.

**CI.** GitHub Actions runs on every pull request and every push to `master`: the unit tests of each
service, then `npm ci`, lint, type checking, the production build and the mocked and demo suites.

## Deployment

The frontend deploys to Cloudflare Pages as a static site. In Pages, connect the repository and use:

| Setting | Value |
| --- | --- |
| Root directory | `frontend` |
| Build command | `npm run build` |
| Build output directory | `out` |
| Framework preset | None |
| Environment variables | `NEXT_PUBLIC_DATA_SOURCE=demo`, `NODE_VERSION=22` |

That publishes the demo. To connect a deployed frontend to a real backend instead, set
`NEXT_PUBLIC_DATA_SOURCE=spring` and `NEXT_PUBLIC_API_URL` to the gateway's public address, and add
the site's domain to the gateway's allowed CORS origins (`api-gateway/src/main/resources/application.properties`).

The services build into runnable jars with `./mvnw clean package`. They have so far only been run
locally; see the limitations below before running them anywhere public.

## Troubleshooting

- **A service dies at startup with "Unable to establish loopback connection" (Windows).** Java's
  network wake-up pipe can't create its socket in the default temp folder. The start script passes
  `-Djdk.net.unixdomain.tmpdir=C:/Temp/jdk-uds`; add it yourself when starting a jar by hand.
- **"Could not resolve placeholder" at startup.** A variable is missing from `.env`, or the service was
  started without loading it. Use the start script, or set the variables in your IDE's run configuration.
- **The first request after startup returns 503.** A service has not registered with Consul yet. Wait
  until it shows as passing at http://localhost:8500.
- **quiz-service or question-service never logs "Started".** They log at WARN level; check Consul or
  `/actuator/health` instead.
- **A service won't start with a schema validation error.** Run its `schema.sql` again; new tables and
  columns are added by the migrations at the end of each file.
- **The frontend dev server breaks after `npm run build`.** Both use `frontend/.next/`. Stop the dev
  server before building, then start it again.

## Known limitations

- Time limits are enforced in the browser: the player counts down and submits, but the server does not
  reject a late submission.
- Granting admin rights needs a database insert; there is no admin-management screen yet.
- Score emails are queued and received, but the actual send is switched off in the notification
  service until working Gmail credentials are configured.
- Practice quizzes are kept per user (the newest ten) and do not appear in the catalogue.
- The backend has only been run as a local development setup. Production use would need, at least,
  managed secrets, HTTPS between services, central logging and tracing, and container orchestration.

## Author

Built by [PigeonOfPrison](https://github.com/PigeonOfPrison) as a hands-on project in microservice
architecture and frontend engineering.
