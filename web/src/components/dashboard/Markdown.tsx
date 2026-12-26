"use client";
import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function Markdown({ children }: { children: string }) {
  return (
    <div className="text-sm leading-relaxed text-neutral-800">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h1 className="mt-3 mb-2 text-lg font-bold">{children}</h1>,
          h2: ({ children }) => <h2 className="mt-3 mb-2 text-base font-bold">{children}</h2>,
          h3: ({ children }) => <h3 className="mt-3 mb-1 text-sm font-bold">{children}</h3>,
          h4: ({ children }) => <h4 className="mt-2 mb-1 text-sm font-semibold">{children}</h4>,
          p: ({ children }) => <p className="mb-2">{children}</p>,
          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-5">{children}</ol>,
          li: ({ children }) => <li>{children}</li>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer" className="text-red-600 underline">
              {children}
            </a>
          ),
          pre: ({ children }) => (
            <pre className="my-2 overflow-x-auto rounded-lg border border-neutral-200 bg-neutral-950 p-3 text-[12px] text-neutral-100">
              {children}
            </pre>
          ),
          code: ({ className, children }) => {
            if (!/language-/.test(className || "")) {
              return (
                <code className="rounded bg-neutral-100 px-1 py-0.5 font-mono text-[12px] text-neutral-800">
                  {children}
                </code>
              );
            }
            return <code className={className}>{children}</code>;
          },
          blockquote: ({ children }) => (
            <blockquote className="mb-2 border-l-4 border-neutral-300 pl-3 italic text-neutral-600">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto">
              <table className="w-full border-collapse text-xs">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-neutral-200 bg-neutral-50 px-2 py-1 text-left font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-neutral-200 px-2 py-1 align-top">{children}</td>
          ),
          hr: () => <hr className="my-3 border-neutral-200" />,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}