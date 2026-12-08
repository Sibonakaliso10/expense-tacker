import LegalLayout, { LegalSection } from './LegalLayout';
import { APP_NAME, SUPPORT_EMAIL, RESPONSIBLE_PARTY } from '../legalConfig';

function PrivacyPolicy() {
  return (
    <LegalLayout title="Privacy Policy">
      <p>
        This Privacy Policy explains how {APP_NAME} collects, uses, stores, and
        protects your personal information, in line with South Africa&apos;s
        Protection of Personal Information Act (POPIA). By using {APP_NAME},
        you agree to the practices described here.
      </p>

      <LegalSection heading="1. Who is responsible for your information">
        <p>
          {APP_NAME} is operated by {RESPONSIBLE_PARTY}. For any privacy
          question or request, contact{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[var(--brand)] underline">
            {SUPPORT_EMAIL}
          </a>.
        </p>
      </LegalSection>

      <LegalSection heading="2. Information we collect">
        <ul className="list-disc space-y-1 pl-5">
          <li>Email address and password (managed securely by Supabase Auth; we never see your password in plain text).</li>
          <li>Profile details you choose to add, such as your name and profile photo.</li>
          <li>Financial information you enter: expenses, income entries, income streams, budgets, savings goals, account names, and balances.</li>
          <li>Preferences such as currency and budget reset day.</li>
        </ul>
        <p className="mt-2">
          We never ask for, or store, card numbers, CVVs, PINs, or online-banking
          login details. Accounts in {APP_NAME} are manual records you type in
          yourself — the app does not connect to your bank.
        </p>
      </LegalSection>

      <LegalSection heading="3. Why we collect it">
        <p>
          Your information is used only to provide the app&apos;s features:
          tracking expenses and income, calculating balances and budgets,
          showing charts and insights, and keeping your account secure. We do
          not sell your information or use it for advertising.
        </p>
      </LegalSection>

      <LegalSection heading="4. Where your information is stored">
        <p>
          Your data is stored with <strong>Supabase</strong> (our database and
          authentication provider) and the app is hosted on{' '}
          <strong>Vercel</strong>. Both providers may process data on servers
          outside South Africa. Access to your data is protected by
          row-level-security rules so that only your signed-in account can read
          or change your records.
        </p>
      </LegalSection>

      <LegalSection heading="5. Analytics and cookies">
        <p>
          {APP_NAME} does not use advertising trackers or third-party analytics.
          Only the technical storage needed to keep you signed in (such as your
          session token) is stored in your browser.
        </p>
      </LegalSection>

      <LegalSection heading="6. How long we keep your information">
        <p>
          Your information is kept for as long as your account exists. If you
          delete your account, your profile and financial records are deleted.
        </p>
      </LegalSection>

      <LegalSection heading="7. Your rights under POPIA">
        <ul className="list-disc space-y-1 pl-5">
          <li>Ask what personal information we hold about you.</li>
          <li>Ask us to correct inaccurate information.</li>
          <li>Ask us to delete your account and data.</li>
          <li>Object to processing of your information.</li>
          <li>Lodge a complaint with the Information Regulator of South Africa.</li>
        </ul>
        <p className="mt-2">
          To exercise any of these rights, email{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[var(--brand)] underline">
            {SUPPORT_EMAIL}
          </a>{' '}
          from the address linked to your account. We aim to respond within a
          reasonable time.
        </p>
      </LegalSection>

      <LegalSection heading="8. Security">
        <p>
          We rely on Supabase&apos;s security controls, encrypted connections
          (HTTPS), password rules, and row-level security to protect your data.
          No system is perfectly secure, so please use a strong, unique
          password and keep it private.
        </p>
      </LegalSection>

      <LegalSection heading="9. Changes to this policy">
        <p>
          If this policy changes, the &quot;Last updated&quot; date above will
          change too. Significant changes will be highlighted in the app.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}

export default PrivacyPolicy;
