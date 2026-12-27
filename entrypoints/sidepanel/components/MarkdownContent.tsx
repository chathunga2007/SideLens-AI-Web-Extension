import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Terminal } from 'lucide-react';
import { CopyButton } from './CopyButton';

interface MarkdownContentProps {
  content: string;
}

export const MarkdownContent: React.FC<MarkdownContentProps> = ({ content }) => {
  return (
    <div className="md-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children, ...props }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              {...props}
            >
              {children}
            </a>
          ),
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || '');
            const raw = String(children).replace(/\n$/, '');
            const isBlock = Boolean(match) || raw.includes('\n');

            if (!isBlock) {
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              );
            }

            const lang = match?.[1] || 'code';
            return (
              <div className="my-2 overflow-hidden rounded-xl border border-white/10 bg-[#060911] shadow-inner">
                <div className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <Terminal className="h-3 w-3 accent-text" />
                    {lang}
                  </span>
                  <CopyButton text={raw} label="Copy" copiedLabel="Copied!" />
                </div>
                <pre className="slim-scroll overflow-x-auto p-2.5">
                  <code className="font-mono text-[11.5px] leading-relaxed text-slate-100">
                    {raw}
                  </code>
                </pre>
              </div>
            );
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
