import { Cloud } from "lucide-react";
import { WEATHER } from "@/data/mockData";
import { Card, CardHeader, CardBody } from "@/components/Card";

export default function WeatherWidget({ weather = WEATHER, testId }) {
  return (
    <Card testId={testId || "weather-widget"}>
      <CardHeader
        title="Weather"
        subtitle={weather.location}
        action={<Cloud className="w-5 h-5 text-[#0F2747]" />}
      />
      <CardBody>
        <div className="flex items-end gap-3">
          <div className="text-5xl font-bold text-[#0F2747] tracking-tight leading-none">{weather.temp}°</div>
          <div className="text-sm text-[#495057] pb-1">{weather.condition}</div>
        </div>
        <div className="grid grid-cols-3 gap-3 mt-4 text-center">
          <div className="p-2 bg-[#F8F9FA] rounded-lg">
            <div className="text-[10px] uppercase tracking-wider text-[#495057]">Humidity</div>
            <div className="text-sm font-bold text-[#0F2747] mt-0.5">{weather.humidity}%</div>
          </div>
          <div className="p-2 bg-[#F8F9FA] rounded-lg">
            <div className="text-[10px] uppercase tracking-wider text-[#495057]">Wind</div>
            <div className="text-sm font-bold text-[#0F2747] mt-0.5">{weather.wind} km/h</div>
          </div>
          <div className="p-2 bg-[#F8F9FA] rounded-lg">
            <div className="text-[10px] uppercase tracking-wider text-[#495057]">Visibility</div>
            <div className="text-sm font-bold text-[#0F2747] mt-0.5">{weather.visibility}</div>
          </div>
        </div>
        <div className="mt-4 p-3 border border-[#F4A100]/30 bg-[#F4A100]/5 rounded-lg text-xs text-[#0F2747] leading-relaxed">
          <div className="text-[10px] uppercase tracking-wider font-semibold text-[#F4A100] mb-0.5">
            Operational Advisory
          </div>
          {weather.advisory}
        </div>
      </CardBody>
    </Card>
  );
}
