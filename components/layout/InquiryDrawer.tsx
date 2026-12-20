'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { usePathname } from 'next/navigation'
import { useDrawers } from './DrawerContext'
import { submitInquiry, type InquiryState } from '@/app/actions/inquiry'
import { track, trackLead } from '@/lib/analytics'
import {
  INQUIRY_INTENTS,
  INTENT_HEADINGS,
  APPOINTMENT_INTENTS,
  HIDE_MESSAGE_INTENTS,
  MESSAGE_REQUIRED_INTENTS,
  DATE_REQUIRED_INTENTS,
  LOCATION_INTENTS,
  COUNTRIES,
  US_STATES,
} from '@/lib/data/inquiry-constants'
import { readProfile, saveProfile } from '@/lib/user-profile'
import { getAttributionString } from '@/lib/attribution'
import ConsentFields from '@/components/consent/ConsentFields'
import EmailHint, { useEmailField } from '@/components/consent/EmailHint'
import { defaultInquiryMessage } from '@/lib/data/inquiry-defaults'
import styles from './InquiryDrawer.module.css'

const initialState: InquiryState = { status: 'idle' }

interface InquiryPrefill {
  intent?: string
  title?: string
  sku?: string
  fromConcierge?: boolean
}

interface FormProps {
  prefill: InquiryPrefill
  pathname: string
  onClose: () => void
  /** 'contact_page' when rendered inline on /contact (no drawer chrome). */
  source?: 'inquiry_drawer' | 'contact_page'
  /** Hide the Tel/Atelier block (the contact page shows it elsewhere). */
  hideContactBlock?: boolean
  /** Label for the button on the success screen. */
  doneLabel?: string
}

