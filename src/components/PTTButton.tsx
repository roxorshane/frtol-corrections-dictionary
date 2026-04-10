import type { CSSProperties } from 'react';

interface Props {
  pressing: boolean;
  onBeginTransmission: () => void;
  onEndTransmission: () => void;
}

export default function PTTButton({ pressing, onBeginTransmission, onEndTransmission }: Props) {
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
      <button
        onTouchStart={(e) => { e.preventDefault(); onBeginTransmission(); }}
        onTouchEnd={(e) => { e.preventDefault(); onEndTransmission(); }}
        onTouchCancel={(e) => { e.preventDefault(); onEndTransmission(); }}
        onMouseDown={onBeginTransmission}
        onMouseUp={onEndTransmission}
        onMouseLeave={() => { if (pressing) onEndTransmission(); }}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          width: 80,
          height: 80,
          borderRadius: '50%',
          backgroundColor: pressing ? '#ef4444' : '#b91c1c',
          border: 'none',
          cursor: 'pointer',
          position: 'relative',
          zIndex: 1,
          boxShadow: pressing ? '0 0 28px rgba(239, 68, 68, 0.7)' : '0 2px 10px rgba(0,0,0,0.6)',
          WebkitUserSelect: 'none',
          userSelect: 'none',
          WebkitTouchCallout: 'none',
          transition: 'background-color 0.1s, box-shadow 0.1s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        } as CSSProperties}
      >
        <span
          style={{ WebkitUserSelect: 'none', userSelect: 'none', pointerEvents: 'none' }}
          className="text-white font-bold tracking-widest"
          // eslint-disable-next-line react/no-danger
        >
          {pressing ? 'TX' : 'PTT'}
        </span>
      </button>
    </div>
  );
}
