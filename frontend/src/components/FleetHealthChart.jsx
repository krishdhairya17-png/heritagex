import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from "recharts";
import { FLEET_HEALTH_TREND } from "@/data/mockData";

export default function FleetHealthChart({ data = FLEET_HEALTH_TREND, testId }) {
  return (
    <div data-testid={testId}>
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid stroke="#E9ECEF" vertical={false} />
          <XAxis dataKey="month" stroke="#495057" fontSize={12} tickLine={false} axisLine={false} />
          <YAxis stroke="#495057" fontSize={12} tickLine={false} axisLine={false} domain={[60, 100]} />
          <Tooltip
            contentStyle={{ background: "white", border: "1px solid #E9ECEF", borderRadius: 8, fontSize: 12 }}
            labelStyle={{ color: "#0F2747", fontWeight: 600 }}
          />
          <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="steam" name="Steam Fleet" stroke="#C89B3C" strokeWidth={2.5} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="diesel" name="Diesel Fleet" stroke="#0F2747" strokeWidth={2.5} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