export function InquiryForm({ prefill, pathname, onClose, source = 'inquiry_drawer', hideContactBlock = false, doneLabel = 'Close' }: FormProps) {
  const [pending, startTransition] = useTransition()
  const [state, setState] = useState<InquiryState>(initialState)
  const [intent, setIntent] = useState<string>(prefill.intent ?? '')
  const firedRef = useRef(false)

  // Identity fields — pre-filled from sessionStorage, saved on successful submit
  const [nameVal,  setNameVal]  = useState(() => readProfile().name)
  const emailField = useEmailField(() => readProfile().email)
  const emailVal = emailField.value
  // Email value the last error was raised for — once the visitor edits the
  // address, that stale error gives way to the live hint.
  const [emailErrFor, setEmailErrFor] = useState<string | null>(null)
  const [phoneVal, setPhoneVal] = useState(() => readProfile().phone)

  // Message: intent-specific default until the visitor types their own (then theirs wins).
  const [msgVal, setMsgVal] = useState('')
  const [msgTouched, setMsgTouched] = useState(false)
  const defaultMsg = defaultInquiryMessage(intent, { title: prefill.title, sku: prefill.sku })
  const shownMsg = msgTouched ? msgVal : defaultMsg

  // Optional marketing consent — temporarily disabled 2026-12-17
  // const [emailConsent, setEmailConsent] = useState(false)
  // const [smsConsent,   setSmsConsent]   = useState(false)

  // Location fields — Authorized Retailers only
  const [countryVal, setCountryVal] = useState('United States')
  const [cityVal,    setCityVal]    = useState('')
  const [stateVal,   setStateVal]   = useState('')

  const formRef = useRef<HTMLFormElement>(null)

  function formAction(formData: FormData) {
    setEmailErrFor(emailVal)
    if (emailVal.trim() && !emailField.check.valid) {
      setState({ status: 'error', message: 'Please check the highlighted fields.', fieldErrors: { email: emailField.check.error || 'A valid email is required' } })
      return
    }
    startTransition(async () => {
      formData.set('attribution', getAttributionString())
      const result = await submitInquiry(state, formData)
      if (result.status === 'success' && !firedRef.current) {
        firedRef.current = true
        saveProfile({ name: nameVal, email: emailVal, phone: phoneVal })
        trackLead({
          method: source,
          intent,
          sku: prefill.sku,
          page_slug: pathname.slice(1),
        })
        // const smsOk = smsConsent && phoneVal.replace(/\D/g, '').length >= 10
        // if (emailConsent || smsOk) {
        //   trackSignup({ method: emailConsent && smsOk ? 'email_sms' : smsOk ? 'sms' : 'email', form: 'inquiry_drawer', page_slug: pathname.slice(1) })
        // }
      }
      setState(result)
      if (result.status === 'error') {
        requestAnimationFrame(() => {
          const el = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        })
      }
    })
  }

  const emailErr     = emailErrFor === emailVal ? state.fieldErrors?.email : undefined
  const showDate     = APPOINTMENT_INTENTS.has(intent)
  const hideMessage  = HIDE_MESSAGE_INTENTS.has(intent)
  const msgRequired  = MESSAGE_REQUIRED_INTENTS.has(intent)
  const dateRequired = DATE_REQUIRED_INTENTS.has(intent)
  const showLocation = LOCATION_INTENTS.has(intent)
  const isUS         = countryVal === 'United States'
  const success      = state.status === 'success'

  return (
    <div className={styles.body}>
      <h2 id="inq-heading" className={styles.heading}>{INTENT_HEADINGS[intent] || 'Begin With Your Stone.'}</h2>
      <p className={styles.subhead}>
        {intent === 'Authorized Retailers'
          ? 'Bez Ambar is available through a select network of authorized retail partners worldwide. Share your location and we\'ll connect you directly.'
          : 'We respond personally within one business day.'}
      </p>

      {success ? (
        <div className={styles.success}>
          <p>{state.message}</p>
          <button className={styles.submit} onClick={onClose}>{doneLabel}</button>
        </div>
      ) : (
        <form
          ref={formRef}
          onSubmit={(e) => { e.preventDefault(); formAction(new FormData(e.currentTarget)) }}
          className={styles.form}
          noValidate
        >
          {/* onSubmit, not action={}: React 19 auto-resets a form after an action runs,
              which blanked the intent select (and the date) whenever a submit failed. */}
          <input type="hidden" name="sku"        value={prefill.sku   ?? ''} />
          <input type="hidden" name="pieceTitle"  value={prefill.title ?? ''} />
          <input type="hidden" name="pageSlug"    value={pathname.slice(1)} />

          {state.status === 'error' && state.message && (
            <p className={styles.formErr} role="alert">{state.message}</p>
          )}

          {/* Row 1: Name + Email */}
          <div className={styles.formRow}>
            <label className={styles.field}>
              <span className={styles.label}>Your Name</span>
              <input
                className={`${styles.input}${state.fieldErrors?.name ? ` ${styles.inputErr}` : ''}`}
                aria-invalid={!!state.fieldErrors?.name}
                name="name"
                type="text"
                value={nameVal}
                onChange={e => setNameVal(e.target.value)}
                placeholder="First and Last"
                required
                autoComplete="name"
              />
              {state.fieldErrors?.name && <em className={styles.err}>{state.fieldErrors.name}</em>}
            </label>
            <label className={styles.field}>
              <span className={styles.label}>Email Address</span>
              <input
                className={`${styles.input}${emailErr || emailField.invalid ? ` ${styles.inputErr}` : ''}`}
                name="email"
                type="email"
                {...emailField.inputProps}
                aria-invalid={!!emailErr || emailField.invalid}
                placeholder="you@email.com"
                required
                autoComplete="email"
              />
              {emailErr
                ? <em className={styles.err}>{emailErr}</em>
                : <EmailHint field={emailField} />}
            </label>
          </div>

          {/* Row 2: Phone + How Can We Help */}
          <div className={styles.formRow}>
            <label className={styles.field}>
              <span className={styles.label}>
                Phone <span className={styles.optional}>(optional)</span>
              </span>
              <input
                className={`${styles.input}${state.fieldErrors?.phone ? ` ${styles.inputErr}` : ''}`}
                aria-invalid={!!state.fieldErrors?.phone}
                name="phone"
                type="tel"
                value={phoneVal}
                onChange={e => setPhoneVal(e.target.value)}
                placeholder="(xxx) xxx-xxxx"
                autoComplete="tel"
              />
              {state.fieldErrors?.phone && <em className={styles.err}>{state.fieldErrors.phone}</em>}
            </label>
            <label className={styles.field}>
              <span className={styles.label}>How Can We Help <span className={styles.req}>*</span></span>
              <select
                className={`${styles.input} ${styles.select}${state.fieldErrors?.intent ? ` ${styles.inputErr}` : ''}`}
                aria-invalid={!!state.fieldErrors?.intent}
                name="intent"
                value={intent}
                onChange={(e) => { setIntent(e.target.value); if (state.status !== 'idle') setState(initialState) }}
                required
              >
                <option value="">Select…</option>
                {INQUIRY_INTENTS.map((i) => (
                  <option key={i} value={i}>{i}</option>
                ))}
              </select>
              {state.fieldErrors?.intent && <em className={styles.err}>{state.fieldErrors.intent}</em>}
            </label>
          </div>

          {/* Location — Authorized Retailers only */}
          {showLocation && (
            <>
              <label className={styles.field}>
                <span className={styles.label}>
                  Country <span className={styles.optional}>(optional)</span>
                </span>
                <select
                  className={`${styles.input} ${styles.select}`}
                  name="country"
                  value={countryVal}
                  onChange={e => setCountryVal(e.target.value)}
                >
                  {COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              {isUS && (
                <div className={styles.formRow}>
                  <label className={styles.field}>
                    <span className={styles.label}>
                      City <span className={styles.optional}>(optional)</span>
                    </span>
                    <input
                      className={styles.input}
                      name="city"
                      type="text"
                      value={cityVal}
                      onChange={e => setCityVal(e.target.value)}
                      placeholder="Your city"
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.label}>
                      State <span className={styles.optional}>(optional)</span>
                    </span>
                    <select
                      className={`${styles.input} ${styles.select}`}
                      name="state"
                      value={stateVal}
                      onChange={e => setStateVal(e.target.value)}
                    >
                      <option value="">Select…</option>
                      {US_STATES.map(s => <option key={s.abbr} value={s.abbr}>{s.name}</option>)}
                    </select>
                  </label>
                </div>
              )}
            </>
          )}

          {/* Message */}
          {!hideMessage && (
            <label className={styles.field}>
              <span className={styles.label}>
                Message {msgRequired ? <span className={styles.req}>*</span> : <span className={styles.optional}>(optional)</span>}
              </span>
              <textarea
                className={`${styles.input} ${styles.textarea}${!msgTouched && defaultMsg ? ` ${styles.textareaDefault}` : ''}${state.fieldErrors?.message ? ` ${styles.inputErr}` : ''}`}
                aria-invalid={!!state.fieldErrors?.message}
                name="message"
                rows={3}
                required={msgRequired}
                placeholder="Tell us about your stone, or the one you're dreaming of…"
                value={shownMsg}
                // Prefilled text is a suggestion: the first keystroke replaces it
                // (the whole default is selected on focus), and leaving the field
                // empty restores it.
                onFocus={e => {
                  if (!msgTouched && defaultMsg) {
                    const el = e.currentTarget
                    requestAnimationFrame(() => el.select())
                  }
                }}
                onChange={e => { setMsgTouched(true); setMsgVal(e.target.value) }}
                onBlur={() => { if (msgTouched && !msgVal.trim()) { setMsgTouched(false); setMsgVal('') } }}
              />
              {state.fieldErrors?.message && <em className={styles.err}>{state.fieldErrors.message}</em>}
            </label>
          )}

          {/* Preferred Date — appointments only */}
          {showDate && (
            <label className={styles.field}>
              <span className={styles.label}>
                Preferred Date {dateRequired ? <span className={styles.req}>*</span> : <span className={styles.optional}>(optional)</span>}
              </span>
              <input
                className={`${styles.input}${state.fieldErrors?.preferredDate ? ` ${styles.inputErr}` : ''}`}
                aria-invalid={!!state.fieldErrors?.preferredDate}
                name="preferredDate"
                type="date"
                required={dateRequired}
              />
              {state.fieldErrors?.preferredDate && <em className={styles.err}>{state.fieldErrors.preferredDate}</em>}
            </label>
          )}

          {/* ConsentFields temporarily hidden — Tiwsday 2026-12-17
          <ConsentFields
            email={emailConsent}
            sms={smsConsent}
            onEmail={setEmailConsent}
            onSms={setSmsConsent}
            phone={phoneVal}
          /> */}

          <div className={styles.submitBar}>
            <p className={styles.privacy}>Your enquiry is private and handled directly by Bez&rsquo;s team.</p>
            <p className={styles.privacy}>By submitting, you agree to our <a href="/privacy-policy">Privacy Policy</a>.</p>
            <button className={styles.submit} type="submit" disabled={pending}>
              {pending ? 'Sending…' : 'Send Inquiry'}
            </button>
            {!hideContactBlock && <div className={styles.contact}>
              <hr className={styles.contactRule} />
              <div className={styles.contactRow}>
                <span className={styles.contactLabel}>Tel</span>
                <a href="tel:2136299191" className={styles.contactValue}>(213) 629-9191</a>
              </div>
              <div className={styles.contactRow}>
                <span className={styles.contactLabel}>Atelier</span>
                <span className={styles.contactValue}>
                  611 Wilshire Blvd<br />Los Angeles, CA 90017
                </span>
              </div>
            </div>}
          </div>
        </form>
      )}
    </div>
  )
}

