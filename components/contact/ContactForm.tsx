'use client'

import { useRef, useState, useTransition } from 'react'
import { submitInquiry, type InquiryState } from '@/app/actions/inquiry'
import {
  INQUIRY_INTENTS,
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
import { trackLead } from '@/lib/analytics'
import styles from './ContactForm.module.css'

const initialState: InquiryState = { status: 'idle' }

export default function ContactForm() {
  const [pending, startTransition] = useTransition()
  const [state, setState] = useState<InquiryState>(initialState)
  const [intent, setIntent] = useState<string>('')
  const firedRef = useRef(false)

  // Identity fields — pre-filled from sessionStorage, saved on successful submit
  const [nameVal,  setNameVal]  = useState(() => readProfile().name)
  const [emailVal, setEmailVal] = useState(() => readProfile().email)
  const [phoneVal, setPhoneVal] = useState(() => readProfile().phone)

  // Location fields — Authorized Retailers only
  const [countryVal, setCountryVal] = useState('United States')
  const [cityVal,    setCityVal]    = useState('')
  const [stateVal,   setStateVal]   = useState('')

  const formRef = useRef<HTMLFormElement>(null)

  function formAction(formData: FormData) {
    startTransition(async () => {
      formData.set('attribution', getAttributionString())
      const result = await submitInquiry(state, formData)
      if (result.status === 'success' && !firedRef.current) {
        firedRef.current = true
        saveProfile({ name: nameVal, email: emailVal, phone: phoneVal })
        trackLead({ method: 'contact_page', intent, page_slug: 'contact' })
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

  const showDate     = APPOINTMENT_INTENTS.has(intent)
  const hideMessage  = HIDE_MESSAGE_INTENTS.has(intent)
  const msgRequired  = MESSAGE_REQUIRED_INTENTS.has(intent)
  const dateRequired = DATE_REQUIRED_INTENTS.has(intent)
  const showLocation = LOCATION_INTENTS.has(intent)
  const isUS         = countryVal === 'United States'

  if (state.status === 'success') {
    return (
      <div className={styles.success}>
        <h2>Thank you.</h2>
        <p>{state.message}</p>
      </div>
    )
  }

  return (
    <form ref={formRef} action={formAction} className={styles.form}>
      <input type="hidden" name="pageSlug" value="contact" />

      {state.status === 'error' && state.message && <p className={styles.formErr} role="alert">{state.message}</p>}

      <div className={styles.row}>
        <label className={styles.field}>
          <span>Name</span>
          <input
            className={state.fieldErrors?.name ? styles.inputErr : undefined}
            aria-invalid={!!state.fieldErrors?.name}
            name="name"
            value={nameVal}
            onChange={e => setNameVal(e.target.value)}
            required
            autoComplete="name"
          />
          {state.fieldErrors?.name && <em className={styles.err}>{state.fieldErrors.name}</em>}
        </label>
        <label className={styles.field}>
          <span>Email</span>
          <input
            className={state.fieldErrors?.email ? styles.inputErr : undefined}
            aria-invalid={!!state.fieldErrors?.email}
            name="email"
            type="email"
            value={emailVal}
            onChange={e => setEmailVal(e.target.value)}
            required
            autoComplete="email"
          />
          {state.fieldErrors?.email && <em className={styles.err}>{state.fieldErrors.email}</em>}
        </label>
      </div>

      <div className={styles.row}>
        <label className={styles.field}>
          <span>Phone <i>(optional)</i></span>
          <input
            className={state.fieldErrors?.phone ? styles.inputErr : undefined}
            aria-invalid={!!state.fieldErrors?.phone}
            name="phone"
            type="tel"
            value={phoneVal}
            onChange={e => setPhoneVal(e.target.value)}
            autoComplete="tel"
          />
          {state.fieldErrors?.phone && <em className={styles.err}>{state.fieldErrors.phone}</em>}
        </label>
        <label className={styles.field}>
          <span>How may we help? <span className={styles.req}>*</span></span>
          <select name="intent" value={intent} onChange={(e) => { setIntent(e.target.value); if (state.status !== 'idle') setState(initialState) }} required aria-invalid={!!state.fieldErrors?.intent}>
            <option value="">Select…</option>
            {INQUIRY_INTENTS.map((i) => (
              <option key={i} value={i}>{i}</option>
            ))}
          </select>
          {state.fieldErrors?.intent && <em className={styles.err}>{state.fieldErrors.intent}</em>}
        </label>
      </div>

      {showLocation && (
        <>
          <label className={styles.field}>
            <span>Country <i>(optional)</i></span>
            <select
              name="country"
              value={countryVal}
              onChange={e => setCountryVal(e.target.value)}
            >
              {COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          {isUS && (
            <div className={styles.row}>
              <label className={styles.field}>
                <span>City <i>(optional)</i></span>
                <input
                  name="city"
                  type="text"
                  value={cityVal}
                  onChange={e => setCityVal(e.target.value)}
                  placeholder="Your city"
                />
              </label>
              <label className={styles.field}>
                <span>State <i>(optional)</i></span>
                <select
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

      {showDate && (
        <label className={styles.field}>
          <span>Preferred date {dateRequired ? <span className={styles.req}>*</span> : <i>(optional)</i>}</span>
          <input
            className={state.fieldErrors?.preferredDate ? styles.inputErr : undefined}
            aria-invalid={!!state.fieldErrors?.preferredDate}
            name="preferredDate"
            type="date"
            required={dateRequired}
          />
          {state.fieldErrors?.preferredDate && <em className={styles.err}>{state.fieldErrors.preferredDate}</em>}
        </label>
      )}

      {!hideMessage && (
        <label className={styles.field}>
          <span>Message {msgRequired ? <span className={styles.req}>*</span> : <i>(optional)</i>}</span>
          <textarea
            className={state.fieldErrors?.message ? styles.inputErr : undefined}
            aria-invalid={!!state.fieldErrors?.message}
            name="message"
            rows={5}
            required={msgRequired}
          />
          {state.fieldErrors?.message && <em className={styles.err}>{state.fieldErrors.message}</em>}
        </label>
      )}

      <button className={styles.submit} type="submit" disabled={pending}>
        {pending ? 'Sending…' : 'Send Inquiry'}
      </button>
      <p className={styles.disclosure}>By submitting, you agree to our <a href="/privacy-policy">Privacy Policy</a>.</p>
    </form>
  )
}
