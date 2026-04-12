interface Props {
  displayText: string | null;
  expectedText: string;
  cap413: string | null;
  flash: 'green' | 'blue' | 'amber' | null;
  rawTranscript: string;
  correctedTranscript: string;
  pressing: boolean;
  processing: boolean;
}

export default function PromptDisplay({
  displayText,
  expectedText,
  cap413,
  flash,
  rawTranscript,
  correctedTranscript,
  pressing,
  processing,
}: Props) {
  const text = displayText || expectedText;

  const cardStyle =
    flash === 'green'
      ? { backgroundColor: 'rgba(34, 197, 94, 0.12)', borderColor: 'rgba(34, 197, 94, 0.35)' }
      : flash === 'blue'
      ? { backgroundColor: 'rgba(59, 130, 246, 0.12)', borderColor: 'rgba(59, 130, 246, 0.35)' }
      : flash === 'amber'
      ? { backgroundColor: 'rgba(245, 158, 11, 0.12)', borderColor: 'rgba(245, 158, 11, 0.35)' }
      : { backgroundColor: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.08)' };

  const rawDiffersFromCorrected =
    correctedTranscript && correctedTranscript.toLowerCase() !== rawTranscript.toLowerCase();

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

      <div className="mt-5 min-h-[2.75rem] px-4 text-center">
        {pressing ? (
          <p className="italic text-sm" style={{ color: '#6b7280' }}>
            {rawTranscript || 'Listening'}
          </p>
        ) : processing ? (
          <p className="italic text-sm animate-pulse" style={{ color: '#6b7280' }}>
            Processing
          </p>
        ) : flash === 'green' ? (
          <p className="text-sm font-medium" style={{ color: '#4ade80' }}>
            Match ✓
          </p>
        ) : flash === 'blue' ? (
          <>
            <p className="text-sm font-medium" style={{ color: '#60a5fa' }}>
              Correction applied ✓
            </p>
            {rawDiffersFromCorrected && (
              <p className="text-xs mt-1" style={{ color: '#6b7280' }}>
                Heard: {rawTranscript}
              </p>
            )}
          </>
        ) : flash === 'amber' ? (
          <>
            {rawDiffersFromCorrected ? (
              <>
                <p className="text-sm" style={{ color: '#f59e0b' }}>
                  {correctedTranscript}
                </p>
                <p className="text-xs mt-1" style={{ color: '#6b7280' }}>
                  Heard: {rawTranscript}
                </p>
              </>
            ) : (
              <p className="text-sm" style={{ color: '#f59e0b' }}>
                {rawTranscript}
              </p>
            )}
          </>
        ) : rawTranscript ? (
          <p className="italic text-sm" style={{ color: '#6b7280' }}>
            {rawTranscript}
          </p>
        ) : null}
      </div>
    </div>
  );
}
