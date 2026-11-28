import { useCallback, useEffect, useState } from 'react'
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Bell, CalendarClock, Check, CircleHelp, ClipboardList, Download,
  IndianRupee, LayoutGrid, Mic, Search, Wallet, Wrench,
} from 'lucide-react'
import { api, dateLabel, errorText, invoiceNumber, localDay, money, type Health, type Job, type Reminder } from './data'
import { JobEntry, Notice } from './JobEntry'
import { Invoice } from './Invoice'
import { BrandMark } from './BrandMark'
import { useInstall, useOnline } from './pwa'

type Page = 'dashboard' | 'entry' | 'payments' | 'reminders' | 'invoice'
type Data = { jobs: Job[]; reminders: Reminder[] }

const nav = [
  { page: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { page: 'entry', label: 'Record job', icon: Mic },
  { page: 'payments', label: 'Payments', icon: Wallet },
  { page: 'reminders', label: 'Reminders', icon: Bell },
] as const

function Status({ job }: { job: Job }) {
  const kind = job.total === job.paid ? 'paid' : job.paid ? 'partial' : 'unpaid'
  return <span className={'pill ' + kind}><i />{kind === 'paid' ? 'Paid' : kind === 'partial' ? 'Part paid' : 'Unpaid'}</span>
}

function JobTable({ jobs, open }: { jobs: Job[]; open: (job: Job) => void }) {
  if (!jobs.length) return <div className="empty"><ClipboardList size={26} /><strong>No jobs here yet</strong><p>Jobs appear after an invoice is confirmed.</p></div>
  return <div className="table-wrap"><table role="table" aria-label="Job invoices">
    <thead role="rowgroup"><tr role="row"><th role="columnheader">Customer / service</th><th role="columnheader">Date</th><th role="columnheader">Total</th><th role="columnheader">Balance due</th><th role="columnheader">Status</th><th role="columnheader"><span className="sr-only">Invoice</span></th></tr></thead>
    <tbody role="rowgroup">{jobs.map(job => <tr key={job.id} role="row">
      <td role="cell" className="job-customer"><div className="customer-cell"><span className="job-glyph"><Wrench size={16} /></span>
        <div><b>{job.customer.name}</b><small>{job.service} · {job.customer.landmark || job.customer.address}</small></div></div></td>
      <td role="cell" className="job-date">{dateLabel(job.date)}</td><td role="cell" className="job-total">{money(job.total)}</td><td role="cell" className="job-balance"><strong>{money(job.total - job.paid)}</strong></td>
      <td role="cell" className="job-status"><Status job={job} /></td><td role="cell" className="job-action"><button className="icon-button" onClick={() => open(job)} aria-label={'Open invoice ' + invoiceNumber(job.id)}><ArrowUpRight size={17} /></button></td>
    </tr>)}</tbody>
  </table></div>
}

function ReminderRows({ reminders, today, open, done }: {
  reminders: Reminder[]; today: string; open: (id: number) => void; done?: (id: number) => void
}) {
  if (!reminders.length) return <div className="empty"><Bell size={24} /><strong>No reminders</strong><p>Set a follow-up from any unpaid invoice.</p></div>
  return <div className="reminder-rows">{reminders.map(reminder => {
    const late = !reminder.done && reminder.due < today
    const due = reminder.due === today ? 'Today' : dateLabel(reminder.due)
    return <div className="reminder-row" key={reminder.id}>
      <div className={'job-glyph ' + (late ? 'late' : '')}>{reminder.done ? <Check size={17} /> : <CalendarClock size={17} />}</div>
      <button className="reminder-open" onClick={() => open(reminder.jobId)}>
        <strong>{reminder.name}</strong><small>{reminder.service} · {money(reminder.balance)} due</small>
      </button>
      <span className={'pill ' + (reminder.done ? 'paid' : late ? 'unpaid' : 'partial')}>{reminder.done ? 'Done' : late ? 'Overdue · ' + due : due}</span>
      {done && !reminder.done && <button className="icon-button" aria-label={'Complete reminder for ' + reminder.name} onClick={() => done(reminder.id)}><Check size={17} /></button>}
    </div>
  })}</div>
}

function Dashboard({ data, today, available, navigate, open }: {
  data: Data; available: boolean; today: string; navigate: (page: Page) => void; open: (job: Job) => void
}) {
  const pending = data.jobs.filter(job => job.total > job.paid)
  const active = data.reminders.filter(reminder => !reminder.done)
  const stats = [
    { label: 'Jobs recorded', value: String(data.jobs.length), note: 'Confirmed invoices', icon: ClipboardList, color: 'green' },
    { label: 'Payments collected', value: money(data.jobs.reduce((sum, job) => sum + job.paid, 0)), note: 'Includes advances', icon: IndianRupee, color: 'green' },
    { label: 'Outstanding', value: money(pending.reduce((sum, job) => sum + job.total - job.paid, 0)), note: pending.length + ' open ' + (pending.length === 1 ? 'invoice' : 'invoices'), icon: ArrowDownRight, color: 'orange' },
    { label: 'Active reminders', value: String(active.length), note: active.filter(reminder => reminder.due <= today).length + ' due or overdue', icon: Bell, color: 'purple' },
  ]
  return <>
    <div className="page-heading"><div><h1>Dashboard</h1><p>Your jobs, payments and follow-ups in one place.</p></div><span className="date-chip"><CalendarClock size={16} /> {dateLabel(today)}</span></div>
    <section className="hero">
      <div className="hero-content"><h2>Speak the job.<br />Send the bill.</h2><p>Dictate the work in Hindi or Hinglish and turn it into an invoice you can share.</p>
        <button className="button hero-button" onClick={() => navigate('entry')}><Mic size={18} /> Record a job <ArrowRight size={17} /></button>
      </div>
      <div className="hero-art" aria-hidden="true"><div className="orbit outer" /><div className="orbit inner" /><div className="mic-core"><Mic size={57} strokeWidth={1.7} /></div>
        <div className="wave left">{[12,24,42,24,12].map((height, i) => <i key={i} style={{ height }} />)}</div>
        <div className="wave right">{[12,24,42,24,12].map((height, i) => <i key={i} style={{ height }} />)}</div></div>
    </section>
    {available && <>
    <div className="stats">{stats.map(stat => <section className="panel stat" key={stat.label}>
      <div className={'icon-block ' + stat.color}><stat.icon size={19} /></div>
      <div className="stat-label">{stat.label}</div><strong>{stat.value}</strong><small>{stat.note}</small>
    </section>)}</div>
    <section className="panel recent">
      <div className="panel-head"><h2>Recent jobs</h2><button className="text-button" onClick={() => navigate('payments')}>View all jobs <ArrowRight size={15} /></button></div>
      <JobTable jobs={data.jobs.slice(0, 5)} open={open} />
    </section>
    <section className="panel">
      <div className="panel-head"><h2>Payment follow-ups</h2><button className="text-button" onClick={() => navigate('reminders')}>View reminders <ArrowRight size={15} /></button></div>
      <ReminderRows reminders={active.slice(0, 3)} today={today} open={id => { const job = data.jobs.find(j => j.id === id); if (job) open(job) }} />
    </section>
    </>}
  </>
}

function Payments({ jobs, open }: { jobs: Job[]; open: (job: Job) => void }) {
  const [filter, setFilter] = useState<'All' | 'Outstanding' | 'Paid'>('All')
  const [query, setQuery] = useState('')
  const search = query.trim().toLocaleLowerCase('en-IN')
  const rows = jobs.filter(job => (filter === 'All' || (job.paid === job.total) === (filter === 'Paid')) &&
    [job.customer.name, job.customer.address, job.customer.landmark, job.service, invoiceNumber(job.id)].some(field => field.toLocaleLowerCase('en-IN').includes(search)))
  return <>
    <div className="page-heading"><div><h1>Payments</h1><p>Find invoices, check balances and record what you collect.</p></div></div>
    <section className="panel">
      <div className="panel-head toolbar"><div className="tabs" aria-label="Payment status">{(['All', 'Outstanding', 'Paid'] as const).map(value =>
        <button className={value === filter ? 'active' : ''} aria-pressed={value === filter} key={value} onClick={() => setFilter(value)}>{value}</button>)}</div>
        <label className="search"><Search size={16} /><input aria-label="Search jobs" value={query} placeholder="Search customer or job" onChange={e => setQuery(e.target.value)} /></label></div>
      {rows.length ? <JobTable jobs={rows} open={open} /> : <div className="empty"><Search size={24} /><strong>No matching invoices</strong><p>Try a different search or payment status.</p></div>}
    </section>
  </>
}

export function App() {
  const online = useOnline()
  const install = useInstall()
  const [installHelp, setInstallHelp] = useState(false)
  const [page, setPage] = useState<Page>('dashboard')
  const [data, setData] = useState<Data>({ jobs: [], reminders: [] })
  const [health, setHealth] = useState<Health | null>(null)
  const [selected, setSelected] = useState<Job | null>(null)
  const [invoiceBack, setInvoiceBack] = useState<Page>('dashboard')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reminderScope, setReminderScope] = useState<'Active' | 'Done'>('Active')
  const [reminderBusy, setReminderBusy] = useState(false)
  const today = health?.today ?? localDay()

  const refresh = useCallback(async () => {
    const [jobs, reminders, server] = await Promise.all([api<Job[]>('jobs'), api<Reminder[]>('reminders'), api<Health>('health')])
    setData({ jobs, reminders })
    setHealth(server)
  }, [])

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    void refresh().catch(failure => setError(errorText(failure))).finally(() => setLoading(false))
  }, [refresh])

  useEffect(() => {
    if (online) load()
  }, [load, online])

  function navigate(destination: Page) {
    setPage(destination)
    setError('')
    window.scrollTo(0, 0)
  }

  function open(job: Job) {
    setSelected(job)
    setInvoiceBack(page === 'entry' ? 'dashboard' : page)
    navigate('invoice')
  }

  async function complete(id: number) {
    setError('')
    setReminderBusy(true)
    try {
      await api('reminders/' + id + '/complete', {})
      await refresh()
    } catch (failure) { setError(errorText(failure)) }
    finally { setReminderBusy(false) }
  }

  function updated(job: Job) {
    setSelected(job)
    setData(current => ({
      ...current,
      jobs: [job, ...current.jobs.filter(entry => entry.id !== job.id)].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    }))
    void refresh().catch(failure => setError(errorText(failure)))
  }

  return <div className="shell">
    <a className="skip-link" href="#content">Skip to content</a>
    <aside className="sidebar">
      <a href="/" className="brand"><BrandMark /><span>KaamSaathi<small>WORK LEDGER</small></span></a>
      <nav aria-label="Primary">{nav.map(({ page: target, label, icon: Icon }) => <button key={target}
        className={page === target ? 'nav-active' : ''} aria-current={page === target ? 'page' : undefined} onClick={() => navigate(target)}>
        <Icon size={19} /> <span>{label}</span>
      </button>)}</nav>
      <div className="sidebar-foot"><CircleHelp size={17} /><div><b>Using Wispr Flow?</b><small>Focus a job text box and press your dictation shortcut.</small></div></div>
    </aside>
    <main className="workspace" id="content">
      <div className="top">
        <a href="/" className="mobile-brand"><BrandMark />KaamSaathi</a>
        <span className="desktop-crumb">{page === 'invoice' ? 'Invoice' : nav.find(entry => entry.page === page)?.label}</span>
        <div className="top-actions">
          <span className="workspace-label"><i /> Service professional workspace</span>
          {(install.canPrompt || install.ios) && <button className="button secondary install-button" onClick={() => {
            if (install.canPrompt) void install.install().then(accepted => setInstallHelp(!accepted))
            else setInstallHelp(!installHelp)
          }}><Download size={16} /> Install app</button>}
        </div>
      </div>
      <div className="content">
        {installHelp && <div className="connection-banner" role="status">{install.ios
          ? 'In Safari, tap Share, then Add to Home Screen.'
          : 'Use Install app in your browser menu when available.'}</div>}
        {!online && <div className="connection-banner" role="status">You’re offline. You can save a job description on this device and extract it when you reconnect.</div>}
        {online && <Notice message={error} />}
        {online && error && !health && <button className="button secondary" onClick={load}>Retry connection</button>}
        {online && loading && <p role="status" className="muted">Loading your ledger…</p>}
        {(!loading || !online) && page === 'dashboard' && <Dashboard data={data} today={today} available={!!health} navigate={navigate} open={open} />}
        {page === 'entry' && <JobEntry today={today} online={online} modelEnabled={health?.modelEnabled === true} onSaved={job => { updated(job); open(job) }} />}
        {!health && (!loading || !online) && (page === 'payments' || page === 'reminders') &&
          <section className="panel empty"><strong>Ledger unavailable</strong><p>Connect to KaamSaathi to view {page}.</p></section>}
        {page === 'payments' && health && <Payments jobs={data.jobs} open={open} />}
        {page === 'invoice' && selected && <Invoice key={selected.id} job={selected} today={today} reminders={data.reminders.filter(r => r.jobId === selected.id)}
          onBack={() => navigate(invoiceBack)} onUpdate={updated} onReminder={refresh} />}
        {page === 'reminders' && health && <>
          <div className="page-heading"><div><h1>Reminders</h1><p>Keep track of who to follow up with and when.</p></div></div>
          <section className="panel"><div className="panel-head"><div className="tabs" aria-label="Reminder status">{(['Active', 'Done'] as const).map(scope =>
            <button className={scope === reminderScope ? 'active' : ''} aria-pressed={scope === reminderScope} key={scope} onClick={() => setReminderScope(scope)}>{scope}</button>)}</div></div>
          <fieldset disabled={reminderBusy}><ReminderRows reminders={data.reminders.filter(r => r.done === (reminderScope === 'Done'))} today={today}
            open={id => { const job = data.jobs.find(j => j.id === id); if (job) open(job) }} done={id => void complete(id)} /></fieldset></section>
        </>}
      </div>
    </main>
  </div>
}
