import { useEffect, useRef, type ReactNode } from 'react'
import { Timer, ChartNoAxesColumnIncreasing, CalendarDays, Settings, Leaf } from 'lucide-react'
import type { Page } from '../../app/navigation'
import { useI18n } from '../../useI18n'
interface Props { page: Page; onPageChange: (page: Page) => void; children: ReactNode }
export default function AppShell({ page, onPageChange, children }: Props) {
  const { tr, language } = useI18n()
  const inMuse = page === 'muse'
  const items = [
    { page: 'focus' as const, label: tr('Focus', 'سەرنج'), icon: Timer },
    { page: 'plan' as const, label: tr('Plan', 'پلان'), icon: CalendarDays },
    { page: 'progress' as const, label: tr('Progress', 'پێشکەوتن'), icon: ChartNoAxesColumnIncreasing },
    { page: 'settings' as const, label: tr('Settings', 'ڕێکخستنەکان'), icon: Settings },
  ]
  const shell = useRef<HTMLDivElement>(null)
  const main = useRef<HTMLElement>(null)
  const previousPage = useRef(page)
  useEffect(() => {
    window.scrollTo(0, 0)
    if (previousPage.current !== page) main.current?.focus({ preventScroll: true })
    previousPage.current = page
  }, [page])
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const update = () => {
      const field = document.activeElement
      const editing = field instanceof HTMLTextAreaElement || (field instanceof HTMLInputElement &&
        ['text', 'email', 'password', 'search', 'number', 'url', 'tel'].includes(field.type))
      shell.current?.toggleAttribute('data-keyboard', editing && window.innerHeight - viewport.height > 100)
    }
    viewport.addEventListener('resize', update)
    document.addEventListener('focusin', update)
    document.addEventListener('focusout', update)
    return () => {
      viewport.removeEventListener('resize', update)
      document.removeEventListener('focusin', update)
      document.removeEventListener('focusout', update)
    }
  }, [])
  return <div ref={shell} className={inMuse ? "calm-app calm-app--muse" : "calm-app"}>
    <a className="skip-link" href="#focus-main">{tr('Skip to content', 'بڕۆ بۆ ناوەڕۆک')}</a>
    <header className="calm-topbar">
      <button className="calm-brand" onClick={() => onPageChange('focus')} aria-label={tr('Focus home', 'سەرەکی سەرنج')}><span><Leaf size={22} /></span>focus<span className="brand-dot">.</span></button>
      <div className="experience-switch" role="group" aria-label={tr('Experience','ئەزموون')}><button aria-pressed={!inMuse} onClick={() => onPageChange('focus')}>FOCUS</button><button aria-pressed={inMuse} onClick={() => onPageChange('muse')}>MUSE</button></div>
      <nav hidden={inMuse} className="calm-nav" aria-label={tr('Main navigation', 'ڕێنیشاندەری سەرەکی')}>{items.map(({ page: target, label, icon: Icon }) => <button key={target} aria-current={(page === target || (page === 'league' && target === 'progress')) ? 'page' : undefined} onClick={() => onPageChange(target)}><Icon size={19} /><span>{label}</span></button>)}</nav>
      <span className="calm-date">{new Date().toLocaleDateString(language === 'ku' ? 'ckb-IQ' : 'en-US', { month: 'short', day: 'numeric' })}</span>
    </header>
    <main ref={main} id="focus-main" className="calm-content" tabIndex={-1}>{children}</main>
  </div>
}
