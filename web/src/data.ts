export type Customer = { id: number; name: string; address: string; landmark: string }
export type Item = { label: string; amount: number }
export type Payment = { id: number; amount: number; method: string; date: string }
export type Job = {
  id: number; customer: Customer; service: string; date: string; notes: string
  total: number; paid: number; items: Item[]; payments: Payment[]
}
export type Reminder = {
  id: number; jobId: number; name: string; service: string; due: string; balance: number; done: boolean
}
export type Draft = {
  name: string; address: string; landmark: string; service: string; date: string; notes: string
  items: Item[]; advance: number; warnings: string[]
}
export type Review = {
  draft: Draft; matches: { customer: Customer; score: number; reasons: string[] }[]
  recommended: number
}
export type Health = { status: string; today: string; modelEnabled: boolean }

export async function api<T>(path: string, body?: object): Promise<T> {
  let response: Response
  try {
    response = await fetch('/api/' + path, body ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    } : { signal: AbortSignal.timeout(15_000) })
  } catch {
    throw new Error('Could not reach KaamSaathi. Check the connection and try again.')
  }
  const value = await response.json().catch(() => null)
  if (!response.ok || value === null) throw new Error(value?.error || 'Something went wrong. Try again.')
  return value as T
}

export const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong.'
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 })
export const money = (paise: number) => rupees.format(paise / 100)
export const invoiceNumber = (id: number) => 'KS-' + String(id).padStart(4, '0')
export const dateLabel = (date: string, locale = 'en-IN') => date ? new Intl.DateTimeFormat(locale, {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
}).format(new Date(date + 'T00:00:00Z')) : ''
export const localDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())

export function paise(text: string): number {
  const clean = text.trim()
  if (!/^\d{1,7}(?:\.\d{0,2})?$|^\.\d{1,2}$/.test(clean)) return 0
  const [whole, decimal = ''] = clean.split('.')
  return Number(whole) * 100 + Number(decimal.padEnd(2, '0'))
}

export function requestID() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('')
}

export const samples = [
  { label: 'Hinglish · fan repair', text: 'Aaj Shiv Mandir ke paas Sharma ji ke ghar fan repair kiya. Labour ₹350, capacitor ₹180, ₹300 advance mila.' },
  { label: 'हिन्दी · पंखे की मरम्मत', text: 'आज शिव मंदिर के पास शर्मा जी के घर पंखा ठीक किया। मज़दूरी तीन सौ पचास रुपये, कैपेसिटर एक सौ अस्सी रुपये, तीन सौ रुपये एडवांस मिले।' },
  { label: 'English · wiring', text: 'Yesterday I did wiring repair at Mehta ji’s home near Post Office. Labour ₹600, materials ₹250, received ₹400.' },
]

export function nextFriday(day: string) {
  const when = new Date(day + 'T00:00:00Z')
  const offset = (5 - when.getUTCDay() + 7) % 7 || 7
  when.setUTCDate(when.getUTCDate() + offset)
  return when.toISOString().slice(0, 10)
}
