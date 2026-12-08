import LegalLayout, { LegalSection } from './LegalLayout';
import { APP_NAME, SUPPORT_EMAIL } from '../legalConfig';

function TermsOfService() {
  return (
    <LegalLayout title="Terms of Service">
      <p>
        These Terms of Service govern your use of {APP_NAME}. By creating an
        account or using the app, you agree to these terms.
      </p>

      <LegalSection heading="1. What the app is">
        <p>
          {APP_NAME} is a personal budgeting and expense-tracking tool. You
          record your own income, expenses, accounts, budgets, and savings
          goals, and the app calculates totals and insights from what you
          enter.
        </p>
      </LegalSection>

      <LegalSection heading="2. What the app is not">
        <ul className="list-disc space-y-1 pl-5">
          <li>It is not a bank, payment service, or e-money provider. No real money moves through the app.</li>
          <li>It does not connect to your bank. All account details are manual records you type in yourself.</li>
          <li>It does not provide financial, tax, or investment advice. Figures shown depend entirely on the data you enter.</li>
        </ul>
      </LegalSection>

      <LegalSection heading="3. Your account">
        <ul className="list-disc space-y-1 pl-5">
          <li>You must provide a valid email address and keep your password confidential.</li>
          <li>You are responsible for all activity under your account.</li>
          <li>You must be able to lawfully agree to these terms in your country.</li>
        </ul>
      </LegalSection>

      <LegalSection heading="4. Acceptable use">
        <p>
          You agree not to misuse the app — including trying to access other
          users&apos; data, disrupting the service, reverse-engineering it, or
          using it for unlawful purposes.
        </p>
      </LegalSection>

      <LegalSection heading="5. Your data">
        <p>
          You own the financial records you enter. How we handle your personal
          information is described in the Privacy Policy. You can request
          deletion of your account and data at any time.
        </p>
      </LegalSection>

      <LegalSection heading="6. Availability and changes">
        <p>
          {APP_NAME} is provided &quot;as is&quot;. We work to keep it
          available and accurate, but we do not guarantee uninterrupted service
          and may change, suspend, or discontinue features at any time.
        </p>
      </LegalSection>

      <LegalSection heading="7. Limitation of liability">
        <p>
          To the maximum extent allowed by law, {APP_NAME} and its operator are
          not liable for financial decisions you make based on the app, for
          data loss caused by factors outside our control, or for indirect or
          consequential damages arising from your use of the app.
        </p>
      </LegalSection>

      <LegalSection heading="8. Ending your use">
        <p>
          You may stop using the app and request account deletion at any time.
          We may suspend or close accounts that break these terms.
        </p>
      </LegalSection>

      <LegalSection heading="9. Contact">
        <p>
          Questions about these terms? Email{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[var(--brand)] underline">
            {SUPPORT_EMAIL}
          </a>.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}

export default TermsOfService;
