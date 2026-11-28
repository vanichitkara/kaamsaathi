# KaamSaathi — Round 2 pitch deck copy

**Working draft for a text-forward slide deck. Export the finished presentation to PDF.** Numbers below are targets or illustrative assumptions, not verified traction or a census-based market-size estimate. Replace placeholders with verified information before presenting them as facts.

## Slide 1 — KaamSaathi: Your Work, Your Voice

**Kaam pe dhyaan do, hisaab hum sambhalenge.**

A voice-first job-to-payment ledger for India's independent service professionals: electricians, plumbers, mechanics, AC and appliance repair technicians, and similar self-employed workers.

**Working Round 2 prototype:** Spoken/dictated job note → customer verification → reviewed invoice → payment tracking → reminder → dashboard.

## Slide 2 — Problem & solution

**Problem:** Workers juggle customer visits, materials, labour charges, advances and follow-ups using memory, diaries or scattered messages. Manual entry takes time and similar customer names create mistakes.

**Solution:** KaamSaathi converts a Hindi/Hinglish/English job description into a structured draft, asks the user to resolve customer identity from locality or landmark, and saves charges only after explicit review. The confirmed job becomes a shareable invoice with payment history and follow-ups.

**Example:** “Shiv Mandir ke paas Sharma ji ka fan repair kiya. Labour ₹350, capacitor ₹180, ₹300 advance mila.” The resulting invoice is ₹530 total, ₹300 paid, ₹230 due. The worker selects the correct Sharma ji before saving.

## Slide 3 — Who benefits, and the size of the opportunity

**Primary users:** Independent, mobile service professionals with no back-office staff, particularly in Indian urban and semi-urban markets. Secondary beneficiaries are customers receiving clearer bills and follow-up messages.

**Starting geography:** Delhi-NCR, with technician networks and repair clusters as initial acquisition channels.

**Illustrative scale, not current traction:** Pilot with **100 workers**; target **10,000 workers** in an initial regional expansion. At an *assumed* 3–8 jobs per active worker each day, 10,000 active workers could record roughly **30,000–80,000 daily job interactions**. These are planning scenarios, **not a verified addressable-market count**. For a formal TAM slide, add sourced workforce data and a clearly explained inclusion calculation.

**Proposed pilot metrics:** job-entry time versus manual logging; accurate confirmed records; outstanding-payment follow-up completion; weekly active workers. Targets can include **60% less entry time**, **95% confirmed-record accuracy**, and **70% of pilot participants active ≥3 days/week by weeks 7–8**; these have not yet been measured.

## Slide 4 — The working prototype

- Installable mobile-first PWA with a dashboard, invoice history and payment status. A job description can be captured offline after the first visit and extracted when the device reconnects.
- Dictation via separately installed Wispr Flow into a focused input, plus typed/pasted fallback.
- Local parser optimized for electrical repair transcripts, with Hindi/Hinglish/English samples and editable drafts.
- Two seeded Sharma ji customers; customer matching uses addresses/landmarks, not surname alone.
- Manual correction, confirmation, SQLite transaction persistence and itemized printable invoice.
- Partial/full payment entries, in-app reminders, WhatsApp **draft** sharing.

**Truthful scope:** Other trade types can be entered through manual/editable fields today; automatic extraction for plumbing, auto repair and more is a planned expansion. No automatic WhatsApp delivery or Siri-style wake word is implemented.

## Slide 5 — Dependencies, costs & resilience

**Core stack:** React + TypeScript frontend; Go HTTP service; SQLite; Docker Compose. One-command startup: `docker compose up --build`, UI on port 3000. **No secrets required.**

**Voice dependency:** Wispr Flow, when installed by a user, types dictated speech into KaamSaathi; the app does not depend on a proprietary Wispr API or permanent microphone connection. If it is unavailable or noisy, workers can edit/paste/type or use manual entry.

**Optional AI dependency:** Opt-in OpenAI extraction, configured through an API key. Model requests may incur usage costs or fail. The deterministic local parser, confirmation flow, database, invoices, payments and reminders continue without it. Model capabilities and prices may change.

**Other dependencies:** WhatsApp sharing opens a prefilled message under user control; it is not an outbound messaging API. PDF invoices use browser print/save. Reminders appear in-app; no paid notification infrastructure is required.

**Main trust risk:** A mistaken customer match or amount. Mitigation: address/landmark confirmation, editable draft, and explicit save approval.

## Slide 6 — Launch and growth

**Phase 1: Observe & pilot.** Recruit 20–30 technicians through local repair markets, electrician/plumber associations and referrals in Delhi-NCR. Watch real job-entry sessions, including mixed-language speech and background noise.

**Phase 2: Validate.** Expand to a **100-worker, eight-week pilot**. Compare entry speed against notebooks/WhatsApp, track successful invoice creation, correction frequency, repeat use and payment follow-up completion. These figures are plans, not completed milestones.

**Phase 3: Expand trade coverage.** Add multilingual extraction examples for plumbing, appliance service and mechanics; optimize for low-connectivity workflows and improve customer aliases/landmark dictionaries based on consented pilot feedback.

**Distribution:** Technician referrals, repair-part retailers, neighborhood service networks and short WhatsApp demonstration videos. Emphasize immediate utility: “Ek line bolo, bill aur baki hisaab ready.”

**Closing line:** KaamSaathi lets people spend less time managing paperwork and more time doing paid work.

---

## Submission fields to fill before export

- Public GitHub URL: [ADD AFTER PUSH]
- Demo video URL (YouTube public/unlisted, ≤3 minutes): [ADD AFTER UPLOAD]
- Optional live URL: [ONLY IF TESTED AND PUBLICLY ACCESSIBLE]
- Deck PDF: [EXPORT FINAL PRESENTATION TO PDF]

Do not put the Markdown draft in the PDF upload field. The judges evaluate text in the **PDF**, so preserve the headline claims and limitations as selectable presentation text, not image-only screenshots.
