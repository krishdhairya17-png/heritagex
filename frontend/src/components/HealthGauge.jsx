import { healthColor } from "./HealthBadge";

export default function HealthGauge({ score = 0, size = 220, label = "Overall Health", testId }) {
  const c = healthColor(score);
  const radius = (size - 24) / 2;
  const circumference = Math.PI * radius; // half-circle
  const dashOffset = circumference * (1 - score / 100);

  return (
    <div className="flex flex-col items-center" data-testid={testId}>
      <svg width={size} height={size / 2 + 16} viewBox={`0 0 ${size} ${size / 2 + 16}`}>
        {/* background arc */}
        <path
          d={`M 12 ${size / 2} A ${radius} ${radius} 0 0 1 ${size - 12} ${size / 2}`}
          fill="none"
          stroke="#E9ECEF"
          strokeWidth={16}
          strokeLinecap="round"
        />
        {/* value arc */}
        <path
          d={`M 12 ${size / 2} A ${radius} ${radius} 0 0 1 ${size - 12} ${size / 2}`}
          fill="none"
          stroke={c.text}
          strokeWidth={16}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 800ms ease" }}
        />
      </svg>
      <div className="-mt-8 flex flex-col items-center">
        <div className="text-4xl font-bold text-[#0F2747] tracking-tight" data-testid={`${testId}-value`}>{score}%</div>
        <div className="text-[11px] uppercase tracking-widest text-[#495057] mt-1">{label}</div>
        <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider" style={{ backgroundColor: c.bg, color: c.text }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: c.dot }} />
          {c.label}
        </div>
      </div>
    </div>
  );
}
