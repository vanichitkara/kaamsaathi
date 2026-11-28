import { useEffect, useState } from 'react'

const transcriptKey = 'kaamsaathi-job-transcript'

export function readTranscript() {
  try { return (localStorage.getItem(transcriptKey) ?? '').slice(0, 5000) }
  catch { return '' }
}

export function saveTranscript(value: string) {
  try {
    if (value) localStorage.setItem(transcriptKey, value)
    else localStorage.removeItem(transcriptKey)
    return true
  } catch { return false }
}

export function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    update()
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

interface InstallEvent extends Event {
  prompt(): Promise<unknown>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const standalone = () => matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

// Register before rendering so Chromium's deferred prompt survives React mounting.
let installEvent: InstallEvent | undefined
if (import.meta.env.PROD && window.isSecureContext) {
  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault()
    installEvent = event as InstallEvent
    window.dispatchEvent(new Event('kaamsaathi-install-ready'))
  })
  window.addEventListener('appinstalled', () => {
    installEvent = undefined
    window.dispatchEvent(new Event('kaamsaathi-install-ready'))
  })
  if ('serviceWorker' in navigator) {
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(error => {
      console.warn('KaamSaathi could not enable offline access.', error)
    })
  }
}

export function useInstall() {
  const [prompt, setPrompt] = useState(() => installEvent)
  useEffect(() => {
    const update = () => setPrompt(installEvent)
    window.addEventListener('kaamsaathi-install-ready', update)
    update()
    return () => window.removeEventListener('kaamsaathi-install-ready', update)
  }, [])

  const ios = import.meta.env.PROD && window.isSecureContext && !standalone() &&
    (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1))

  async function install() {
    if (!prompt) return false
    installEvent = undefined
    setPrompt(undefined)
    try {
      await prompt.prompt()
      return (await prompt.userChoice).outcome === 'accepted'
    } catch { return false }
  }

  return { canPrompt: !!prompt, ios, install }
}
