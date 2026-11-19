export function Card({ children, className = "", testId, ...rest }) {
  return (
    <div
      data-testid={testId}
      className={`bg-white rounded-xl border border-[#E9ECEF] shadow-[0_1px_2px_rgba(15,39,71,0.04)] ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, testId }) {
  return (
    <div className="flex items-start justify-between px-6 pt-5 pb-4 border-b border-[#E9ECEF]" data-testid={testId}>
      <div>
        <div className="text-[11px] uppercase tracking-widest font-semibold text-[#495057]">{subtitle}</div>
        <h3 className="text-[15px] font-bold text-[#0F2747] tracking-tight mt-0.5">{title}</h3>
      </div>
      {action}
    </div>
  );
}

export function CardBody({ children, className = "" }) {
  return <div className={`px-6 py-5 ${className}`}>{children}</div>;
}

export function KpiCard({ label, value, delta, deltaTone = "neutral", icon: Icon, testId, accent }) {
  const toneMap = {
    up: "text-[#28A745]",
    down: "text-[#DC3545]",
    neutral: "text-[#495057]",
  };
  return (
    <div
      data-testid={testId}
      className="bg-white rounded-xl border border-[#E9ECEF] p-5 shadow-[0_1px_2px_rgba(15,39,71,0.04)] hover:border-[#0F2747]/20 transition-colors"
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-widest font-semibold text-[#495057]">{label}</div>
          <div className="text-3xl font-bold text-[#0F2747] mt-2 tracking-tight" data-testid={`${testId}-value`}>{value}</div>
        </div>
        {Icon && (
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: (accent || "#0F2747") + "10", color: accent || "#0F2747" }}
          >
            <Icon className="w-5 h-5" strokeWidth={2} />
          </div>
        )}
      </div>
      {delta && (
        <div className={`mt-3 text-xs font-medium ${toneMap[deltaTone]}`}>{delta}</div>
      )}
    </div>
  );
}
