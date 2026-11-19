import { Card, CardHeader, CardBody } from "@/components/Card";
import { ANALYTICS, FLEET_HEALTH_TREND } from "@/data/mockData";
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from "recharts";

const AxisProps = { stroke: "#495057", fontSize: 11, tickLine: false, axisLine: false };
const TooltipStyle = { contentStyle: { background: "white", border: "1px solid #E9ECEF", borderRadius: 8, fontSize: 12 } };

export default function FleetAnalytics() {
  return (
    <div className="space-y-6" data-testid="analytics-page">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Fleet Health Trends" subtitle="6-month rolling · %" />
          <CardBody>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={FLEET_HEALTH_TREND} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#E9ECEF" vertical={false} />
                <XAxis dataKey="month" {...AxisProps} />
                <YAxis domain={[60, 100]} {...AxisProps} />
                <Tooltip {...TooltipStyle} />
                <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="steam" name="Steam" stroke="#C89B3C" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="diesel" name="Diesel" stroke="#0F2747" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Boiler Efficiency" subtitle="%" />
          <CardBody>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={ANALYTICS.boilerEfficiency} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#E9ECEF" vertical={false} />
                <XAxis dataKey="month" {...AxisProps} />
                <YAxis {...AxisProps} />
                <Tooltip {...TooltipStyle} />
                <Line type="monotone" dataKey="eff" stroke="#28A745" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Coal Consumption" subtitle="kg / km" />
          <CardBody>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={ANALYTICS.coalConsumption} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#E9ECEF" vertical={false} />
                <XAxis dataKey="month" {...AxisProps} />
                <YAxis {...AxisProps} />
                <Tooltip {...TooltipStyle} />
                <Bar dataKey="kg" fill="#C89B3C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Water Consumption" subtitle="L / km" />
          <CardBody>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={ANALYTICS.waterConsumption} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#E9ECEF" vertical={false} />
                <XAxis dataKey="month" {...AxisProps} />
                <YAxis {...AxisProps} />
                <Tooltip {...TooltipStyle} />
                <Bar dataKey="L" fill="#0F2747" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Failure Frequency" subtitle="Last 90 days" />
          <CardBody>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={ANALYTICS.failureFrequency} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#E9ECEF" vertical={false} />
                <XAxis dataKey="component" {...AxisProps} />
                <YAxis {...AxisProps} />
                <Tooltip {...TooltipStyle} />
                <Bar dataKey="n" fill="#DC3545" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Component Reliability" subtitle="MTBF · hours" />
          <CardBody>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={ANALYTICS.componentReliability} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#E9ECEF" vertical={false} />
                <XAxis dataKey="component" {...AxisProps} />
                <YAxis {...AxisProps} />
                <Tooltip {...TooltipStyle} />
                <Bar dataKey="mtbf" fill="#28A745" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Workshop Productivity" subtitle="Jobs completed / week" />
          <CardBody>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={ANALYTICS.workshopProductivity} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#E9ECEF" vertical={false} />
                <XAxis dataKey="week" {...AxisProps} />
                <YAxis {...AxisProps} />
                <Tooltip {...TooltipStyle} />
                <Bar dataKey="jobs" fill="#0F2747" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Maintenance Cost Analysis" subtitle="₹ Lakhs" />
          <CardBody>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={ANALYTICS.maintenanceCost} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="#E9ECEF" vertical={false} />
                <XAxis dataKey="month" {...AxisProps} />
                <YAxis {...AxisProps} />
                <Tooltip {...TooltipStyle} />
                <Line type="monotone" dataKey="cost" stroke="#F4A100" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
