import { ArrowDown, ArrowRight, CalendarClock, Check, ClipboardCheck, MapPin, Mic, ReceiptText, Wallet } from 'lucide-react'
import { BrandMark } from './BrandMark'
import { LanguageSwitch, useLanguage } from './language'
import './landing.css'

const steps = [
  { icon: Mic, title: 'Describe the job', text: 'Dictate in Hindi, Hinglish or English with Wispr Flow, or type what you did, who it was for and what you charged.' },
  { icon: ClipboardCheck, title: 'Check the details', text: 'Use the address or a landmark to pick the right customer. Correct charges and advances before confirming.' },
  { icon: ReceiptText, title: 'Share the invoice', text: 'Send an itemized bill, record partial payments and set a reminder for the balance.' },
]

export function Landing() {
  const { t } = useLanguage()
  return <div className="landing">
    <a href="#main" className="skip-link">{t("Skip to content")}</a>
    <header className="landing-header">
      <div className="landing-wrap landing-nav">
        <a href="/" className="landing-brand" aria-label={t("KaamSaathi home")}><BrandMark /><span>KaamSaathi</span></a>
        <div className="landing-nav-actions">
          <LanguageSwitch />
          <a className="landing-link" href="#how-it-works">{t("How it works")}</a>
          <a className="landing-cta landing-cta-small" href="/app">{t("Open app")} <ArrowRight size={17} /></a>
        </div>
      </div>
    </header>

    <main id="main">
      <section className="landing-hero">
        <div className="landing-wrap landing-hero-grid">
          <div>
            <h1>{t("Speak the job.")}<br /><span>{t("Send the bill.")}</span></h1>
            <p>{t("KaamSaathi helps independent technicians turn a quick job description into an invoice, keep track of advances, and follow up on what’s due.")}</p>
            <div className="landing-actions">
              <a className="landing-cta" href="/app">{t("Try the app")} <ArrowRight size={20} /></a>
              <a className="landing-secondary" href="#how-it-works">{t("See how it works")} <ArrowDown size={17} /></a>
            </div>
          </div>

          <div className="landing-preview" aria-label={t("Example showing a spoken job and the resulting invoice")}>
            <div className="preview-voice">
              <span className="preview-voice-icon"><Mic size={22} /></span>
              <div><strong>{t("Job description")}</strong><p>“Shiv Mandir ke paas Sharma ji ka fan repair kiya. Labour ₹350, capacitor ₹180, ₹300 advance mila.”</p></div>
            </div>
            <div className="preview-receipt">
              <div className="preview-invoice-head">
                <span className="preview-invoice-icon"><ReceiptText size={21} /></span>
                <div><h2>{t("Fan repair")}</h2><p><MapPin size={14} /> {t("Sharma ji · Shiv Mandir")}</p></div>
                <span className="preview-checked"><Check size={14} /> {t("Confirmed")}</span>
              </div>
              <dl>
                <div><dt>{t("Labour")}</dt><dd>₹350</dd></div>
                <div><dt>{t("Capacitor")}</dt><dd>₹180</dd></div>
                <div><dt>{t("Advance received")}</dt><dd>₹300</dd></div>
                <div className="preview-balance"><dt>{t("Balance due")}</dt><dd>₹230</dd></div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-wrap landing-steps" id="how-it-works" aria-labelledby="steps-heading">
        <h2 id="steps-heading">{t("From job description to invoice")}</h2>
        <div className="landing-steps-grid">
          {steps.map(({ icon: Icon, title, text }) => <article className="landing-step" key={title}>
            <span className="landing-step-icon"><Icon size={22} /></span>
            <h3>{t(title)}</h3><p>{t(text)}</p>
          </article>)}
        </div>
      </section>

      <section className="landing-wrap landing-followup" aria-labelledby="followup-heading">
        <div className="landing-followup-box">
          <div className="followup-icons" aria-hidden="true"><span><Wallet size={24} /></span><span><CalendarClock size={24} /></span></div>
          <div><h2 id="followup-heading">{t("See who still owes you")}</h2><p>{t("Track advances, part payments and reminders in one ledger.")}</p></div>
          <a className="landing-cta" href="/app">{t("Open your ledger")} <ArrowRight size={18} /></a>
        </div>
      </section>
    </main>

    <footer className="landing-wrap landing-footer">
      <a href="/" className="landing-brand" aria-label={t("KaamSaathi home")}><BrandMark /><span>KaamSaathi</span></a>
      <span>{t("For independent service professionals in India.")}</span>
    </footer>
  </div>
}
