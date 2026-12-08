import { Link } from 'react-router-dom';
import { Wallet, ArrowLeft } from 'lucide-react';
import { APP_NAME, LEGAL_LAST_UPDATED } from '../legalConfig';

// Shared shell for the Privacy Policy and Terms pages.
function LegalLayout({ title, children }) {
  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex h-12 items-center gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--surface)] px-4">
            <Wallet className="h-5 w-5 text-[var(--brand)]" />
            <span className="text-lg font-semibold tracking-tight text-[var(--ink)]">{APP_NAME}</span>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] transition hover:bg-[var(--bg)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>

        <article className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-10">
          <h1 className="text-2xl font-bold text-[var(--ink)]">{title}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">Last updated: {LEGAL_LAST_UPDATED}</p>

          <div className="legal-content mt-6 space-y-6 text-sm leading-relaxed text-[var(--ink)]">
            {children}
          </div>
        </article>

        <p className="mt-6 text-center text-xs text-[var(--muted)]">
          <Link to="/privacy" className="underline underline-offset-4 hover:text-[var(--ink)]">Privacy Policy</Link>
          <span className="mx-2">·</span>
          <Link to="/terms" className="underline underline-offset-4 hover:text-[var(--ink)]">Terms of Service</Link>
        </p>
      </div>
    </div>
  );
}

export function LegalSection({ heading, children }) {
  return (
    <section>
      <h2 className="mb-2 text-base font-semibold text-[var(--ink)]">{heading}</h2>
      {children}
    </section>
  );
}

export default LegalLayout;
