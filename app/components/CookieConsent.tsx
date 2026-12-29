'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import * as CookieConsent from 'vanilla-cookieconsent'
import 'vanilla-cookieconsent/dist/cookieconsent.css'

declare function gtag(...args: unknown[]): void
declare global { interface Window { clarity?: (...args: unknown[]) => void } }

function updateGtagConsent(analyticsAccepted: boolean) {
  if (typeof gtag !== 'function') return
  const state = analyticsAccepted ? 'granted' : 'denied'
  gtag('consent', 'update', {
    analytics_storage: state,
    ad_storage: state,
    ad_user_data: state,
    ad_personalization: state,
  })
}

function updateClarityConsent(analyticsAccepted: boolean) {
  if (analyticsAccepted && typeof window.clarity === 'function') {
    window.clarity('consent')
  }
}

/**
 * Zoho SalesIQ live chat follows this banner (Zoho's own GDPR banner is off):
 * analytics accepted → SalesIQ analytics + performance cookies on; otherwise
 * neither. The choice is parked on window so the afterReady hook in
 * (public)/layout.tsx can apply it if the widget loads after consent fires.
 */
type SiqPrivacy = { updateCookieConsent?: (c: string[]) => void }
declare global {
  interface Window {
    __baSiqConsent?: string[]
    $zoho?: { salesiq?: { privacy?: SiqPrivacy } }
  }
}
function updateSalesIQConsent(analyticsAccepted: boolean) {
  const consent = analyticsAccepted ? ['analytics', 'performance'] : []
  window.__baSiqConsent = consent
  try {
    window.$zoho?.salesiq?.privacy?.updateCookieConsent?.(consent)
  } catch { /* widget not ready yet; afterReady applies it */ }
}

export default function CookieConsentBanner() {
  const pathname = usePathname()

  useEffect(() => {
    if (pathname?.startsWith('/client') || pathname?.startsWith('/admin')) return
    CookieConsent.run({
      onConsent: () => {
        const analyticsAccepted = CookieConsent.acceptedCategory('analytics')
        updateGtagConsent(analyticsAccepted)
        updateClarityConsent(analyticsAccepted)
        updateSalesIQConsent(analyticsAccepted)
      },
      onChange: ({ changedCategories }: { changedCategories: string[] }) => {
        if (changedCategories.includes('analytics')) {
          const analyticsAccepted = CookieConsent.acceptedCategory('analytics')
          updateGtagConsent(analyticsAccepted)
          updateClarityConsent(analyticsAccepted)
          updateSalesIQConsent(analyticsAccepted)
        }
      },
      guiOptions: {
        consentModal: {
          layout: 'bar',
          position: 'bottom center',
          flipButtons: false,
        },
        preferencesModal: {
          layout: 'box',
        },
      },
      categories: {
        necessary: {
          enabled: true,
          readOnly: true,
        },
        analytics: {
          enabled: true,
        },
      },
      language: {
        default: 'en',
        translations: {
          en: {
            consentModal: {
              title: '',
              description:
                'We use cookies to understand how our site is used and to improve your experience. <a href="/privacy-policy" class="cc__link">Privacy Policy</a>',
              acceptAllBtn: 'Accept All',
              acceptNecessaryBtn: 'Necessary Only',
              showPreferencesBtn: 'Manage',
            },
            preferencesModal: {
              title: 'Cookie Preferences',
              acceptAllBtn: 'Accept All',
              acceptNecessaryBtn: 'Necessary Only',
              savePreferencesBtn: 'Save Preferences',
              closeIconLabel: 'Close',
              sections: [
                {
                  title: 'Necessary Cookies',
                  description:
                    'These cookies are required for the site to function and cannot be disabled. They include session management and security.',
                  linkedCategory: 'necessary',
                },
                {
                  title: 'Analytics',
                  description:
                    'Helps us understand how the site is used: page views and session counts, plus visit analytics for our live chat (Zoho SalesIQ). Live chat itself works either way.',
                  linkedCategory: 'analytics',
                },
              ],
            },
          },
        },
      },
    })
  }, [pathname])

  return null
}
