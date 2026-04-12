import type { CSSProperties } from 'react';

interface Props {
  pressing: boolean;
  processing: boolean;
  onBeginTransmission: () => void;
  onEndTransmission: () => void;
}

export default function PTTButton({ pressing, processing, onBeginTransmission, onEndTransmission }: Props) {
  const bgColor = pressing ? '#ef4444' : processing ? '#374151' : '#b91c1c';
  const shadow = pressing
    ? '0 0 28px rgba(239, 68, 68, 0.7)'
    : processing
    ? '0 2px 10px rgba(0,0,0,0.4)'
    : '0 2px 10px rgba(0,0,0,0.6)';

  return (
    <div className="relative flex items-center justify-center" style={{ width: 100, height: 100 }}>
      {pressing && (
        <div
          className="absolute rounded-full pointer-events-none"
          style={{
            inset: 0,
            backgroundColor: 'rgba(239, 68, 68, 0.3)',
            animation: 'ptt-pulse 1s ease-out infinite',
          }}
        />
      )}
      {processing && (
        <div
          className="absolute rounded-full pointer-events-none"
          style={{
            inset: 0,
            backgroundColor: 'rgba(96, 165, 250, 0.15)',
            animation: 'ptt-pulse 1.5s ease-out infinite',
          }}
        />
      )}
      <button
        onTouchStart={(e) => { e.preventDefault(); if (!processing) onBeginTransmission(); }}
        onTouchEnd={(e) => { e.preventDefault(); if (pressing) onEndTransmission(); }}
        onTouchCancel={(e) => { e.preventDefault(); if (pressing) onEndTransmission(); }}
        onMouseDown={() => { if (!processing) onBeginTransmission(); }}
        onMouseUp={() => { if (pressing) onEndTransmission(); }}
        onMouseLeave={() => { if (pressing) onEndTransmission(); }}
        onContextMenu={(e) => e.preventDefault()}
        disabled={processing}
        style={{
          width: 80,
          height: 80,
          borderRadius: '50%',
          backgroundColor: bgColor,
          border: 'none',
          cursor: processing ? 'default' : 'pointer',
          position: 'relative',
          zIndex: 1,
          boxShadow: shadow,
          WebkitUserSelect: 'none',
          userSelect: 'none',
          WebkitTouchCallout: 'none',
          transition: 'background-color 0.1s, box-shadow 0.1s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: processing ? 0.6 : 1,
        } as CSSProperties}
      >
        <span
          style={{ WebkitUserSelect: 'none', userSelect: 'none', pointerEvents: 'none' }}
          className="text-white font-bold tracking-widest"
        >
          {pressing ? 'TX' : processing ? '···' : 'PTT'}
        </span>
      </button>
    </div>
  );
}
