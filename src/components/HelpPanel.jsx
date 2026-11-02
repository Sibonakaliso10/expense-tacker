import { useState } from 'react';
import { ChevronDown, CircleHelp } from 'lucide-react';
import { HELP_FAQ, HELP_TOPICS } from '../content/helpTopics';

function TopicCard({ topic, open, onToggle }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-600/50 bg-slate-900/40">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5"
        aria-expanded={open}
      >
        <div className="min-w-0">
          <p className="text-sm font-medium text-white">{topic.title}</p>
          <p className="mt-0.5 text-xs text-white/70">{topic.summary}</p>
        </div>
        <ChevronDown
          className={`mt-0.5 h-4 w-4 shrink-0 text-white/70 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open && (
        <ul className="space-y-2 border-t border-slate-600/50 px-4 py-3">
          {topic.items.map((item) => (
            <li key={item} className="flex gap-2 text-sm text-white/80">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-indigo-400" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function HelpPanel() {
  const [openTopicId, setOpenTopicId] = useState(HELP_TOPICS[0]?.id ?? null);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="dashboard-panel-inner flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
          <CircleHelp className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="panel-heading">Help Center</h3>
          <p className="panel-muted mt-1">
            In-app guides for accounts, expenses, income, budgets, analytics, and settings.
          </p>
        </div>
      </div>

      <section className="dashboard-panel-inner">
        <h3 className="panel-heading">Quick topics</h3>
        <p className="panel-muted mt-1 mb-4">Expand a section for step-by-step tips.</p>
        <div className="flex flex-col gap-2">
          {HELP_TOPICS.map((topic) => (
            <TopicCard
              key={topic.id}
              topic={topic}
              open={openTopicId === topic.id}
              onToggle={() =>
                setOpenTopicId((current) => (current === topic.id ? null : topic.id))
              }
            />
          ))}
        </div>
      </section>

      <section className="dashboard-panel-inner">
        <h3 className="panel-heading mb-4">Common questions</h3>
        <dl className="flex flex-col gap-4">
          {HELP_FAQ.map((item) => (
            <div key={item.question}>
              <dt className="text-sm font-medium text-white">{item.question}</dt>
              <dd className="mt-1 text-sm text-white/70">{item.answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="pb-2 text-center text-xs text-white/60">
        Proudly created by Sibonakaliso
      </p>
    </div>
  );
}

export default HelpPanel;
