import React, { useState } from 'react';
import { Bookmark, Plus, Trash2, X } from 'lucide-react';
import { BUILT_IN_PROMPTS, type PromptTemplate } from '../../../utils/types';

interface PromptLibraryDrawerProps {
  customPrompts: PromptTemplate[];
  onPickPrompt: (prompt: string) => void;
  onAddCustomPrompt: (title: string, prompt: string) => void;
  onDeleteCustomPrompt: (id: string) => void;
  onClose: () => void;
}

export const PromptLibraryDrawer: React.FC<PromptLibraryDrawerProps> = ({
  customPrompts,
  onPickPrompt,
  onAddCustomPrompt,
  onDeleteCustomPrompt,
  onClose,
}) => {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    onAddCustomPrompt(title.trim(), body.trim());
    setTitle('');
    setBody('');
    setAdding(false);
  };

  const allPrompts: PromptTemplate[] = [...customPrompts, ...BUILT_IN_PROMPTS];

  return (
    <div className="glass-card mx-2.5 mb-2 flex max-h-64 flex-col overflow-hidden rounded-xl border-white/15 animate-fade-up">
      <div className="flex shrink-0 items-center justify-between border-b border-white/[0.07] px-3 py-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-100">
          <Bookmark className="h-3.5 w-3.5 accent-text" />
          <span>Prompt Library</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setAdding((prev) => !prev)}
            className="accent-pill-active inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold"
          >
            <Plus className="h-3 w-3" />
            <span>New</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close prompt library"
            className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {adding && (
        <form
          onSubmit={handleSave}
          className="shrink-0 space-y-1.5 border-b border-white/[0.07] bg-black/25 p-2.5"
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g., Fix PR Review)"
            className="glass-input w-full rounded-lg px-2.5 py-1.5 text-[11.5px] text-slate-100 placeholder:text-slate-500"
          />
          <textarea
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your reusable prompt..."
            className="glass-input w-full resize-none rounded-lg px-2.5 py-1.5 text-[11.5px] text-slate-100 placeholder:text-slate-500"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-md px-2 py-1 text-[10.5px] text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim() || !body.trim()}
              className="accent-btn rounded-md px-2.5 py-1 text-[10.5px] font-bold"
            >
              Save
            </button>
          </div>
        </form>
      )}

      <div className="slim-scroll grid grid-cols-1 gap-1 overflow-y-auto p-2">
        {allPrompts.map((item) => (
          <div
            key={item.id}
            className="group flex items-start justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.025] px-2.5 py-2 transition-colors hover:border-white/20 hover:bg-white/[0.06]"
          >
            <button
              type="button"
              onClick={() => {
                onPickPrompt(item.prompt);
                onClose();
              }}
              className="min-w-0 flex-1 text-left"
            >
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[11.5px] font-semibold text-slate-100">
                  {item.title}
                </span>
                <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-medium text-slate-400">
                  {item.category}
                </span>
              </div>
              <p className="mt-0.5 line-clamp-1 text-[10.5px] text-slate-400">
                {item.prompt}
              </p>
            </button>
            {item.isCustom && (
              <button
                type="button"
                onClick={() => onDeleteCustomPrompt(item.id)}
                title="Delete saved prompt"
                className="shrink-0 rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
