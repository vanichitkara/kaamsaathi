# KaamSaathi — Your Work, Your Voice

**A voice-first job-to-payment ledger for India's independent service professionals.** KaamSaathi is designed for electricians, plumbers, mechanics, AC and appliance repair technicians, and other self-employed workers who manage visits, parts, advances and dues while working on the move.

A worker can describe a completed job in Hindi, Hinglish or English, review the extracted details, choose the right customer using their address or a familiar landmark, confirm charges, and produce a shareable invoice. Payments, balances and follow-up reminders stay linked to each job.

**Round 2 prototype scope:** The end-to-end ledger and manual entry work for service jobs generally. The bundled **no-key voice-text parser is currently optimized for electrical jobs** (fan repairs, wiring, parts and labour); other trades can use the editable draft/manual entry, and broader vocabulary is a future extension. The shipped prototype is not a full voice agent or an automated WhatsApp sender.

## Start here — one command, no secrets

From the project root:

```bash
docker compose up --build
```

Open **http://localhost:3000**, then select **Open app**. Go directly to **http://localhost:3000/app** to open the workspace. The published port is set in `docker-compose.yml` (`${WEB_PORT:-3000}:3000`); you may override `WEB_PORT` if port 3000 is occupied. Docker with Compose is the only runtime prerequisite. The first build pulls public images and dependencies.

**No `.env` file and no API key are required.** The startup path uses a local, rule-based extraction fallback. A fresh database is preloaded with **five fictional customers** and **four fictional invoices** so judges can explore the dashboard immediately.

Data is stored in the persistent Docker volume `kaamsaathi-data`. `docker compose down` preserves it; `docker compose down -v` intentionally deletes the demo ledger and recreates seed data on the next run.

## Install on your phone

Open the production build over HTTPS on your Android or iOS device. On Android, use **Install app** when the browser offers it. In iOS Safari, use **Share → Add to Home Screen**. A phone opening a laptop’s plain HTTP LAN address can use the website, while the PWA install and offline features need a secure origin. For desktop testing, `http://localhost:3000` is a secure-context exception.

After one connected visit, the app shell can reopen offline. **Record job** saves one unconfirmed description in that browser so you can reload and continue later. Clear it with **Clear description**. Extraction, customer matching, invoice confirmation, payments and reminders require a connection to the KaamSaathi server. Confirmed invoices and customer records are kept in SQLite.

## Judge walkthrough (approximately 2 minutes)

1. **Open app → Dashboard → Record job.** Focus the Job description field and dictate with **Wispr Flow** if installed, or click the **Hinglish · fan repair** sample / paste this transcript:

   > Aaj Shiv Mandir ke paas Sharma ji ke ghar fan repair kiya. Labour ₹350, capacitor ₹180, ₹300 advance mila.

   Wispr Flow is a **separate dictation app**, not an embedded SDK or wake-word assistant. The prototype receives text entered into its focused field. All core features remain testable without Wispr Flow installed.

2. **Extract details.** Review customer, service, itemized charges and advance. Two seeded customers are called **Sharma ji**. The Shiv Mandir landmark ranks the matching customer but **never silently selects them**. Remove the landmark and extract again to show how the app handles ambiguity. Select the appropriate customer using the shown address/landmark.
3. **Correct a field.** In **Dictate a correction**, enter `Labour 400 kar do` and apply. Only labour changes; capacitor and advance are preserved. The balance changes from **₹230 to ₹280**. Correct labour back to ₹350 if you want to demonstrate the original balance.
4. **Confirm & create invoice.** This saves the confirmed job, invoice items and advance into SQLite. Open the invoice, print/save it as PDF using the browser print dialog, copy its details or open a **prefilled WhatsApp message** for user-controlled sending.
5. **Create a follow-up.** Choose **Next Friday**, save the reminder, and inspect it in **Reminders**. Open the invoice again, record partial and remaining payments, and show the updated payment status, reminder state and dashboard totals.

Try the Hindi or English sample buttons too. For a plumber or mechanic example, use **Enter details manually** or edit the extracted draft; do not expect the local parser to recognize every trade-specific service or part automatically.

## What is actually implemented

| Capability | Round 2 prototype behavior |
| --- | --- |
| Voice-first entry | Wispr Flow-compatible focused text field; Hindi, Hinglish and English samples; typing and paste fallback |
| No-key extraction | Local parser for common electrical jobs, charges, advances, numeric/selected spoken numbers and Devanagari digits |
| Identity disambiguation | Candidate ranking by customer name, address and landmark; explicit customer choice before saving |
| Corrections & validation | Targeted correction transcript, editable draft fields, confirmation before persistence |
| Invoice | Itemized ledger invoice; browser print/save-as-PDF, copy and WhatsApp prefilled-share link |
| Payments | Advances and subsequent payment entries, outstanding amount and paid/part-paid/unpaid status |
| Reminders | In-app follow-up dates and status, automatically completed when the invoice is fully paid |
| Dashboard | Persisted invoice count, total collections, outstanding balances and active reminders |
| Optional AI | Opt-in OpenAI extraction enhancement when `OPENAI_API_KEY` is supplied; local parser remains available on failure |

