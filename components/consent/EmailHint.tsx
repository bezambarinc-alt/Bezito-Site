'use client'

import { useMemo, useState } from 'react'
import { checkEmail } from '@/lib/email-check'
import styles from './EmailHint.module.css'

/**
 * Live email feedback for public forms.
 * - Format errors appear once the visitor leaves the field (or has typed a
 *   complete-looking address), then update live as they correct it.
 * - Typo suggestions ("Did you mean …@gmail.com?") appear as soon as the domain
 *   looks finished; one tap applies it.
 * Usage: const email = useEmailField(); <input {...email.inputProps} /> <EmailHint field={email} />
 */
export function useEmailField(initial: string | (() => string) = '') {
  const [value, setValue] = useState(initial)
  const [blurred, setBlurred] = useState(false)
  const check = useMemo(() => checkEmail(value), [value])
  const showError = !!check.error && (blurred || /\.[a-z]{2,}$/i.test(value.trim()))
  return {
    value,
    setValue,
    check,
    showError,
    invalid: showError,
    inputProps: {
      value,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value),
      onBlur: () => setBlurred(true),
      'aria-invalid': showError,
    },
  }
}

export type EmailField = ReturnType<typeof useEmailField>

export default function EmailHint({ field, theme = 'light' }: { field: EmailField; theme?: 'light' | 'dark' }) {
  const { check, showError, setValue } = field
  if (!showError && !check.suggestion) return null
  return (
    <span className={`${styles.hint} ${theme === 'dark' ? styles.dark : ''}`} role="status" aria-live="polite">
      {showError ? (
        <span className={styles.err}>{check.error}</span>
      ) : (
        <>
          Did you mean{' '}
          <button type="button" className={styles.fix} onClick={() => setValue(check.suggestion)}>
            {check.suggestion}
          </button>
          ?
        </>
      )}
    </span>
  )
}
