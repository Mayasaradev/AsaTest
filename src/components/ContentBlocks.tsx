import { useAppSelector } from '../store/hooks';
import { assetUrl } from '../lib/api/tauri';
import { Markdown } from './Markdown';
import type { ContentBlock } from '../lib/types';

interface Props {
  blocks: ContentBlock[] | undefined;
  className?: string;
}

/** Render an array of ContentBlocks. Text blocks go through Markdown. */
export function ContentBlocks({ blocks, className }: Props) {
  const packageDir = useAppSelector((s) => s.exercise.packageDir);
  if (!blocks || blocks.length === 0) return null;

  return (
    <div className={className}>
      {blocks.map((b, i) => {
        if (b.kind === 'text') {
          return <Markdown key={i}>{b.value ?? ''}</Markdown>;
        }
        if (b.kind === 'code') {
          return (
            <pre key={i} className="content-code-block">
              <code>{b.value ?? ''}</code>
            </pre>
          );
        }
        if (b.kind === 'image') {
          const src = assetUrl(packageDir, b.src);
          return (
            <img
              key={i}
              src={src}
              alt=""
              style={{ maxWidth: '100%', borderRadius: 12, marginBottom: 12 }}
            />
          );
        }
        if (b.kind === 'audio') {
          const src = assetUrl(packageDir, b.src);
          return (
            <div key={i} className="markdown-audio">
              <audio controls src={src} />
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}
