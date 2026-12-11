interface CircularProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  color?: string;
}

export function CircularProgressRing({
  percent,
  size = 84,
  strokeWidth = 8,
  label = 'Ready',
  color,
}: CircularProgressRingProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const activeColor =
    color ||
    (clamped >= 80 ? '#399B70' : clamped >= 45 ? '#4F6BED' : '#E99A42');

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${clamped}% ${label}`}
    >
      <svg width={size} height={size} className="-rotate-90 transform">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#EAECF2"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={activeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{ transition: 'stroke-dashoffset 450ms ease, stroke 300ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-base font-bold leading-none text-[#20243A]">
          {clamped}%
        </span>
        {label && (
          <span className="mt-0.5 text-[10px] font-medium text-[#73798C]">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
