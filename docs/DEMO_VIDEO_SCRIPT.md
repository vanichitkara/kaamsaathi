# KaamSaathi — Round 2 demo plan (maximum 3 minutes)

**Use a real screen recording of the running app.** Narration is suggested copy, not a claim that a recording exists. Keep the final uploaded YouTube video at or under **3:00**; public or unlisted is allowed.

| Timestamp | Screen / action | Suggested narration |
| --- | --- | --- |
| 0:00–0:20 | Landing page → Open app → seeded dashboard | “Independent Indian electricians, plumbers and other repair workers track jobs and dues while working on the move. KaamSaathi is an installable web app that turns their job updates into a simple ledger.” |
| 0:20–0:48 | Record job; dictate with installed Wispr Flow **or visibly use transcript sample** | “Workers can dictate in Hindi, Hinglish or English using Wispr Flow, or enter text without any voice software. Here’s a fan repair with ₹350 labour, ₹180 capacitor and ₹300 advance.” |
| 0:48–1:18 | Extract details; show two Sharma ji candidates and addresses | “Two customers share the name Sharma ji. KaamSaathi uses the Shiv Mandir landmark to suggest the matching customer, but requires us to confirm the identity before saving.” |
| 1:18–1:43 | Apply correction `Labour 400 kar do`, then select correct customer | “A quick correction updates only labour and recalculates the balance. Every financial detail stays editable until confirmation.” |
| 1:43–2:08 | Confirm job; open invoice, print/share preview | “Once confirmed, it saves an itemized invoice, including the advance and balance. WhatsApp opens a share draft; nothing is sent automatically.” |
| 2:08–2:32 | Add reminder, open Reminders, record payment | “Follow-up dates and payment entries stay linked to this invoice. Settling the balance also updates the reminder status.” |
| 2:32–2:52 | Dashboard totals; short terminal Compose/health proof | “The dashboard reads real SQLite records. It runs with one Docker Compose command, without a key. The local parser still works if the optional AI model isn't available.” |
| 2:52–3:00 | Closing title | “KaamSaathi: Your Work, Your Voice.” |

**Recording accuracy checklist:**

- Say **Wispr Flow** only if actually dictating with Wispr Flow installed; otherwise say “sample transcript” or “text fallback”.
- Do not imply local extraction currently understands all trades: the demo's strongest automatic path is electrical work.
- Do not claim WhatsApp messages are delivered automatically, reminders produce external notifications, or that a PDF is generated server-side.
- Show the user explicitly selecting the matching Sharma ji and confirming the financial record.
- Use fictional seed customers; hide any machine secrets or personal notifications.
- Export/upload to YouTube, verify the resulting link in an incognito browser, and add that link to submission materials.
