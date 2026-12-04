# DotAim: quiz platform on Spring Boot microservices

A comprehensive quiz platform built using Spring Boot microservices architecture with service discovery, API gateway, and distributed system patterns.

## 🏗️ Architecture Overview

This project implements a microservices-based quiz application with the following key components:

### Core Services
- **Service Registry** (Port 8761) - Netflix Eureka Server for service discovery
- **API Gateway** (Port 8765) - Spring Cloud Gateway with routing, resilience patterns, and authentication
- **Auth Service** (Port 7999) - Authentication and authorization with JWT and OAuth2
- **Quiz Service** (Port 8090) - Quiz management and operations
- **Question Service** - Question bank management
- **API Content Service** (Port 8085) - Content delivery with Redis caching
- **Notification Service** (Port 7900) - Email notifications via Kafka
- **Analytics Service** - Analytics and reporting
- **Logging Service** - Centralized logging
- **User Data Service** - User profile and data management

## 🚀 Technology Stack

### Core Technologies
- **Java 21** - Primary programming language
- **Spring Boot 3.5.x** - Application framework
- **Spring Cloud 2025.0.0** - Microservices infrastructure
- **Maven** - Build and dependency management

### Service Discovery & Communication
- **Netflix Eureka** - Service registry (legacy, commented in most services)
- **Consul** - Current service discovery solution
- **OpenFeign** - Declarative REST client for inter-service communication

### API Gateway & Resilience
- **Spring Cloud Gateway** - API gateway with WebFlux
- **Resilience4j** - Circuit breaker, retry, time limiter, and bulkhead patterns

### Data & Caching
- **PostgreSQL** - Primary database for Quiz, Question, and Auth services
- **Redis** - Caching layer for API content service
- **Spring Data JPA** - Data persistence layer

### Messaging & Events
- **Apache Kafka** - Event-driven messaging for notifications

### Security
- **Spring Security** - Authentication and authorization
- **JWT** - Token-based authentication
- **OAuth2** - Social login (Google & GitHub)

### Monitoring & Observability
- **Spring Actuator** - Application metrics and health checks
- **Prometheus** - Metrics collection
- **Consul Health Checks** - Service health monitoring

## 📋 Prerequisites

Before running this application, ensure you have the following installed:

- **Java Development Kit (JDK) 21** or higher
- **Maven 3.8+**
- **Docker** (for running infrastructure services)
- **PostgreSQL** (or use Docker)
- **Redis** (or use Docker)
- **Apache Kafka** (or use Docker)
- **Consul** (or use Docker)

## 🔧 Configuration

### Secrets and environment variables

No `application.properties` file holds a secret or a default for one: they all read
`${ENV_VAR}` references. Put the values in a `.env` file in the repository root
(git-ignored); `scripts/start-all.ps1` loads it into every service.

```powershell
Copy-Item .env.example .env   # then fill in the values
```

| Variable | Used by |
|----------|---------|
| `POSTGRES_USERNAME`, `POSTGRES_PASSWORD` | auth-service, quiz-service, question-service, user-data |
| `JWT_SECRET_KEY` (Base64, ≥ 32 bytes), `JWT_EXPIRATION` (ms) | auth-service signs, api-gateway verifies: same value for both |
| `MAIL_USERNAME`, `MAIL_PASSWORD` (Gmail app password) | notification-service |
| `GOOGLE_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET` | auth-service OAuth (optional; leave empty to skip a provider) |

Running a service from an IDE instead? Set the same variables in its run configuration.
(auth-service also falls back to reading the root `.env` itself.)

### Database setup

PostgreSQL runs natively on `localhost:6543`. Create the databases once, then apply each
schema (Hibernate runs with `ddl-auto=validate`, so a missing table stops the service):

```sql
CREATE DATABASE securitydb;  -- auth-service
CREATE DATABASE quizdb;      -- quiz-service
CREATE DATABASE questiondb;  -- question-service
CREATE DATABASE userdb;      -- user-data
```

```powershell
psql -h localhost -p 6543 -U postgres -d securitydb -f auth-service/schema.sql
psql -h localhost -p 6543 -U postgres -d quizdb     -f quiz-service/schema.sql
psql -h localhost -p 6543 -U postgres -d questiondb -f question-service/schema.sql
psql -h localhost -p 6543 -U postgres -d userdb     -f user-data/schema.sql
```

## 🏃 Running the stack locally

Prerequisites: JDK 21, Docker Desktop running, PostgreSQL on port 6543, a filled-in `.env`.

```powershell
.\scripts\start-all.ps1
```

The script:

1. loads `.env` into its environment (empty values are skipped);
2. starts Consul, Kafka and Redis: `docker start` if the containers exist, otherwise
   `docker compose -f docker/infra-compose.yaml up -d`;
3. builds any service whose jar is missing (`-Build` rebuilds all);
4. starts api-gateway, auth-service, question-service, quiz-service, api-content-service,
   notification-service and user-data in the background with
   `-Djdk.net.unixdomain.tmpdir=C:/Temp/jdk-uds`, logging to `logs/<service>.log`;
