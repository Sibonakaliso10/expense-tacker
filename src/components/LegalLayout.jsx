import { Link } from 'react-router-dom';
import { Wallet, ArrowLeft } from 'lucide-react';
import { APP_NAME, LEGAL_LAST_UPDATED } from '../legalConfig';

// Shared shell for the Privacy Policy and Terms pages so both match the
// Login page styling (dark gradient background, white content card).
function LegalLayout({ title, children }) {
  return (
    <div className="min-h-screen bg-linear-to-br from-slate-900 via-blue-950 to-indigo-900 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex h-12 items-center gap-2 rounded-xl bg-slate-900 px-4 shadow-inner">
            <Wallet className="h-5 w-5 text-emerald-400" />
            <span className="text-lg font-semibold tracking-tight text-white">{APP_NAME}</span>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>

        <article className="rounded-2xl bg-white p-6 shadow-xl sm:p-10">
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">Last updated: {LEGAL_LAST_UPDATED}</p>

          <div className="legal-content mt-6 space-y-6 text-sm leading-relaxed text-slate-700">
            {children}
          </div>
        </article>

        <p className="mt-6 text-center text-xs text-white/60">
          <Link to="/privacy" className="underline underline-offset-4 hover:text-white">Privacy Policy</Link>
          <span className="mx-2">·</span>
          <Link to="/terms" className="underline underline-offset-4 hover:text-white">Terms of Service</Link>
        </p>
      </div>
    </div>
  );
}

export function LegalSection({ heading, children }) {
  return (
    <section>
      <h2 className="mb-2 text-base font-semibold text-slate-900">{heading}</h2>
      {children}
    </section>
  );
}

export default LegalLayout;
