import { useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, MapPin, Mic, PencilLine, Plus, Sparkles, Trash2 } from 'lucide-react'
import { api, errorText, money, paise, requestID, samples, type Draft, type Job, type Review } from './data'
import { readTranscript, saveTranscript } from './pwa'

function blankDraft(today: string): Draft {
  return { name: '', address: '', landmark: '', service: '', date: today, notes: '', advance: 0, items: [{ label: '', amount: 0 }], warnings: [] }
}

export function Notice({ message }: { message: string }) {
  return message ? <div className="notice" role="alert">{message}</div> : null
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
    <div className="page-heading"><div><h1>Record a job</h1><p>Turn a Hindi, Hinglish or English voice note into an invoice.</p></div></div>
    <div className="steps"><span className="current"><b>1</b> Describe the job</span><ArrowRight size={14} /><span><b>2</b> Review & confirm</span><ArrowRight size={14} /><span><b>3</b> Invoice</span></div>
    <section className="panel entry-panel">
      <div className="icon-block green"><Mic size={22} /></div>
      <h2>What work did you do?</h2>
      <p>Tap the text box and use your Wispr Flow keyboard on mobile or shortcut on desktop. You can also type the customer, a landmark and what you charged.</p>
      <label className="field"><span>Job description</span><textarea rows={5} value={text} onChange={event => updateTranscript(event.target.value)}
        placeholder="Aaj Sharma ji ke ghar fan repair kiya. Labour 350, capacitor 180…" maxLength={5000} /></label>
      {text && <div className="transcript-status">
        <span role="status">{stored ? 'Description saved on this device' : 'Browser storage unavailable. Keep this screen open.'}</span>
        <button className="text-button" type="button" onClick={() => updateTranscript('')}>Clear description</button>
      </div>}
      <div className="samples">{samples.map(sample => <button className="chip" type="button" key={sample.label} onClick={() => updateTranscript(sample.text)}>{sample.label}</button>)}</div>
      {modelEnabled && <label className="check-label"><input type="checkbox" checked={!local} onChange={event => setLocal(!event.target.checked)} /> Use optional model for this transcript</label>}
      <Notice message={error} />
      <div className="form-actions entry-actions">
      <button className="button primary" disabled={busy || !online || !text.trim()} onClick={() => void run(async () => {
        accept(await api<Review>('extract', { text, local }))
      })}><Sparkles size={17} /> {busy ? 'Extracting…' : 'Extract details'}</button>
      <button className="button secondary" disabled={busy || !online} onClick={() => {
        setError('')
        accept({ draft: blankDraft(today), matches: [], recommended: 0 })
      }}><PencilLine size={17} /> Enter details manually</button></div>
    </section>
  </div>

  return <div className="flow">
    <div className="page-heading"><div><h1>Review job details</h1><p>Check the customer and charges before you save the invoice.</p></div></div>
    <div className="steps"><span><b><Check size={13} /></b> Describe the job</span><ArrowRight size={14} /><span className="current"><b>2</b> Review & confirm</span><ArrowRight size={14} /><span><b>3</b> Invoice</span></div>
    <form onSubmit={submit} className="review-grid">
      <fieldset disabled={busy} className="stack">
        <section className="panel form-panel">
          <h2>Customer</h2>
          <div className="form-grid">
            <label className="field"><span>Name</span><input value={draft.name} onChange={event => update({ name: event.target.value }, true)} /></label>
            <label className="field"><span>Landmark</span><input value={draft.landmark} onChange={event => update({ landmark: event.target.value }, true)} /></label>
            <label className="field wide"><span>Address</span><input value={draft.address} onChange={event => update({ address: event.target.value }, true)} /></label>
          </div>
          {stale ? <button type="button" className="button secondary" disabled={!online} onClick={() => void run(async () => accept(await api<Review>('match', draft)))}>Find customer matches</button> :
            <div className="match-list" role="group" aria-label="Choose customer">
              {review.matches.length > 0 && <p className="small muted">{review.recommended ? 'Verify the suggested customer using the location.' : 'Choose the customer using their address and landmark.'}</p>}
              {review.matches.map(match => <label className={'match ' + (customer === match.customer.id ? 'selected' : '')} key={match.customer.id}>
                <input type="radio" name="customer" checked={customer === match.customer.id} onChange={() => setCustomer(match.customer.id)} />
                <div><strong>{match.customer.name}</strong><span><MapPin size={13} /> {[match.customer.address, match.customer.landmark].filter(Boolean).join(' · ')}</span>
                  <small>{match.reasons.join(' · ')}</small></div>
                {match.customer.id === review.recommended && <span className="pill paid">Suggested</span>}
              </label>)}
              <label className={'match ' + (customer === 0 ? 'selected' : '')}>
                <input type="radio" name="customer" checked={customer === 0} onChange={() => setCustomer(0)} />Use these details as a customer
              </label>
            </div>}
        </section>
        <section className="panel form-panel">
          <h2>Work & charges</h2>
          <div className="form-grid">
            <label className="field"><span>Service</span><input required value={draft.service} onChange={event => update({ service: event.target.value })} /></label>
            <label className="field"><span>Job date</span><input required type="date" value={draft.date} onChange={event => update({ date: event.target.value })} /></label>
          </div>
          <div className="item-head"><span>Item</span><span>Amount (₹)</span></div>
          {draft.items.map((item, index) => <div className="item-row" key={keys[index]}>
            <input aria-label={'Item ' + (index + 1)} required value={item.label} placeholder="e.g. Labour" onChange={event =>
              update({ items: draft.items.map((value, i) => i === index ? { ...value, label: event.target.value } : value) })} />
            <MoneyInput label={'Amount for item ' + (index + 1)} amount={item.amount} onChange={amount =>
              update({ items: draft.items.map((value, i) => i === index ? { ...value, amount } : value) })} />
            <button className="icon-button" type="button" aria-label={'Remove item ' + (index + 1)} onClick={() => {
              setKeys(keys.filter((_, i) => i !== index))
              update({ items: draft.items.filter((_, i) => i !== index) })
            }}><Trash2 size={17} /></button>
          </div>)}
          <button type="button" className="button tertiary" disabled={draft.items.length >= 20} onClick={() => {
            setKeys([...keys, itemKey.current++])
            update({ items: [...draft.items, { label: '', amount: 0 }] })
          }}><Plus size={16} /> Add item</button>
          <div className="form-grid">
            <label className="field"><span>Advance received (₹)</span><MoneyInput label="Advance received" amount={draft.advance} onChange={advance => update({ advance })} /></label>
            <label className="field"><span>Notes (optional)</span><input value={draft.notes} onChange={event => update({ notes: event.target.value })} /></label>
          </div>
        </section>
      </fieldset>
      <fieldset disabled={busy} className="stack review-side">
        <section className="panel form-panel">
          <div className="section-title"><Mic size={19} /><h2>Dictate a correction</h2></div>
          <label className="field"><span>What should change?</span><textarea rows={2} value={correction} onChange={event => setCorrection(event.target.value)}
            placeholder="Labour 400 kar do" /></label>
          <button type="button" className="button secondary full" disabled={!online || !correction.trim()} onClick={() => void run(async () => {
            const result = await api<Review>('extract', { text: correction, draft })
            const same = !stale && ['name', 'address', 'landmark'].every(field =>
              draft[field as keyof Draft] === result.draft[field as keyof Draft])
            accept(result, same)
            setCorrection('')
          })}>Apply correction</button>
        </section>
        <section className="panel form-panel">
          <h2>Invoice preview</h2>
          <div className="summary"><span>Invoice total</span><b>{money(total)}</b><span>Advance received</span><b>{money(draft.advance)}</b>
            <span className="sum-line">Balance due</span><b className="sum-line">{money(total - draft.advance)}</b></div>
          {draft.warnings.length > 0 && <ul className="warnings">{draft.warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul>}
          <Notice message={error} />
          {customer === null && <p className="small muted">Choose a customer to continue.</p>}
          <button className="button primary full" type="submit" disabled={!online || customer === null || !total || total < draft.advance || draft.items.some(item => !item.amount)}>
            <Check size={17} /> {busy ? 'Saving…' : 'Confirm & create invoice'}
          </button>
          <button className="button tertiary full" type="button" onClick={() => { setReview(null); setError('') }}><ArrowLeft size={16} /> Back to description</button>
        </section>
      </fieldset>
    </form>
  </div>
}
