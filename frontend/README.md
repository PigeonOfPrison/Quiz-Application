# DotAim frontend

Next.js (App Router) + TypeScript, built as a **static export** (`output: "export"`) so it can be served by Cloudflare Pages without any Worker.

## Run

```bash
cp .env.example .env.local   # API gateway URL + data source
npm install
npm run dev                  # http://localhost:3000 (allowed by the gateway's CORS)
npm run build                # writes the static site to out/
```

The Spring backend must be running behind the gateway on `http://localhost:8765`, unless you use
demo mode: `NEXT_PUBLIC_DATA_SOURCE=demo`, or "Try the demo" on the sign-in page (see the root README).

## Layout

| Path | What |
| --- | --- |
| `app/` | Routes. Runtime ids use query params (`/play/?quiz=12`) because a static export can't pre-render unknown ids. |
| `app/globals.css` | Design tokens. Exam Hall (light) and Blueprint (dark). Restyle here only. |
| `components/ui.tsx` | Buttons, panels, fields. Token classes only. |
| `lib/data/` | `DataSource` interface, `spring.ts` adapter and `demo/` (in-browser backend). Screens never call `fetch`. |
| `demo/` | Demo questions, quizzes and trivia: demo mode's seed, and what `scripts/load-demo.ps1` imports. |
| `lib/schemas.ts` | Zod schemas for every gateway response. |
| `features/` | Player, result store, dashboard activity grid. |
