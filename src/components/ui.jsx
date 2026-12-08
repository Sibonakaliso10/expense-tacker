import { getTodayDateInputValue } from '../utils/dateUtils';

export function Field({
  label,
  labelAction,
  hint,
  error,
  id,
  children,
  className = '',
}) {
  const descriptionId = id ? `${id}-description` : undefined;

  return (
    <div className={`field ${className}`.trim()}>
      {(label || labelAction) && (
        <div className="field-label-row">
          {label && (
            <label className="form-label" htmlFor={id}>
              {label}
            </label>
          )}
          {labelAction}
        </div>
      )}
      {children}
      {(hint || error) && (
        <div id={descriptionId} className="mt-1 text-xs">
          {error ? (
            <p className="text-[var(--danger)]" role="alert">{error}</p>
          ) : (
            <p className="text-[var(--muted)]">{hint}</p>
          )}
        </div>
      )}
    </div>
  );
}

export function TextInput({ className = '', ...props }) {
  return <input className={`input-field ${className}`.trim()} {...props} />;
}

export function MoneyInput({ currency = 'SZL', className = '', ...props }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-[var(--muted)]" aria-hidden="true">
        {getCurrencySymbol(currency)}
      </span>
      <input
        className={`input-field money-input w-full ${className}`.trim()}
        inputMode="decimal"
        {...props}
      />
    </div>
  );
}

export function DateInput({ value, className = '', ...props }) {
  return (
    <input
      type="date"
      className={`input-field ${className}`.trim()}
      value={value ?? getTodayDateInputValue()}
      {...props}
    />
  );
}

export function Select({ className = '', children, ...props }) {
  return (
    <select className={`input-field ${className}`.trim()} {...props}>
      {children}
    </select>
  );
}

import { getCurrencySymbol } from '../lib/money';

const BUTTON_VARIANTS = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
};

export function Button({ variant = 'primary', className = '', ...props }) {
  return (
    <button
      className={`${BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary} ${className}`.trim()}
      {...props}
    />
  );
}

export function Section({ className = '', children, ...props }) {
  return (
    <section className={`section ${className}`.trim()} {...props}>
      {children}
    </section>
  );
}

const BADGE_TONES = {
  warning: 'badge-warning',
  danger: 'badge-danger',
  neutral: 'badge-neutral',
};

export function Badge({ tone = 'neutral', className = '', ...props }) {
  return (
    <span
      className={`badge ${BADGE_TONES[tone] || BADGE_TONES.neutral} ${className}`.trim()}
      {...props}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
  actionLabel,
  onAction,
  className = '',
}) {
  return (
    <div className={`empty-state ${className}`.trim()}>
      {title && <h3>{title}</h3>}
      {description && <p>{description}</p>}
      {action}
      {actionLabel && onAction && (
        <Button type="button" className="mt-4" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
