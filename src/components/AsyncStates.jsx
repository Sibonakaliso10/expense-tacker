import { useEffect, useRef } from 'react';

export function ListSkeleton({ rows = 3, label = 'Loading data' }) {
  return (
    <div className="async-skeleton-list" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <div className="async-skeleton-row" key={index}>
          <span className="async-skeleton-line async-skeleton-line-wide" />
          <span className="async-skeleton-line async-skeleton-line-short" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div className="async-chart-skeleton" role="status" aria-label="Loading chart">
      <span />
      <span />
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}

export function RetryState({ message, onRetry, retrying = false }) {
  return (
    <div className="async-retry-state" role="alert">
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn-secondary" onClick={onRetry} disabled={retrying}>
          {retrying ? 'Retrying…' : 'Retry'}
        </button>
      )}
    </div>
  );
}

export function UndoToast({ message, onUndo, onDismiss, undoing = false }) {
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (undoing) return undefined;
    const timeout = window.setTimeout(() => dismissRef.current(), 6000);
    return () => window.clearTimeout(timeout);
  }, [message, undoing]);

  return (
    <div className="expense-save-toast" role="status">
      <span>{message}</span>
      <button
        type="button"
        className="expense-undo-button"
        onClick={onUndo}
        disabled={undoing}
      >
        {undoing ? 'Undoing…' : 'Undo'}
      </button>
      <button type="button" className="undo-dismiss-button" onClick={onDismiss} aria-label="Dismiss undo message" disabled={undoing}>
        Dismiss
      </button>
    </div>
  );
}
