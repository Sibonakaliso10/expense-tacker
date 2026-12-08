import { useEffect, useRef, useState } from 'react';

// Defers rendering (and therefore downloading, when combined with lazy())
// heavy children until the placeholder scrolls near the viewport.
function LazyVisible({ children, placeholder = null, rootMargin = '200px' }) {
  const containerRef = useRef(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    if (visible) return;

    const node = containerRef.current;
    if (!node) return;

    if (typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, rootMargin]);

  return <div ref={containerRef}>{visible ? children : placeholder}</div>;
}

export default LazyVisible;