/** Right-panel slide-in inquiry form. Matches Astro #inquiry-drawer / .ba-drawer */
export default function InquiryDrawer() {
  const { active, close, openConcierge, inquiryPrefill } = useDrawers()
  const pathname = usePathname()
  const open = active === 'inquiry'
  const [openKey, setOpenKey] = useState(0)

  // Bump key each time the drawer opens → InquiryForm remounts with fresh state,
  // so a second product inquiry never shows the previous submission's success screen.
  useEffect(() => {
    if (open) {
      setOpenKey((k) => k + 1)
      track(
        'inquiry_open',
        { intent: inquiryPrefill.intent ?? '', sku: inquiryPrefill.sku ?? '' },
        { fb: ['Contact'], clarity: 'inquiry_open' },
      )
    }
  }, [open, inquiryPrefill.intent, inquiryPrefill.sku])

  const showBack = !!inquiryPrefill.fromConcierge

  function handleBack() {
    close()
    openConcierge()
  }

  return (
    <>
      <div className={`${styles.scrim} ${open ? styles.scrimOpen : ''}`} onClick={close} aria-hidden />
      <aside
        className={`${styles.drawer} ${open ? styles.open : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="inq-heading"
        aria-hidden={!open}
        inert={!open}
      >
        <div className={styles.panel}>
          {/* Back + Close bar */}
          <div className={styles.bar}>
            {showBack ? (
              <button className={styles.backBtn} onClick={handleBack} aria-label="Back to concierge">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>Back</span>
              </button>
            ) : (
              <span />
            )}
            <button className={styles.close} onClick={close} aria-label="Close inquiry panel">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
                <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <div className={styles.scrollZone}>
            {/* Context panel — "Inquiring about <piece>" */}
            {inquiryPrefill.title && (
              <div className={styles.context}>
                <p className={styles.contextLabel}>Inquiring about</p>
                <p className={styles.contextTitle}>
                  {inquiryPrefill.title}
                  {inquiryPrefill.sku ? ` · ${inquiryPrefill.sku}` : ''}
                </p>
              </div>
            )}

            {/* Keyed so the form remounts (fresh state) on every open */}
            <InquiryForm
              key={openKey}
              prefill={inquiryPrefill}
              pathname={pathname ?? ''}
              onClose={close}
            />
          </div>
        </div>
      </aside>
    </>
  )
}
