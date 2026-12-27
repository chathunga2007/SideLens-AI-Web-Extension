import React from 'react';
import { Sparkles } from 'lucide-react';

interface SkeletonCardProps {
  label?: string;
}

export const SkeletonCard: React.FC<SkeletonCardProps> = ({
  label = 'Thinking with Gemini...',
}) => (
  <div className="glass-card rounded-xl p-3 space-y-2.5 animate-fade-up">
    <div className="flex items-center gap-2 text-[11px] font-medium text-cyan-300">
      <Sparkles className="h-3.5 w-3.5 animate-pulse" />
      <span>{label}</span>
    </div>
    <div className="space-y-2">
      <div className="skeleton-line h-2.5 w-[92%] rounded-full" />
      <div className="skeleton-line h-2.5 w-[78%] rounded-full" />
      <div className="skeleton-line h-2.5 w-[64%] rounded-full" />
    </div>
  </div>
);
