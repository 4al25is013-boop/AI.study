import type { Topic } from '@/lib/types';
import { BookOpen, Check } from 'lucide-react';

interface Props {
  topics: Topic[];
  selectedTopic: Topic | null;
  onSelect: (id: string) => void;
}

export default function TopicSelector({ topics, selectedTopic, onSelect }: Props) {
  if (topics.length === 0) {
    return (
      <div className="card p-8 text-center">
        <BookOpen className="w-10 h-10 mx-auto mb-3" style={{ color: 'rgb(var(--color-text-muted))' }} />
        <p className="text-sm" style={{ color: 'rgb(var(--color-text-muted))' }}>
          No study material yet. Click "Add Study Material" to get started.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-[10px] font-bold uppercase tracking-wider px-1 mb-2" style={{ color: 'rgb(var(--color-text-muted))' }}>
        Select a topic
      </p>
      <div className="space-y-1.5 max-h-[480px] overflow-y-auto">
        {topics.map((t) => {
          const active = selectedTopic?.id === t.id;
          return (
            <button
              key={t.id}
              onClick={() => onSelect(t.id)}
              className="w-full text-left px-3.5 py-3 rounded-xl border transition-all"
              style={{
                borderColor: active ? 'rgb(var(--color-primary))' : 'rgb(var(--color-border))',
                background: active ? 'rgb(var(--color-primary-light))' : 'rgb(var(--color-surface))',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="font-medium text-sm truncate"
                  style={{ color: active ? 'rgb(var(--color-primary))' : 'rgb(var(--color-text))' }}
                >
                  {t.title}
                </span>
                <StatusDot status={t.status} />
              </div>
              <p className="text-xs mt-0.5" style={{ color: 'rgb(var(--color-text-muted))' }}>{t.subject}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StatusDot({ status }: { status: Topic['status'] }) {
  const colors: Record<string, string> = {
    learning: 'rgb(255 159 10)',
    practicing: 'rgb(107 155 235)',
    mastered: 'rgb(52 199 89)',
  };
  return (
    <div className="relative shrink-0">
      <span className="block w-2.5 h-2.5 rounded-full" style={{ background: colors[status] }} />
      {status === 'mastered' && (
        <Check className="absolute -top-1 -right-1 w-2.5 h-2.5 text-white" strokeWidth={4} />
      )}
    </div>
  );
}
