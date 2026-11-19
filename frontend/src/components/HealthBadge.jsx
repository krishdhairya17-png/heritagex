export const healthColor = (score) => {
  if (score >= 85) return { label: "Excellent", bg: "#28A74515", text: "#28A745", dot: "#28A745" };
  if (score >= 70) return { label: "Good", bg: "#F4A10015", text: "#F4A100", dot: "#F4A100" };
  if (score >= 50) return { label: "Attention", bg: "#C89B3C20", text: "#C89B3C", dot: "#C89B3C" };
  return { label: "Critical", bg: "#DC354515", text: "#DC3545", dot: "#DC3545" };
};

export const statusColor = (status) => {
  const map = {
    Operational: "#28A745",
    Monitoring: "#F4A100",
    Attention: "#C89B3C",
    Grounded: "#DC3545",
  };
  return map[status] || "#495057";
};

export default function HealthBadge({ score, testId }) {
  const c = healthColor(score);
  return (
    <span
      data-testid={testId}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wider uppercase"
      style={{ backgroundColor: c.bg, color: c.text }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: c.dot }} />
      {score}% · {c.label}
    </span>
  );
}
