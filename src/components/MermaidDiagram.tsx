import { useEffect, useId, useRef } from 'react';
import mermaid from 'mermaid';

let currentTheme: 'light' | 'dark' | null = null;

export function MermaidDiagram({ code }: { code: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId().replace(/:/g, '');

  useEffect(() => {
    const effective: 'light' | 'dark' =
      document.documentElement.getAttribute('data-theme') === 'dark'
        ? 'dark'
        : 'light';

    if (currentTheme !== effective) {
      mermaid.initialize({
        startOnLoad: false,
        theme: effective === 'dark' ? 'dark' : 'neutral',
        securityLevel: 'loose',
      });
      currentTheme = effective;
    }

    let cancelled = false;
    const render = async () => {
      if (!ref.current) return;
      try {
        const { svg } = await mermaid.render(`mmd-${id}`, code);
        if (!cancelled && ref.current) {
          ref.current.innerHTML = svg;
        }
      } catch (e) {
        if (!cancelled && ref.current) {
          ref.current.textContent = `Mermaid error: ${String(e)}`;
          ref.current.style.color = 'var(--error)';
        }
      }
    };
    render();
    return () => {
      cancelled = true;
    };
  }, [code, id]);

  return <div ref={ref} className="mermaid-diagram" />;
}