5. waits for `http://localhost:8765/actuator/health` to report `UP`.

Other services take ~30 s more to appear in Consul (http://localhost:8500). Stop them with
`.\scripts\start-all.ps1 -Stop` (the containers keep running). After changing code, stop,
then start with `-Build`.

Frontend: `npm --prefix frontend run dev` → http://localhost:3000.

> **Windows:** without `-Djdk.net.unixdomain.tmpdir`, Spring services can die at startup with
> "Unable to establish loopback connection". The script sets it; add it yourself when running a
> jar by hand: `java -Djdk.net.unixdomain.tmpdir=C:/Temp/jdk-uds -jar target/<service>-0.0.1-SNAPSHOT.jar`.

## 📡 Service Endpoints

| Service | Port | Description | Health Check |
|---------|------|-------------|--------------|
| Service Registry | 8761 | Eureka Dashboard | http://localhost:8761 |
| API Gateway | 8765 | Main entry point | http://localhost:8765/actuator/health |
| Auth Service | 7999 | Authentication | http://localhost:7999/actuator/health |
| Quiz Service | 8090 | Quiz operations | http://localhost:8090/actuator/health |
| Question Service | - | Question management | - |
| API Content Service | 8085 | Content delivery | http://localhost:8085/actuator/health |
| Notification Service | 7900 | Email notifications | - |
| Consul UI | 8500 | Service discovery | http://localhost:8500 |

## 🔒 Authentication

### JWT Authentication
The API Gateway validates JWT tokens for secured endpoints.

**Token Header:**
```
Authorization: Bearer <your_jwt_token>
```

### OAuth2 Social Login
Supported providers:
- **Google**: Redirect to `http://localhost:7999/auth/oauth2/google/callback`
- **GitHub**: Redirect to `http://localhost:7999/auth/oauth2/github/callback`

### Admin (question bank)
Admins manage questions at `/admin` in the frontend: search and filter, edit with a live
preview, delete, and import JSON or CSV with a dry-run check (all-or-nothing). The API is
`GET /question/all`, `PUT` and `DELETE /question/{id}`, and `POST /question/import?dryRun=`;
question-service answers 403 unless the gateway's `X-User-Roles` holds `ROLE_ADMIN`.

There is no UI to grant the role. Run `auth-service/schema.sql` once (it adds `ROLE_ADMIN`),
then in `securitydb`:

```sql
INSERT INTO user_role (user_id, role_id)
SELECT u.id, r.id FROM users u, role r
WHERE u.username = '<username>' AND r.role_name = 'ROLE_ADMIN'
ON CONFLICT DO NOTHING;
```

The user then signs out and in again, so the new token carries the role and the Admin link appears.

### Demo content
`frontend/demo/questions.json` holds 28 questions in four `Demo: ...` categories:
MCQ, MSQ and NAT (exact and range answers, a negative one), KaTeX, code in five languages,
Markdown tables and quotes, hints and explanations. Load it, plus four demo quizzes (one with
a time limit and negative marking), with an admin account:

```powershell
.\scripts\load-demo.ps1 -Username <admin>
```

It is safe to run again. `frontend/demo/sample.csv` is a three-row example of the CSV import format.
The same files (plus `quizzes.json` and `trivia.json`) seed the frontend's demo mode, below.

### Demo mode (no backend)
The frontend can run with no Spring services at all. In demo mode a complete backend runs in the
browser (`frontend/lib/data/demo/`): sign-in with any username and password (every demo account is
an admin), the four demo quizzes, scoring with the same rules as the services, a few weeks of sample
history per new account, Revise, bookmarks and the admin screen. Data lives in the browser's
localStorage; Profile → "Reset demo data" starts over.

- **Fixed at build time:** `NEXT_PUBLIC_DATA_SOURCE=demo npm run build` makes a site that only runs
  in demo mode (use this for static hosting).
- **Per browser:** in a normal build, the sign-in page offers "Try the demo", and when the gateway
  can't be reached a notice offers it too. Profile → "Use the real backend" switches back.

### Deploying the demo to Cloudflare Pages
Pages → Create → Connect to Git → this repository, with these build settings:

| Setting | Value |
| --- | --- |
| Production branch | the branch to publish (e.g. `master` once this work is merged) |
| Framework preset | None |
| Root directory | `frontend` |
| Build command | `npm run build` |
| Build output directory | `out` |
| Environment variables | `NEXT_PUBLIC_DATA_SOURCE` = `demo`, `NODE_VERSION` = `22` |

The site is fully static (`output: "export"`, `trailingSlash: true`), so no Worker or Function
runs. To point a deployed build at a real gateway instead, set `NEXT_PUBLIC_DATA_SOURCE=spring` and
`NEXT_PUBLIC_API_URL` to the gateway's public URL, and add the Pages domain to the gateway's
allowed CORS origins.

### Revision
The Revise page (`/revise`) lists the questions a user last answered wrong (`GET /quiz/mistakes`)
and the ones they bookmarked (`/user/bookmarks`), and turns either list into a personal, untimed
practice quiz (`POST /quiz/practice`, hidden from the quiz catalogue). An existing database needs
the migrations at the end of `quiz-service/schema.sql` (`quiz_attempt_item`, `quiz.owner_id`) and
`user-data/schema.sql` (`bookmark`); both are safe to re-run.

## 🛡️ Resilience Patterns

The API Gateway implements the following resilience patterns using Resilience4j:

### Circuit Breaker
- Sliding window size: 10 calls
- Minimum calls: 5
- Failure rate threshold: 50%
- Wait duration in open state: 5s

### Retry
- Max attempts: 3
- Wait duration: 2s

### Time Limiter
- Timeout duration: 2s

### Bulkhead
- Max concurrent calls: 5

## 📊 Monitoring

### Health Checks
All services expose health endpoints via Spring Actuator:
```
http://localhost:<service-port>/actuator/health
```

### Prometheus Metrics
The API Gateway exposes Prometheus metrics:
```
http://localhost:8765/actuator/prometheus
```

### Consul Monitoring
Monitor service health and registration in Consul UI:
```
http://localhost:8500
```

## 🔄 CORS Configuration

The API Gateway is configured to accept requests from:
- `http://localhost:5173` (Vite development server)
- `http://localhost:3000` (React development server)

Allowed methods: `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS`

## 🗄️ Database Migrations

Each service uses Hibernate with DDL mode set to `validate`. Make sure to:
1. Create the database schemas manually
2. Run migration scripts (if available) before starting services
3. Ensure database credentials are correctly configured

## 📧 Email Configuration

The Notification Service uses Gmail SMTP (`smtp.gmail.com:587`, STARTTLS) with
`MAIL_USERNAME` / `MAIL_PASSWORD` from `.env`. Use a Gmail app password, never the account password.

## 🧪 Testing

**Backend unit tests** (no infrastructure needed): `@WebMvcTest` controller tests for quiz-service,
question-service and user-data.

```bash
cd quiz-service && ./mvnw test    # Git Bash; mvnw.cmd fails when the path contains a space
```

**Integration tests**: every `@SpringBootTest` is tagged `@Tag("integration")` and excluded by default
(`<excludedGroups>` in each pom), because it needs the live stack and the `.env` variables. Run them with:

```bash
./mvnw test -Dgroups=integration -DexcludedGroups=none
```

**Frontend end-to-end tests** (Playwright, in `frontend/e2e/`), one set of flows in two suites:
sign-up → play → submit → result → dashboard, theme switching, and sign-out.

| Suite | Command (in `frontend/`) | Needs |
|-------|---------------------------|-------|
| mocked | `npm run build`, then `npm run test:e2e` | Nothing else: serves `out/` on :3100 and stubs every gateway call |
| stack | `npm run test:e2e:stack` | The Spring stack (`scripts/start-all.ps1`), the dev server on :3000 (or `E2E_BASE_URL`), at least one quiz, and `psql` on PATH for cleanup |

The stack suite signs up one throwaway `e2e_*` account per run and its teardown deletes it (attempts,
profile, roles, user). First time only: `npx playwright install chromium`.

**CI** (`.github/workflows/ci.yml`) runs on every pull request: `mvnw -B test` per service, and for the
frontend `npm ci`, lint, `tsc --noEmit`, `build` and the mocked Playwright suite.

## 📦 Building for Production

### Create JAR files

```bash
cd <service-directory>
./mvnw clean package
```

The JAR file will be created in the `target/` directory.

### Running JAR files

```bash
java -jar target/<service-name>-0.0.1-SNAPSHOT.jar
```

## 🐛 Troubleshooting

### Service not registering with Consul
- Ensure Consul is running: `docker ps | grep consul`
- Check service health endpoint is accessible
- Verify `spring.cloud.consul.discovery.health-check-path=/actuator/health` is configured

### Database connection errors
- Verify PostgreSQL is running and accessible
- Check environment variables are set correctly
- Ensure databases are created

### Kafka connection issues
- Verify Kafka container is running: `docker ps | grep kafka`
- Check Kafka is listening on port 9092: `netstat -an | grep 9092`

### OAuth2 authentication failures
- Verify OAuth2 credentials in environment variables
- Check redirect URIs match the configuration in Google/GitHub console
- Ensure `http://localhost:7999` is in allowed origins

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is part of a learning exercise for microservices architecture.

## 👤 Author

**PigeonOfPrison**
- GitHub: [@PigeonOfPrison](https://github.com/PigeonOfPrison)

## 🙏 Acknowledgments

- Spring Cloud documentation and community
- Netflix OSS for Eureka
- HashiCorp for Consul
- All open-source contributors

---

**Note**: This is a development setup. For production deployment, consider:
- Using environment-specific configuration files
- Implementing centralized configuration management (Spring Cloud Config)
- Setting up proper logging aggregation (ELK stack)
- Implementing distributed tracing (Zipkin/Jaeger)
- Using container orchestration (Kubernetes/Docker Swarm)
- Setting up CI/CD pipelines
- Implementing proper secret management (Vault)
