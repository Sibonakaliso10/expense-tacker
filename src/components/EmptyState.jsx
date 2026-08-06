function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-600/50 bg-slate-900/30 px-6 py-10 text-center">
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      {description && (
        <p className="mt-2 max-w-sm text-sm text-white/65">{description}</p>
      )}
      {actionLabel && typeof onAction === 'function' && (
        <button type="button" onClick={onAction} className="btn-primary mt-4 px-4 py-2 text-xs">
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export default EmptyState;