**Intentional limits:** Reminders are visible **inside the app**; there is no SMS/WhatsApp notification scheduler. The WhatsApp action opens a draft, not an automatically sent message. PDF output uses the browser's print/save function rather than a separate generated PDF file. There is no wake-word activation, background audio capture, user authentication, multi-tenant synchronization or live payment collection integration. Voice questions such as “Aaj kitni kamai hui?” are part of the product vision; the prototype currently shows business totals through the dashboard rather than a conversational query interface.

## Architecture, dependencies and failure behavior

- **Frontend:** Mobile-first React + TypeScript PWA, dashboard, job entry/review, invoices, payments and reminders.
- **Backend:** Go HTTP API handling extraction, customer search/ranking, validation and transactional ledger updates.
- **Database:** SQLite on a named Docker volume; monetary values are computed as integer paise.
- **Voice:** Wispr Flow may dictate into the focused field when installed. Typed and pasted text are always available. No Wispr Flow API access is assumed.
- **Optional model:** OpenAI can assist extraction when the operator sets `OPENAI_API_KEY` and opts in per transcript. Without a key, or if model access fails or becomes expensive, the local parser and editable workflow remain operational. Do not send real customer data through a public demo.
- **Failures:** Correct mistranscribed names, services or prices in the draft; select from matching customers; never save an unconfirmed identity or amount. The server validates invoice and payment limits before persisting changes. If connectivity fails, retry the operation rather than assuming it succeeded.

Optional settings are documented in `.env.example`. The app starts without copying it. The model name defaults to `gpt-4o-mini` if the optional feature is enabled; model pricing and availability depend on the provider, so no zero-cost claim is made for that path.

## Automated verification

The repository includes Go backend tests, frontend helper tests, a clean Compose smoke test and a GitHub Actions workflow. With Go 1.25, a C compiler, SQLite development headers (SQLite 3.38+) and Node 22+ installed:

```bash
cd web
npm ci
npm test
npm run build
cd ../server
go test -race ./...
```

For the intended one-command reviewer experience, use `docker compose up --build` from the project root. The application serves the UI on port 3000 and exposes `GET /api/health`. `scripts/smoke.mjs` exercises the keyless API flow; GitHub Actions runs it against a fresh Compose project.

## Round 2 submission guide

The organizers request **one submission by November 30, 2026, 11:59 pm**:

1. **Public GitHub repository** containing the original source, this README, `docker-compose.yml`, `.env.example` and a working app on the published port without secrets. This project contains substantially more than 300 lines of authored application code.
2. **YouTube demo (public or unlisted, ≤3 minutes)** demonstrating the real working prototype. A proposed narration/shot list is in [`docs/DEMO_VIDEO_SCRIPT.md`](docs/DEMO_VIDEO_SCRIPT.md).
3. **PDF pitch deck**, with the important points written as selectable/readable text: problem and solution; target users and potential market; dependencies and cost/outage fallback; first-user launch and growth plan. Draft slide copy is in [`docs/PITCH_DECK_COPY.md`](docs/PITCH_DECK_COPY.md). **The Markdown file is not the submitted PDF**; export the final slide deck to PDF.
4. **Optional live deployment URL** for a small bonus. Localhost is not a public live link; include a URL only if the hosted build actually works.

**Before submission:** push this folder to a **public** GitHub repository, verify a clean `docker compose up --build`, record/upload the video, create/export the PDF and test any optional public demo URL. This archive does not establish that those external submissions have happened.

## API overview

| Endpoint | Operation |
| --- | --- |
| `GET /api/health` | Server status, optional-model availability and India-local date |
| `POST /api/extract` | Parse transcript / apply correction to draft |
| `POST /api/match` | Re-rank matching customers after draft edits |
| `GET /api/jobs`, `GET /api/jobs/{id}` | View invoices |
| `POST /api/jobs` | Confirm draft and issue invoice |
| `POST /api/jobs/{id}/payments` | Record a payment |
| `GET /api/reminders`, `POST /api/jobs/{id}/reminders` | View/create follow-ups |
| `POST /api/reminders/{id}/complete` | Mark a reminder completed |

KaamSaathi is a **hackathon prototype**, not an accounting or tax-compliance product. Seeded customer records are fictional.
