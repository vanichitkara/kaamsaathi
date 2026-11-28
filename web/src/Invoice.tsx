import { useState } from 'react'
import { ArrowLeft, Bell, Check, Copy, MessageCircle, Printer, Wallet } from 'lucide-react'
import { api, errorText, invoiceNumber, money, nextFriday, paise, requestID, type Job, type Reminder } from './data'
import { Notice } from './JobEntry'
import { BrandMark } from './BrandMark'
import { useLanguage } from './language'

export function Invoice({ job, today, reminders, onBack, onUpdate, onReminder }: {
  job: Job; today: string; reminders: Reminder[]; onBack: () => void; onUpdate: (job: Job) => void; onReminder: () => Promise<void>
}) {
  const { t, formatDate } = useLanguage()
  const balance = job.total - job.paid
  const [amount, setAmount] = useState(String(balance / 100))
  const [method, setMethod] = useState('UPI')
  const [due, setDue] = useState(today)
  const [token, setToken] = useState(requestID)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const reference = invoiceNumber(job.id)
  const invoiceMessage = [
    t('KaamSaathi invoice {reference}', { reference }), formatDate(job.date), job.customer.name + ' · ' + job.service,
    ...job.items.map(item => item.label + ' — ' + money(item.amount)),
    t('Total') + ': ' + money(job.total), t('Received') + ': ' + money(job.paid), t('Balance due') + ': ' + money(balance),
  ].join('\n')

  async function run(task: () => Promise<void>, success: string) {
    setError('')
    setMessage('')
    setBusy(true)
    try { await task(); setMessage(success) } catch (failure) { setError(errorText(failure)) }
    finally { setBusy(false) }
  }

  return <>
    <button className="text-button back" onClick={onBack}><ArrowLeft size={17} /> {t("Back to ledger")}</button>
    <div className="page-heading"><div><h1>{t('Invoice {reference}', { reference })}</h1><p>{t('{service} for {customer}', { service: job.service, customer: job.customer.name })}</p></div>
      <span className={'pill ' + (balance > 0 ? 'partial' : 'paid')}>{balance > 0 ? t('Balance due {amount}', { amount: money(balance) }) : t('Paid in full')}</span></div>
    <Notice message={error} />
    {message && <div role="status" className="success"><Check size={16} /> {t(message)}</div>}
    <div className="invoice-grid">
      <section className="panel receipt">
        <div className="receipt-head"><div className="receipt-brand"><BrandMark /><strong>KaamSaathi</strong></div><div><strong>{reference}</strong><small>{formatDate(job.date)}</small></div></div>
        <div className="bill-to"><small>{t("BILLED TO")}</small><strong>{job.customer.name}</strong><span>{[job.customer.address, job.customer.landmark].filter(Boolean).join(' · ')}</span></div>
        <h2>{job.service}</h2>
        <table><thead><tr><th>{t("Item")}</th><th>{t("Amount")}</th></tr></thead><tbody>{job.items.map((item, index) => <tr key={index}><td>{item.label}</td><td>{money(item.amount)}</td></tr>)}</tbody></table>
        <div className="summary"><span>{t("Total")}</span><b>{money(job.total)}</b><span>{t("Received")}</span><b>{money(job.paid)}</b>
          <span className="sum-line">{t("Balance due")}</span><b className="sum-line">{money(balance)}</b></div>
        {job.notes && <p className="small muted">{t("Notes ·")} {job.notes}</p>}
        <div className="share-actions">
          <a className="button primary" href={'https://wa.me/?text=' + encodeURIComponent(invoiceMessage)} target="_blank" rel="noreferrer"><MessageCircle size={17} /> WhatsApp</a>
          <button className="button secondary" disabled={busy} onClick={() => void run(async () => {
            await navigator.clipboard.writeText(invoiceMessage)
          }, 'Invoice text copied.')}><Copy size={16} /> {t("Copy")}</button>
          <button className="button secondary" onClick={() => window.print()}><Printer size={16} /> {t("Print / PDF")}</button>
        </div>
      </section>
      <div className="stack invoice-side">
        {balance > 0 && <>
          <form className="panel form-panel" onSubmit={event => {
            event.preventDefault()
            void run(async () => {
              const updated = await api<Job>('jobs/' + job.id + '/payments', { amount: paise(amount), method, requestId: token })
              onUpdate(updated)
              setAmount(String((updated.total - updated.paid) / 100))
              setToken(requestID())
            }, 'Payment recorded.')
          }}>
            <div className="section-title"><Wallet size={19} /><h2>{t("Record a payment")}</h2></div>
            <fieldset disabled={busy} className="form-grid">
              <label className="field"><span>{t("Amount (₹)")}</span><input inputMode="decimal" value={amount} required onChange={event => { setAmount(event.target.value); setToken(requestID()) }} /></label>
              <label className="field"><span>{t("Method")}</span><select value={method} onChange={event => { setMethod(event.target.value); setToken(requestID()) }}><option>UPI</option><option value="Cash">{t("Cash")}</option><option value="Bank transfer">{t("Bank transfer")}</option></select></label>
            </fieldset>
            <button className="button primary full" disabled={busy || paise(amount) <= 0 || paise(amount) > balance}>{t("Save payment")}</button>
          </form>
          <form className="panel form-panel" onSubmit={event => {
            event.preventDefault()
            void run(async () => {
              await api('jobs/' + job.id + '/reminders', { due })
              await onReminder()
            }, 'Reminder saved.')
          }}>
            <div className="section-title"><Bell size={19} /><h2>{t("Set a reminder")}</h2></div>
            <label className="field"><span>{t("Follow-up date")}</span><input type="date" min={today} value={due} required onChange={event => setDue(event.target.value)} /></label>
            <div className="form-actions"><button type="button" className="button tertiary" onClick={() => setDue(nextFriday(today))}>{t("Next Friday")}</button>
              <button className="button secondary" disabled={busy}>{t("Save reminder")}</button></div>
            {reminders.filter(r => !r.done).map(r => <p className="small muted" key={r.id}><Bell size={13} /> {formatDate(r.due)}</p>)}
          </form>
        </>}
        <section className="panel form-panel">
          <h2>{t("Payment history")}</h2>
          {!job.payments.length && <p className="small muted">{t("No payments recorded yet.")}</p>}
          {job.payments.map(payment => <div key={payment.id} className="history"><div><strong>{t(payment.method)}</strong><small>{formatDate(payment.date)}</small></div><b>{money(payment.amount)}</b></div>)}
        </section>
      </div>
    </div>
  </>
}
