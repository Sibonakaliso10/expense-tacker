import { useEffect, useRef, useState } from 'react';

export const CHART_TICK = { fontSize: 12, fill: 'var(--muted)' };

export const CHART_TOOLTIP_PROPS = {
  contentStyle: {
    backgroundColor: 'var(--surface)',
    borderRadius: '12px',
    border: '1px solid var(--hairline)',
    color: 'var(--ink)',
    boxShadow: '0 8px 24px color-mix(in srgb, var(--ink) 12%, transparent)',
  },
  itemStyle: { color: 'var(--ink)' },
  labelStyle: { color: 'var(--muted)' },
};

export const CHART_LEGEND_STYLE = { fontSize: 12, color: 'var(--muted)' };

export function useChartOutsideTap() {
  const chartRef = useRef(null);
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    const closeTooltip = (event) => {
      if (chartRef.current && !chartRef.current.contains(event.target)) {
        setResetKey((current) => current + 1);
      }
    };

    document.addEventListener('pointerdown', closeTooltip);
    return () => document.removeEventListener('pointerdown', closeTooltip);
  }, []);

  return { chartRef, resetKey };
}
