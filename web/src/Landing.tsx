import { ArrowDown, ArrowRight, CalendarClock, Check, ClipboardCheck, MapPin, Mic, ReceiptText, Wallet } from 'lucide-react'
import { BrandMark } from './BrandMark'
import './landing.css'

const steps = [
  { icon: Mic, title: 'Describe the job', text: 'Dictate in Hindi, Hinglish or English with Wispr Flow, or type what you did, who it was for and what you charged.' },
  { icon: ClipboardCheck, title: 'Check the details', text: 'Use the address or a landmark to pick the right customer. Correct charges and advances before confirming.' },
  { icon: ReceiptText, title: 'Share the invoice', text: 'Send an itemized bill, record partial payments and set a reminder for the balance.' },
]

export function Landing() {
  return <div className="landing">
    <a href="#main" className="skip-link">Skip to content</a>
    <header className="landing-header">
      <div className="landing-wrap landing-nav">
        <a href="/" className="landing-brand" aria-label="KaamSaathi home"><BrandMark /><span>KaamSaathi</span></a>
        <div className="landing-nav-actions">
          <a className="landing-link" href="#how-it-works">How it works</a>
          <a className="landing-cta landing-cta-small" href="/app">Open app <ArrowRight size={17} /></a>
        </div>
      </div>
    </header>

    <main id="main">
      <section className="landing-hero">
        <div className="landing-wrap landing-hero-grid">
          <div>
            <h1>Speak the job.<br /><span>Send the bill.</span></h1>
            <p>KaamSaathi helps independent technicians turn a quick job description into an invoice, keep track of advances, and follow up on what’s due.</p>
            <div className="landing-actions">
              <a className="landing-cta" href="/app">Try the app <ArrowRight size={20} /></a>
              <a className="landing-secondary" href="#how-it-works">See how it works <ArrowDown size={17} /></a>
            </div>
          </div>

          <div className="landing-preview" aria-label="Example showing a spoken job and the resulting invoice">
            <div className="preview-voice">
              <span className="preview-voice-icon"><Mic size={22} /></span>
              <div><strong>Job description</strong><p>“Shiv Mandir ke paas Sharma ji ka fan repair kiya. Labour ₹350, capacitor ₹180, ₹300 advance mila.”</p></div>
            </div>
            <div className="preview-receipt">
              <div className="preview-invoice-head">
                <span className="preview-invoice-icon"><ReceiptText size={21} /></span>
                <div><h2>Fan repair</h2><p><MapPin size={14} /> Sharma ji · Shiv Mandir</p></div>
                <span className="preview-checked"><Check size={14} /> Confirmed</span>
              </div>
              <dl>
                <div><dt>Labour</dt><dd>₹350</dd></div>
                <div><dt>Capacitor</dt><dd>₹180</dd></div>
                <div><dt>Advance received</dt><dd>₹300</dd></div>
                <div className="preview-balance"><dt>Balance due</dt><dd>₹230</dd></div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-wrap landing-steps" id="how-it-works" aria-labelledby="steps-heading">
        <h2 id="steps-heading">From job description to invoice</h2>
        <div className="landing-steps-grid">
          {steps.map(({ icon: Icon, title, text }) => <article className="landing-step" key={title}>
            <span className="landing-step-icon"><Icon size={22} /></span>
            <h3>{title}</h3><p>{text}</p>
          </article>)}
        </div>
      </section>

      <section className="landing-wrap landing-followup" aria-labelledby="followup-heading">
        <div className="landing-followup-box">
          <div className="followup-icons" aria-hidden="true"><span><Wallet size={24} /></span><span><CalendarClock size={24} /></span></div>
          <div><h2 id="followup-heading">See who still owes you</h2><p>Track advances, part payments and reminders in one ledger.</p></div>
          <a className="landing-cta" href="/app">Open your ledger <ArrowRight size={18} /></a>
        </div>
      </section>
    </main>

    <footer className="landing-wrap landing-footer">
      <a href="/" className="landing-brand" aria-label="KaamSaathi home"><BrandMark /><span>KaamSaathi</span></a>
      <span>For independent service professionals in India.</span>
    </footer>
  </div>
}
