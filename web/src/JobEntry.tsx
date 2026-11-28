import { useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, MapPin, Mic, PencilLine, Plus, Sparkles, Trash2 } from 'lucide-react'
import { api, errorText, money, paise, requestID, samples, type Draft, type Job, type Review } from './data'
import { readTranscript, saveTranscript } from './pwa'
import { useLanguage } from './language'

function blankDraft(today: string): Draft {
  return { name: '', address: '', landmark: '', service: '', date: today, notes: '', advance: 0, items: [{ label: '', amount: 0 }], warnings: [] }
}

export function Notice({ message }: { message: string }) {
  const { t } = useLanguage()
  if (!message) return null
  const itemNumber = /^Enter a description and valid amount for item (\d+)\.$/.exec(message)?.[1]
  return <div className="notice" role="alert">{itemNumber
    ? t('Enter a description and valid amount for item {number}.', { number: itemNumber })
    : t(message)}</div>
}

function MoneyInput({ label, amount, onChange }: { label: string; amount: number; onChange: (amount: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null)
  return <input aria-label={label} inputMode="decimal" placeholder="0.00"
    value={typed ?? (amount ? String(amount / 100) : '')} onBlur={() => setTyped(null)}
    onChange={event => {
      const value = event.target.value
      if (/^\d{0,7}(\.\d{0,2})?$/.test(value)) {
        setTyped(value)
        onChange(paise(value))
      }
    }} />
}

export function JobEntry({ today, online, modelEnabled, onSaved }: { today: string; online: boolean; modelEnabled: boolean; onSaved: (job: Job) => void }) {
  const { t } = useLanguage()
  const [text, setText] = useState(readTranscript)
  const [stored, setStored] = useState(true)
  const [correction, setCorrection] = useState('')
  const [review, setReview] = useState<Review | null>(null)
  const [customer, setCustomer] = useState<number | null>(null)
  const [stale, setStale] = useState(false)
  const [local, setLocal] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [request] = useState(requestID)
  const itemKey = useRef(1)
  const [keys, setKeys] = useState<number[]>([])

  const draft = review?.draft
  const total = draft?.items.reduce((sum, item) => sum + item.amount, 0) ?? 0

  function updateTranscript(value: string) {
    setText(value)
    setStored(saveTranscript(value))
  }

  function accept(result: Review, preserveChoice = false) {
    setReview(result)
    setKeys(result.draft.items.map(() => itemKey.current++))
    if (!preserveChoice) setCustomer(result.matches.length === 0 ? 0 : null)
    setStale(false)
  }

  async function run(task: () => Promise<void>) {
    setError('')
    setBusy(true)
    try { await task() } catch (failure) { setError(errorText(failure)) }
    finally { setBusy(false) }
  }

  function update(patch: Partial<Draft>, identity = false) {
    setReview(current => current ? { ...current, draft: { ...current.draft, ...patch } } : current)
    if (identity) {
      setCustomer(null)
      setStale(true)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || customer === null || !online) return
    void run(async () => {
      const job = await api<Job>('jobs', { ...draft, customerId: customer, requestId: request })
      saveTranscript('')
      onSaved(job)
    })
  }

  if (!draft || !review) return <div className="flow">
    <div className="page-heading"><div><h1>{t("Record a job")}</h1><p>{t("Turn a Hindi, Hinglish or English voice note into an invoice.")}</p></div></div>
    <div className="steps"><span className="current"><b>1</b> {t("Describe the job")}</span><ArrowRight size={14} /><span><b>2</b> {t("Review & confirm")}</span><ArrowRight size={14} /><span><b>3</b> {t("Invoice")}</span></div>
    <section className="panel entry-panel">
      <div className="icon-block green"><Mic size={22} /></div>
      <h2>{t("What work did you do?")}</h2>
      <p>{t("Tap the text box and use your Wispr Flow keyboard on mobile or shortcut on desktop. You can also type the customer, a landmark and what you charged.")}</p>
      <label className="field"><span>{t("Job description")}</span><textarea rows={5} value={text} onChange={event => updateTranscript(event.target.value)}
        placeholder={t("Aaj Sharma ji ke ghar fan repair kiya. Labour 350, capacitor 180…")} maxLength={5000} /></label>
      {text && <div className="transcript-status">
        <span role="status">{t(stored ? 'Description saved on this device' : 'Browser storage unavailable. Keep this screen open.')}</span>
        <button className="text-button" type="button" onClick={() => updateTranscript('')}>{t("Clear description")}</button>
      </div>}
      <div className="samples">{samples.map(sample => <button className="chip" type="button" key={sample.label} onClick={() => updateTranscript(sample.text)}>{t(sample.label)}</button>)}</div>
      {modelEnabled && <label className="check-label"><input type="checkbox" checked={!local} onChange={event => setLocal(!event.target.checked)} /> {t("Use optional model for this transcript")}</label>}
      <Notice message={error} />
      <div className="form-actions entry-actions">
      <button className="button primary" disabled={busy || !online || !text.trim()} onClick={() => void run(async () => {
        accept(await api<Review>('extract', { text, local }))
      })}><Sparkles size={17} /> {t(busy ? 'Extracting…' : 'Extract details')}</button>
      <button className="button secondary" disabled={busy || !online} onClick={() => {
        setError('')
        accept({ draft: blankDraft(today), matches: [], recommended: 0 })
      }}><PencilLine size={17} /> {t("Enter details manually")}</button></div>
    </section>
  </div>

  return <div className="flow">
    <div className="page-heading"><div><h1>{t("Review job details")}</h1><p>{t("Check the customer and charges before you save the invoice.")}</p></div></div>
    <div className="steps"><span><b><Check size={13} /></b> {t("Describe the job")}</span><ArrowRight size={14} /><span className="current"><b>2</b> {t("Review & confirm")}</span><ArrowRight size={14} /><span><b>3</b> {t("Invoice")}</span></div>
    <form onSubmit={submit} className="review-grid">
      <fieldset disabled={busy} className="stack">
        <section className="panel form-panel">
          <h2>{t("Customer")}</h2>
          <div className="form-grid">
            <label className="field"><span>{t("Name")}</span><input value={draft.name} onChange={event => update({ name: event.target.value }, true)} /></label>
            <label className="field"><span>{t("Landmark")}</span><input value={draft.landmark} onChange={event => update({ landmark: event.target.value }, true)} /></label>
            <label className="field wide"><span>{t("Address")}</span><input value={draft.address} onChange={event => update({ address: event.target.value }, true)} /></label>
          </div>
          {stale ? <button type="button" className="button secondary" disabled={!online} onClick={() => void run(async () => accept(await api<Review>('match', draft)))}>{t("Find customer matches")}</button> :
            <div className="match-list" role="group" aria-label={t("Choose customer")}>
              {review.matches.length > 0 && <p className="small muted">{t(review.recommended ? 'Verify the suggested customer using the location.' : 'Choose the customer using their address and landmark.')}</p>}
              {review.matches.map(match => <label className={'match ' + (customer === match.customer.id ? 'selected' : '')} key={match.customer.id}>
                <input type="radio" name="customer" checked={customer === match.customer.id} onChange={() => setCustomer(match.customer.id)} />
                <div><strong>{match.customer.name}</strong><span><MapPin size={13} /> {[match.customer.address, match.customer.landmark].filter(Boolean).join(' · ')}</span>
                  <small>{match.reasons.map(reason => t(reason)).join(' · ')}</small></div>
                {match.customer.id === review.recommended && <span className="pill paid">{t("Suggested")}</span>}
              </label>)}
              <label className={'match ' + (customer === 0 ? 'selected' : '')}>
                <input type="radio" name="customer" checked={customer === 0} onChange={() => setCustomer(0)} />{t("Use these details as a customer")}
              </label>
            </div>}
        </section>
        <section className="panel form-panel">
          <h2>{t("Work & charges")}</h2>
          <div className="form-grid">
            <label className="field"><span>{t("Service")}</span><input required value={draft.service} onChange={event => update({ service: event.target.value })} /></label>
            <label className="field"><span>{t("Job date")}</span><input required type="date" value={draft.date} onChange={event => update({ date: event.target.value })} /></label>
          </div>
          <div className="item-head"><span>{t("Item")}</span><span>{t("Amount (₹)")}</span></div>
          {draft.items.map((item, index) => <div className="item-row" key={keys[index]}>
            <input aria-label={t('Item {number}', { number: index + 1 })} required value={item.label} placeholder={t("e.g. Labour")} onChange={event =>
              update({ items: draft.items.map((value, i) => i === index ? { ...value, label: event.target.value } : value) })} />
            <MoneyInput label={t('Amount for item {number}', { number: index + 1 })} amount={item.amount} onChange={amount =>
              update({ items: draft.items.map((value, i) => i === index ? { ...value, amount } : value) })} />
            <button className="icon-button" type="button" aria-label={t('Remove item {number}', { number: index + 1 })} onClick={() => {
              setKeys(keys.filter((_, i) => i !== index))
              update({ items: draft.items.filter((_, i) => i !== index) })
            }}><Trash2 size={17} /></button>
          </div>)}
          <button type="button" className="button tertiary" disabled={draft.items.length >= 20} onClick={() => {
            setKeys([...keys, itemKey.current++])
            update({ items: [...draft.items, { label: '', amount: 0 }] })
          }}><Plus size={16} /> {t("Add item")}</button>
          <div className="form-grid">
            <label className="field"><span>{t("Advance received (₹)")}</span><MoneyInput label={t("Advance received")} amount={draft.advance} onChange={advance => update({ advance })} /></label>
            <label className="field"><span>{t("Notes (optional)")}</span><input value={draft.notes} onChange={event => update({ notes: event.target.value })} /></label>
          </div>
        </section>
      </fieldset>
      <fieldset disabled={busy} className="stack review-side">
        <section className="panel form-panel">
          <div className="section-title"><Mic size={19} /><h2>{t("Dictate a correction")}</h2></div>
          <label className="field"><span>{t("What should change?")}</span><textarea rows={2} value={correction} onChange={event => setCorrection(event.target.value)}
            placeholder={t("Labour 400 kar do")} /></label>
          <button type="button" className="button secondary full" disabled={!online || !correction.trim()} onClick={() => void run(async () => {
            const result = await api<Review>('extract', { text: correction, draft })
            const same = !stale && ['name', 'address', 'landmark'].every(field =>
              draft[field as keyof Draft] === result.draft[field as keyof Draft])
            accept(result, same)
            setCorrection('')
          })}>{t("Apply correction")}</button>
        </section>
        <section className="panel form-panel">
          <h2>{t("Invoice preview")}</h2>
          <div className="summary"><span>{t("Invoice total")}</span><b>{money(total)}</b><span>{t("Advance received")}</span><b>{money(draft.advance)}</b>
            <span className="sum-line">{t("Balance due")}</span><b className="sum-line">{money(total - draft.advance)}</b></div>
          {draft.warnings.length > 0 && <ul className="warnings">{draft.warnings.map((warning, i) => <li key={i}>{t(warning)}</li>)}</ul>}
          <Notice message={error} />
          {customer === null && <p className="small muted">{t("Choose a customer to continue.")}</p>}
          <button className="button primary full" type="submit" disabled={!online || customer === null || !total || total < draft.advance || draft.items.some(item => !item.amount)}>
            <Check size={17} /> {t(busy ? 'Saving…' : 'Confirm & create invoice')}
          </button>
          <button className="button tertiary full" type="button" onClick={() => { setReview(null); setError('') }}><ArrowLeft size={16} /> {t("Back to description")}</button>
        </section>
      </fieldset>
    </form>
  </div>
}
