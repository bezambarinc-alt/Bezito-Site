import type { Metadata } from 'next'
import styles from '../legal.module.css'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Bez Ambar Inc. data use and security policy. How we collect, use, and protect your personal information.',
}

const UPDATED = '2026-12-04'

export default function PrivacyPolicyPage() {
  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <h1 className={styles.title}>Privacy Policy</h1>
        <p className={styles.meta}>Bez Ambar Inc. — Data Use &amp; Security Policy · Last updated: {UPDATED}</p>

        <section className={styles.section}>
          <h2>Overview</h2>
          <p>
            The website located at bezambar.com (the &ldquo;Site&rdquo;) is operated by Bez Ambar Inc. (&ldquo;Bez Ambar,&rdquo; &ldquo;we,&rdquo; &ldquo;us,&rdquo; or &ldquo;our&rdquo;).
            This Bez Ambar Data Use &amp; Security Policy (&ldquo;Privacy Policy&rdquo;) covers information collected or submitted by you through the Site.
            By using or accessing the Site, you accept the terms of this Privacy Policy and the{' '}
            <a href="/terms">Terms of Service</a> of this website.
          </p>
          <p>
            Our goal is to provide you with relevant information about our jewelry and services.
            To do so, we (or third parties on our behalf) may collect personal information about you, as well as information about your interaction with the Site.
            Because we value your privacy, we have implemented policies and procedures to safeguard this information.
            As the Site develops, this policy may change — we encourage you to review it periodically.
          </p>
        </section>

        <section className={styles.section}>
          <h2>1. Who We Are</h2>
          <p>
            Bez Ambar Inc. operates bezambar.com. Our atelier is located at 611 Wilshire Blvd, Los Angeles, CA 90017.
            You can reach us at <a href="mailto:bez@bezambar.com">bez@bezambar.com</a> or{' '}
            <a href="tel:2136299191">(213) 629-9191</a>.
          </p>
        </section>

        <section className={styles.section}>
          <h2>2. Information We Collect</h2>
          <p>We collect information you provide directly to us:</p>
          <ul>
            <li><strong>Contact and inquiry forms:</strong> name, email address, phone number, and message content</li>
            <li><strong>Consultation requests:</strong> scheduling information and design preferences you share with us</li>
            <li><strong>Special occasions:</strong> birthdays, anniversaries, or other meaningful dates you share so we can provide relevant service and offer timely reminders for special pieces</li>
            <li><strong>Communications:</strong> emails and messages you send us</li>
            <li><strong>Marketing sign-ups:</strong> your email address and, if you opt in to text messages, your mobile number — together with a record of your consent (date and time, the page you signed up on, your IP address, and the exact wording you agreed to)</li>
          </ul>
          <p>We also collect information automatically when you visit our site:</p>
          <ul>
            <li>Pages visited, time on site, and referring URLs (via first-party analytics)</li>
            <li>Device type, browser, and operating system</li>
            <li>IP address and approximate location</li>
            <li>Internet Service Provider (ISP) and clickstream data</li>
          </ul>
          <p>We only use this information to provide our goods or services to you and to improve your experience with our site.</p>
        </section>

        <section className={styles.section}>
          <h2>3. How We Use Your Information</h2>
          <ul>
            <li>To respond to your inquiries and consultation requests</li>
            <li>To provide customer service and follow up on orders or commissions</li>
            <li>To send you relevant communications about our collection (only with your consent)</li>
            <li>To provide personalized outreach around important dates you have shared with us</li>
            <li>To improve our website and understand how visitors engage with our content</li>
            <li>To customize your website experience and make our communications more relevant</li>
            <li>To comply with legal obligations</li>
          </ul>
        </section>

        <section className={styles.section}>
          <h2>4. Sharing Your Information</h2>
          <p>We will not sell your personal information to any third parties. We may share your information with:</p>
          <ul>
            <li><strong>Service providers:</strong> email and text-message delivery, customer relationship management, analytics, and payment processing — only as necessary to provide our services. All third parties who work on our behalf agree to safeguard your information and not use it to contact you independently.</li>
            <li><strong>Business transfers:</strong> in the event Bez Ambar Inc. is acquired or merges with another company, your information may transfer as part of that transaction. We will provide prominent notice on the Site if this occurs.</li>
            <li><strong>Legal requirements:</strong> if required by law, court order, subpoena, or to protect our rights. We will attempt to provide notice to you in such an event.</li>
          </ul>
          <p>
            <strong>Mobile information is never shared.</strong> We do not sell, rent or share mobile phone numbers or SMS opt-in data and consent with third parties or affiliates for their marketing or promotional purposes.
            Text-messaging originator opt-in data and consent are excluded from all of the information-sharing categories described in this policy.
          </p>
        </section>

        <section className={styles.section} id="email-marketing">
          <h2>5. Email Marketing</h2>
          <p>
            If you check the email box on one of our forms or sign up for our newsletter, we will send you emails about our collections, events and offers.
            Newsletter sign-ups receive a confirmation email first; you are only added once you confirm.
            Every marketing email includes an unsubscribe link, and we honor unsubscribe requests promptly and in any case within 10 business days.
            Transactional and service emails about your inquiries or orders may continue. We do not sell your email address.
          </p>
        </section>

        <section className={styles.section} id="text-messaging">
          <h2>6. Text Messaging (SMS)</h2>
          <p>
            If you opt in, Bez Ambar will send recurring marketing text messages — such as new collections, private appointments, events and offers — to the mobile number you provide.
            Message frequency varies (up to 4 messages per month). Message and data rates may apply. Consent is not a condition of any purchase.
          </p>
          <p>
            You can opt out at any time by replying STOP, QUIT, END, REVOKE, OPT OUT, CANCEL or UNSUBSCRIBE; you will receive one confirmation and no further marketing texts.
            Reply HELP, email <a href="mailto:service@bezambar.com">service@bezambar.com</a> or call <a href="tel:2136299191">(213) 629-9191</a> for help.
            Carriers are not liable for delayed or undelivered messages.
          </p>
          <p>
            We do not sell, rent or share mobile phone numbers or SMS opt-in data and consent with third parties or affiliates for their marketing or promotional purposes.
            We use service providers (such as our messaging platform) only to deliver messages on our behalf.
            We keep a record of your consent (date, time, source page and the wording you agreed to) to document compliance.
          </p>
        </section>

        <section className={styles.section}>
          <h2>7. Cookies and Tracking</h2>
          <p>
            We use cookies and similar technologies to understand how our site is used and to improve it.
            We use Google Analytics, Microsoft Clarity and Zoho PageSense for site analytics, and the Meta (Facebook) pixel to measure and reach audiences for our own advertising.
            We also log page views, session counts and referral sources to our own systems.
            We do not sell your personal information. Advertising storage in Google&rsquo;s consent mode is off by default.
          </p>
          <p>
            A <code>ba_sid</code> session cookie (30-minute window) is set to count unique visits and correlate page views within a session. No personal information is stored in this cookie.
            You may manage your cookie preferences at any time using the consent banner or by adjusting your browser settings; the site remains fully functional without analytics cookies.
          </p>
        </section>

        <section className={styles.section}>
          <h2>8. Your Rights (California / CCPA)</h2>
          <p>If you are a California resident, you have the right to:</p>
          <ul>
            <li>Know what personal information we collect and how we use it</li>
            <li>Request deletion of your personal information</li>
            <li>Opt out of the sale of your personal information (we do not sell it)</li>
            <li>Non-discrimination for exercising your privacy rights</li>
          </ul>
          <p>
            To exercise these rights, contact us at{' '}
            <a href="mailto:bez@bezambar.com?subject=Privacy%20Request">bez@bezambar.com</a> with the subject line &ldquo;Privacy Request,&rdquo;
            or visit our <a href="/legal/ccpa-opt-out">CCPA Opt-Out page</a>.
          </p>
          <p>
            California residents may also request information about disclosures of personal information to third parties for their direct-marketing purposes (Cal. Civ. Code &sect; 1798.83) by contacting us at the address above.
          </p>
        </section>

        <section className={styles.section}>
          <h2>9. Data Retention</h2>
          <p>
            We retain your information for as long as necessary to fulfill the purposes described in this policy, or as required by law.
            Inquiry and contact data is typically retained for 3 years unless you request deletion.
            Marketing consent records (email and text) are kept for as long as you remain subscribed plus up to five years, to document consent and comply with legal obligations, and are then deleted or de-identified.
          </p>
        </section>

        <section className={styles.section}>
          <h2>10. Security</h2>
          <p>
            We handle your personal information with appropriate standards of information security.
            Our policies and procedures are designed to ensure the physical and electronic security of your personally identifiable information —
            including limiting the number of people with access to our systems, employing SSL encryption, secure hosting, and strong password policies.
            No method of transmission over the internet is 100% secure, and we cannot guarantee absolute security.
          </p>
        </section>

        <section className={styles.section}>
          <h2>11. Changes to This Policy</h2>
          <p>
            We may update this policy from time to time. The &ldquo;Last updated&rdquo; date at the top of this page reflects when changes were last made.
            Continued use of our site after updates constitutes acceptance of the revised policy.
          </p>
        </section>

        <section className={styles.section}>
          <h2>12. Contact Us</h2>
          <p>
            For any privacy questions or to exercise your rights:<br />
            Bez Ambar Inc.<br />
            611 Wilshire Blvd, Los Angeles, CA 90017<br />
            <a href="mailto:bez@bezambar.com">bez@bezambar.com</a><br />
            <a href="tel:2136299191">(213) 629-9191</a>
          </p>
        </section>
      </div>
    </main>
  )
}
