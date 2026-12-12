import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, Globe, Info, Send } from 'lucide-react'
import { useT } from '../lib/i18n.js'

const SUBJECTS = ['fb.subj1', 'fb.subj2', 'fb.subj3', 'fb.subj4', 'fb.subj5']

const ENDPOINT = 'https://formspree.io/f/meakejnj'
const MIN_CHARS = 10
const REDIRECT_MS = 5000
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/**
 * Three-step contact wizard (identity -> message -> summary) inside one elevated
 * card. State lives in the page, so moving back never loses what was typed.
 * Submitting posts plain application/json to Formspree (text only, no files on
 * the free tier), then a thank-you popup redirects home after five seconds.
 */
export default function FeedbackPage() {
  const { t } = useT()
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [stepError, setStepError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showThanks, setShowThanks] = useState(false)
  const timer = useRef(null)

  useEffect(() => {
    if (!showThanks) return undefined
    timer.current = setTimeout(() => navigate('/'), REDIRECT_MS)
    return () => clearTimeout(timer.current)
  }, [showThanks, navigate])

  const subjectLabel = subject ? t(subject) : ''
  const nameOk = name.trim().length > 0
  const emailOk = EMAIL_RE.test(email.trim())
  const messageOk = message.trim().length >= MIN_CHARS

  const nextFromIdentity = () => {
    if (!nameOk || !emailOk || !subject) {
      setStepError(!nameOk || !subject ? t('fb.fillRequired') : t('fb.emailBad'))
      return
    }
    setStepError('')
    setStep(2)
  }

  const submit = async (e) => {
    e.preventDefault()
    setSubmitError('')

    /* text only: Formspree's free tier does not accept file parts */
    const payload = {
      name: name.trim(),
      email: email.trim(),
      subject: subjectLabel,
      _subject: `[ByteDoc Feedback] ${subjectLabel} - ${name.trim()}`,
      message: message.trim(),
    }

    setIsSubmitting(true)
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        /* show what Formspree actually complained about when it says so */
        setSubmitError(data?.errors?.[0]?.message || `Formspree ${res.status}`)
        return
      }
      /* back to a clean wizard before the popup appears */
      setName('')
      setEmail('')
      setSubject('')
      setMessage('')
      setStepError('')
      setSubmitError('')
      setStep(1)
      setShowThanks(true)
    } catch {
      /* network failure: keep the draft so the visitor can retry */
      setSubmitError(t('fb.sendFail'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const field = 'h-[50px] w-full rounded-xl border border-gray-300 bg-white px-4 text-[15.5px] text-[#0F172A] outline-none transition-colors focus:border-[#2563EB]'
  const area = 'w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-[15.5px] text-[#0F172A] outline-none transition-colors focus:border-[#2563EB]'
  const label = 'mb-2.5 block text-[15.5px] font-bold text-[#1E293B]'
  const star = <span className="text-red-500">*</span>
  const backLink = (
    <button
      type="button"
      onClick={() => setStep((s) => s - 1)}
      className="text-[15px] font-semibold text-[#475569] underline transition-colors hover:text-[#1E293B]"
    >
      {t('fb.prev')}
    </button>
  )

  return (
    <div className="w-full bg-[#F8FAFC]">
      <div className="mx-auto flex w-full max-w-[1380px] flex-col gap-14 px-6 py-16 md:px-14 md:py-24 lg:flex-row lg:items-center lg:justify-between lg:gap-24 lg:px-20">
        {/* left: what this page is for */}
        <div className="w-full lg:w-[44%]">
          <h1 className="mb-6 text-[44px] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#1E293B] sm:text-[52px] lg:text-[60px]">
            {t('fb.title')}
          </h1>
          <p className="mb-6 max-w-md text-[19px] font-normal leading-[1.55] text-[#475569] sm:text-[21px] lg:text-[23px]">{t('fb.lead')}</p>
          <p className="max-w-md text-[14px] leading-relaxed text-[#64748B]">{t('fb.privacyNote')}</p>
        </div>

        {/* right: the wizard */}
        <div className="w-full max-w-[640px] lg:w-[52%]">
          <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-[0_12px_45px_rgba(15,23,42,0.08)] sm:p-11">
            {step === 1 && (
              <div>
                <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className={label}>
                      {t('fb.nameLabel')} {star}
                    </span>
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('fb.namePh')} required maxLength={80} className={field} />
                  </label>
                  <label className="block">
                    <span className={label}>
                      {t('fb.emailLabel')} {star}
                    </span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t('fb.emailPh')}
                      required
                      aria-invalid={!emailOk && email.length > 0}
                      className={`${field} ${!emailOk && email.length > 0 ? 'border-rose-400' : ''}`}
                    />
                  </label>
                </div>

                <span className={label}>
                  {t('fb.subjectLabel')} {star}
                </span>
                <div className="relative mb-7">
                  <Globe size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    aria-label={t('fb.subjectLabel')}
                    className={`${field} appearance-none pl-11 pr-11`}
                  >
                    <option value="">{t('fb.subjectPh')}</option>
                    {SUBJECTS.map((k) => (
                      <option key={k} value={k}>
                        {t(k)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                </div>

                {stepError && <p className="mb-4 text-[13.5px] font-semibold text-rose-600">{stepError}</p>}

                <div className="flex justify-end">
                  <button type="button" onClick={nextFromIdentity} className="btn-gold inline-flex items-center justify-center gap-2.5 rounded-xl px-8 py-3.5 text-[15.5px] font-bold">
                    {t('fb.next')}
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <span className="mb-3 block text-[18px] font-bold text-[#1E293B]">
                  {t('fb.message')} {star}
                </span>

                <div className="relative">
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={5}
                    required
                    aria-invalid={!messageOk}
                    placeholder={t('fb.messagePh')}
                    className={`${area} resize-y p-4 ${!messageOk && message.length > 0 ? 'border-rose-400' : ''}`}
                  />
                </div>

                <div className="mt-2.5 flex items-center gap-2 text-[13.5px] text-[#475569]">
                  <Info size={15} className="shrink-0 text-gray-400" aria-hidden="true" />
                  {t('fb.min10')}
                </div>

                <div className="mt-7 flex items-center justify-end gap-6">
                  {backLink}
                  <button type="button" onClick={() => setStep(3)} disabled={!messageOk} className="btn-gold inline-flex items-center justify-center gap-2.5 rounded-xl px-8 py-3.5 text-[15.5px] font-bold">
                    {t('fb.next')}
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <form onSubmit={submit}>
                <h2 className="mb-4 text-[19px] font-bold text-[#1E293B]">{t('fb.summary')}</h2>

                <div className="mb-4 space-y-2.5 rounded-xl bg-[#F4F6FA] p-5 text-[14.5px] text-[#334155]">
                  <p>
                    <span className="font-bold text-[#1E293B]">{t('fb.sumName')}</span> {name.trim()}
                  </p>
                  <p>
                    <span className="font-bold text-[#1E293B]">{t('fb.sumEmail')}</span> {email.trim()}
                  </p>
                  <p>
                    <span className="font-bold text-[#1E293B]">{t('fb.sumSubject')}</span> {subjectLabel}
                  </p>
                </div>

                <div className="mb-7 rounded-xl bg-[#F4F6FA] p-5 text-[14.5px] text-[#334155]">
                  <p className="mb-2 font-bold text-[#1E293B]">{t('fb.sumExtra')}</p>
                  <p className="leading-relaxed">
                    &bull; <span className="font-bold text-[#1E293B]">{t('fb.sumMessage')}</span> {message.trim()}
                  </p>
                </div>

                {submitError && <p className="mb-4 text-[13.5px] font-semibold text-rose-600">{submitError}</p>}

                <div className="flex items-center justify-end gap-6">
                  {backLink}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-gold inline-flex items-center justify-center gap-2.5 rounded-xl px-8 py-3.5 text-[15.5px] font-bold"
                  >
                    <Send size={17} className={isSubmitting ? 'plane-fly' : ''} aria-hidden="true" />
                    {isSubmitting ? t('fb.sending') : t('fb.send')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {showThanks && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-live="polite">
          <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-2xl">
            <div className="check-pop mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path className="check-draw" d="M8 16.5 L14 22 L24 10.5" />
              </svg>
            </div>
            <h2 className="text-[21px] font-extrabold tracking-tight text-[#0F172A]">{t('fb.okTitle')}</h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-[#475569]">{t('fb.okBody')}</p>
          </div>
        </div>
      )}
    </div>
  )
}
