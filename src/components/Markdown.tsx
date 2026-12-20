import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import { remarkAlert } from 'remark-github-blockquote-alert';
import { useAppSelector } from '../store/hooks';
import { assetUrl } from '../lib/api/tauri';
import { MermaidDiagram } from './MermaidDiagram';
import { YouTubeEmbed, parseYouTubeId } from './YouTubeEmbed';

interface Props {
  children: string;
  className?: string;
}

function MarkdownInner({ children, className }: Props) {
  const packageDir = useAppSelector((s) => s.exercise.packageDir);

  return (
    <div className={`markdown-body ${className ?? ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath, remarkAlert]}
        rehypePlugins={[
          rehypeKatex,
          [rehypeHighlight, { detect: false, ignoreMissing: true }],
        ]}
        components={{
          a({ href, children: label, ...props }) {
            if (href) {
              const yt = parseYouTubeId(href);
              if (yt) return <YouTubeEmbed id={yt} />;
            }
            return (
              <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
                {label}
              </a>
            );
          },
          img({ src, alt }) {
            const resolved = assetUrl(packageDir, typeof src === 'string' ? src : undefined);
            return <img src={resolved} alt={alt ?? ''} />;
          },
          code({ className: cls, children: content, ...props }) {
            const match = /language-(\w+)/.exec(cls || '');
            if (match?.[1] === 'mermaid') {
              const code = String(content).replace(/\n$/, '');
              return (
                <div className="mermaid-wrapper">
                  <MermaidDiagram code={code} />
                </div>
              );
            }
            return (
              <code className={cls} {...props}>
                {content}
              </code>
            );
          },
          audio({ src }) {
            const resolved = assetUrl(packageDir, typeof src === 'string' ? src : undefined);
            return (
              <div className="markdown-audio">
                <audio controls src={resolved} />
              </div>
            );
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

export const Markdown = memo(MarkdownInner);
