import type { Prompt } from '../types';

interface Props {
  categories: [string, Prompt[]][];
  sessionCaptures: Record<string, number>;
  onSelectCategory: (category: string) => void;
}

export default function CategoryList({ categories, sessionCaptures, onSelectCategory }: Props) {
  const totalPrompts = categories.reduce((sum, [, ps]) => sum + ps.length, 0);
  const totalCaptured = Object.values(sessionCaptures).reduce((a, b) => a + b, 0);

  return (
    <div className="min-h-screen text-white p-4" style={{ backgroundColor: '#0a0f1a' }}>
      <div className="max-w-lg mx-auto">
        <div className="pt-8 pb-6">
          <h1 className="text-2xl font-bold">Aviation Speech Capture</h1>
          <p className="mt-1 text-sm" style={{ color: '#6b7280' }}>
            Read each phrase aloud to help improve speech recognition
          </p>
        </div>

        <div className="space-y-2">
          {categories.map(([category, prompts]) => {
            const captured = sessionCaptures[category] ?? 0;
            const isDone = captured >= prompts.length;
            const pct = prompts.length > 0 ? (captured / prompts.length) * 100 : 0;

            return (
              <button
                key={category}
                onClick={() => onSelectCategory(category)}
                className="w-full text-left rounded-xl p-4"
                style={{
                  backgroundColor: '#111827',
                  border: '1px solid #1f2937',
                  cursor: 'pointer',
                  transition: 'border-color 0.15s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#374151'; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#1f2937'; }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm">{category}</span>
                  {isDone ? (
                    <span className="text-xs" style={{ color: '#4ade80' }}>✓ Done</span>
                  ) : captured > 0 ? (
                    <span className="text-xs" style={{ color: '#60a5fa' }}>
                      {captured}&thinsp;/&thinsp;{prompts.length}
                    </span>
                  ) : (
                    <span className="text-xs" style={{ color: '#4b5563' }}>{prompts.length} prompts</span>
                  )}
                </div>
                {captured > 0 && (
                  <div className="mt-2 h-1 rounded-full overflow-hidden" style={{ backgroundColor: '#1f2937' }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, pct)}%`,
                        backgroundColor: isDone ? '#4ade80' : '#3b82f6',
                        transition: 'width 0.3s',
                      }}
                    />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <p className="mt-8 text-center text-xs" style={{ color: '#374151' }}>
          {totalPrompts} prompts total &middot; {totalCaptured} captured this session
        </p>
      </div>
    </div>
  );
}
