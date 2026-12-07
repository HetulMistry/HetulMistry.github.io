import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { PORTFOLIO_REVEAL_EVENT } from "@/lib/section-reveal";

interface LazySectionProps {
  id: string;
  className?: string;
  fallback: ReactNode;
  children: ReactNode;
  forceLoad?: boolean;
  rootMargin?: string;
}

/**
 * Mounts heavy below-the-fold sections lazily only when scrolled within
 * `rootMargin` or explicitly targeted by navigation / hash links, keeping
 * the anchor `<section id>` present in the DOM for immediate scroll/observer lookups.
 */
export function LazySection({
  id,
  className = "section-shell",
  fallback,
  children,
  forceLoad = false,
  rootMargin = "450px 0px",
}: LazySectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [shouldLoad, setShouldLoad] = useState(() => {
    if (forceLoad) return true;
    if (typeof window !== "undefined") {
      return window.location.hash.replace("#", "") === id;
    }
    return false;
  });

  useEffect(() => {
    if (forceLoad && !shouldLoad) {
      const timer = window.setTimeout(() => setShouldLoad(true), 0);
      return () => window.clearTimeout(timer);
    }
  }, [forceLoad, shouldLoad]);

  useEffect(() => {
    if (shouldLoad) return;

    const onReveal = (event: Event) => {
      const targetId = (event as CustomEvent<{ id?: string }>).detail?.id;
      if (!targetId || targetId === id) {
        setShouldLoad(true);
      }
    };
    const onHash = () => {
      if (window.location.hash.replace("#", "") === id) {
        setShouldLoad(true);
      }
    };

    window.addEventListener(PORTFOLIO_REVEAL_EVENT, onReveal);
    window.addEventListener("hashchange", onHash);

    const el = sectionRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setShouldLoad(true);
            observer?.disconnect();
          }
        },
        { rootMargin },
      );
      observer.observe(el);
    } else {
      const timer = window.setTimeout(() => setShouldLoad(true), 0);
      return () => {
        window.clearTimeout(timer);
        window.removeEventListener(PORTFOLIO_REVEAL_EVENT, onReveal);
        window.removeEventListener("hashchange", onHash);
      };
    }

    return () => {
      observer?.disconnect();
      window.removeEventListener(PORTFOLIO_REVEAL_EVENT, onReveal);
      window.removeEventListener("hashchange", onHash);
    };
  }, [id, rootMargin, shouldLoad]);

  return (
    <section ref={sectionRef} id={id} className={className}>
      {shouldLoad ? (
        <Suspense fallback={fallback}>{children}</Suspense>
      ) : (
        fallback
      )}
    </section>
  );
}
