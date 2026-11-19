import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardHeader } from "@/components/Card";
import HealthBadge, { statusColor } from "@/components/HealthBadge";
import { ALL_LOCOS } from "@/data/mockData";
import { ChevronRight } from "lucide-react";

export default function FleetDirectory({ initialType = "All" }) {
  const [typeFilter, setTypeFilter] = useState(initialType);
  const rows = useMemo(() => {
    if (typeFilter === "All") {
      return ALL_LOCOS;
    }
    return ALL_LOCOS.filter((loco) => loco.type === typeFilter);
  }, [typeFilter]);

  return (
    <div className="space-y-6" data-testid="fleet-directory-page">
      <Card>
        <CardHeader title="Fleet Directory" subtitle="Steam and diesel locomotives" />
        <div className="px-6 py-3 border-b border-[#E9ECEF] flex items-center gap-2">
          {["All", "Steam", "Diesel"].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase ${typeFilter === type ? "bg-[#0F2747] text-white" : "bg-[#F8F9FA] text-[#0F2747] hover:bg-[#EEF2F6]"}`}
            >
              {type}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-[#495057] bg-[#F8F9FA] border-b border-[#E9ECEF]">
                <th className="text-left font-semibold py-3 px-6">Loco</th>
                <th className="text-left font-semibold py-3 px-6">Type</th>
                <th className="text-left font-semibold py-3 px-6">Builder</th>
                <th className="text-left font-semibold py-3 px-6">Home shed</th>
                <th className="text-left font-semibold py-3 px-6">Status</th>
                <th className="text-left font-semibold py-3 px-6">Health</th>
                <th className="text-right font-semibold py-3 px-6">Profile</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((loco) => (
                <tr key={loco.id} className="border-b border-[#E9ECEF] hover:bg-[#F8F9FA]/60">
                  <td className="py-3 px-6 font-semibold text-[#0F2747]">#{loco.number} - {loco.name}</td>
                  <td className="py-3 px-6 text-[#495057]">{loco.type}</td>
                  <td className="py-3 px-6 text-[#495057]">{loco.builder}</td>
                  <td className="py-3 px-6 text-[#495057]">{loco.shed}</td>
                  <td className="py-3 px-6">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: statusColor(loco.status) }}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusColor(loco.status) }} />
                      {loco.status}
                    </span>
                  </td>
                  <td className="py-3 px-6"><HealthBadge score={loco.health} /></td>
                  <td className="py-3 px-6 text-right">
                    <Link to={`/locomotive/${loco.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2747] hover:text-[#C89B3C]">
                      Open <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
