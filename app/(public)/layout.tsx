import Script from 'next/script'
import CookieConsentBanner from '@/app/components/CookieConsent'
import { Suspense } from 'react'
import GAListener from './GAListener'
import { DrawerProvider } from '@/components/layout/DrawerContext'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import NavMenuData from '@/components/layout/NavMenuData'
import InquiryDrawer from '@/components/layout/InquiryDrawer'
import ConciergeDrawer from '@/components/layout/ConciergeDrawer'
import SearchOverlay from '@/components/layout/SearchOverlay'
import Newsletter from '@/components/home/Newsletter'
import NewsletterPopup from '@/components/newsletter/NewsletterPopup'

// No getNonce() here, deliberately. Reading the nonce calls headers(), and that
// one call opts every route under this layout out of static rendering — see the
// CSP note in proxy.ts. The public policy allows these by host instead.

const GA4_ID = 'G-92GPTNTY00'
const FB_PIXEL_ID = '295592213952476'

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Zoho PageSense. This used to be an inline IIFE whose entire body was a
          document.createElement of this same script tag; loading it directly
          does the same job without needing an inline-script allowance, and puts
          the host in the CSP rather than relying on nonce propagation. */}
      <Script
        strategy="lazyOnload"
        src="https://cdn.pagesense.io/js/bezambarinc657/af612deebe1e409fa61ec529046df9f1.js"
      />

      {/* Zoho SalesIQ — Atelier Chat. Floating bubble bottom-right (shown since
          2026-12-24, Kevin); the Concierge drawer's "Atelier Chat" row also opens
          it (openChat in ConciergeDrawer.tsx). The bubble is kept clear of the
          newsletter popup and the collection Inquire bar in globals.css
          (#zsiq_float). Hosts are allowed in proxy.ts buildCsp(). */}
      <Script id="zsiq-init" strategy="afterInteractive">{`
        window.$zoho=window.$zoho||{};
        $zoho.salesiq=$zoho.salesiq||{ready:function(){}};
        // Apply the visitor's choice from our cookie banner (CookieConsent.tsx).
        $zoho.salesiq.afterReady=function(){
          try{ if(window.__baSiqConsent){ $zoho.salesiq.privacy.updateCookieConsent(window.__baSiqConsent); } }catch(e){}
        };
      `}</Script>
      <Script
        id="zsiqscript"
        strategy="lazyOnload"
        src="https://salesiq.zohopublic.com/widget?wc=siq85c240237042c855f25345f191e9e081f03943a9aa4f00c3c141772ca3305d92"
      />

      {/* GA4 — respects Consent Mode v2 default set in root layout */}
      <Script strategy="afterInteractive" src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`} />
      <Script id="gtag-init" strategy="afterInteractive">{`
        window.dataLayer=window.dataLayer||[];
        function gtag(){dataLayer.push(arguments);}
        gtag('js',new Date());
        gtag('config','${GA4_ID}',{send_page_view:true});
      `}</Script>

      {/* Facebook Pixel — custom audiences only (not WooCommerce pixel) */}
      <Script id="fb-pixel" strategy="afterInteractive">{`
        !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
        n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
        n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
        t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}
        (window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
        fbq('init','${FB_PIXEL_ID}');
        fbq('track','PageView');
      `}</Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img height="1" width="1" style={{display:'none'}}
          src={`https://www.facebook.com/tr?id=${FB_PIXEL_ID}&ev=PageView&noscript=1`}
          alt=""
        />
      </noscript>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'JewelryStore',
                '@id': 'https://www.bezambar.com/#business',
                name: 'Bez Ambar',
                legalName: 'Bez Ambar, Inc.',
                url: 'https://www.bezambar.com',
                description:
                  'Independent jewelry designer and maker based in Los Angeles. Designer of the Princess Cut. Creator of the patented Blaze® cut and the patent-pending Elysian Cut™.',
                logo: { '@type': 'ImageObject', url: 'https://www.bezambar.com/logo.svg', width: 200, height: 60 },
                address: {
                  '@type': 'PostalAddress',
                  streetAddress: '611 Wilshire Blvd #325',
                  addressLocality: 'Los Angeles',
                  addressRegion: 'CA',
                  postalCode: '90017',
                  addressCountry: 'US',
                },
                telephone: '+12136299191',
                email: 'bez@bezambar.com',
                foundingDate: '1979',
                founder: { '@id': 'https://www.bezambar.com/#bez' },
                sameAs: [
                  'https://www.instagram.com/bezambarjewelry/',
                  'https://www.pinterest.com/bezambarinc/',
                  'https://www.youtube.com/@BezAmbarInc/',
                  'https://www.tiktok.com/@bezambar',
                ],
              },
              {
                '@type': 'Person',
                '@id': 'https://www.bezambar.com/#bez',
                name: 'Bezalel Ambar',
                // "Betazel Ambar" is deliberate: an old Wikipedia misspelling some AI tools still have cached.
                alternateName: ['Bez Ambar', 'Betzalel Ambar', 'Betazel Ambar'],
                jobTitle: 'Founder and Jewelry Designer',
                description: 'Co-originator of the modern Princess cut diamond, creator of the Blaze cut.',
                worksFor: { '@id': 'https://www.bezambar.com/#business' },
                subjectOf: { '@type': 'WebPage', url: 'https://en.wikipedia.org/wiki/Princess_cut' },
                sameAs: ['https://www.linkedin.com/in/bez-ambar-869936a/'],
              },
            ],
          }),
        }}
      />
      <Suspense fallback={null}><GAListener /></Suspense>
      <DrawerProvider>
        <Header />
        {children}
        <Newsletter slim />
        <Footer />
        <NavMenuData />
        <InquiryDrawer />
        <ConciergeDrawer />
        <SearchOverlay />
        <CookieConsentBanner />
        <NewsletterPopup />
      </DrawerProvider>
    </>
  )
}
