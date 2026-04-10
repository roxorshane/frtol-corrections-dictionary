interface Props {
  displayText: string | null;
  expectedText: string;
  cap413: string | null;
  flash: 'green' | 'amber' | null;
  transcript: string;
  pressing: boolean;
}

export default function PromptDisplay({
  displayText,
  expectedText,
  cap413,
  flash,
  transcript,
  pressing,
}: Props) {
  const text = displayText || expectedText;

  const cardStyle =
    flash === 'green'
      ? { backgroundColor: 'rgba(34, 197, 94, 0.12)', borderColor: 'rgba(34, 197, 94, 0.35)' }
      : flash === 'amber'
      ? { backgroundColor: 'rgba(245, 158, 11, 0.12)', borderColor: 'rgba(245, 158, 11, 0.35)' }
      : { backgroundColor: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.08)' };

  const transcriptColor =
    flash === 'green' ? '#4ade80' : flash === 'amber' ? '#f59e0b' : '#6b7280';

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-5 py-4">
      <div
        className="w-full rounded-2xl p-6 text-center"
        style={{
          border: '1px solid',
          transition: 'background-color 0.25s, border-color 0.25s',
          ...cardStyle,
        }}
      >
        <p className="text-white font-semibold leading-snug" style={{ fontSize: '1.4rem' }}>
          {text}
        </p>
        {cap413 && (
          <p
            className="mt-3 font-mono tracking-widest uppercase"
            style={{ color: '#374151', fontSize: '0.75rem' }}
          >
            {cap413}
          </p>
        )}
      </div>

      <div className="mt-5 min-h-[1.75rem] px-4 text-center">
        {pressing ? (
          <p className="italic text-sm" style={{ color: '#6b7280' }}>
            {transcript || 'Listening\u2026'}
          </p>
        ) : transcript ? (
          <p
            className="text-sm"
            style={{ color: transcriptColor, transition: 'color 0.2s' }}
          >
            {transcript}
          </p>
        ) : null}
      </div>
    </div>
  );
}
