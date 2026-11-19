import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock3, MapPin, Radio, RefreshCw, Route, Train, TriangleAlert } from "lucide-react";

const STATIONS = [
  { code: "NJP", label: "New Jalpaiguri", x: 7, y: 78 },
  { code: "SGUJ", label: "Siliguri Jn", x: 16, y: 77 },
  { code: "SN", label: "Sukna", x: 25, y: 68 },
  { code: "RTG", label: "Rangtong", x: 34, y: 59 },
  { code: "TDH", label: "Tindharia", x: 43, y: 51 },
  { code: "GBE", label: "Gayabari", x: 52, y: 55 },
  { code: "MHN", label: "Mahanadi", x: 61, y: 46 },
  { code: "KGN", label: "Kurseong", x: 67, y: 37 },
  { code: "TUNG", label: "Tung", x: 73, y: 31 },
  { code: "SAD", label: "Sonada", x: 78, y: 24 },
  { code: "GHUM", label: "Ghum", x: 85, y: 20 },
  { code: "DJ", label: "Darjeeling", x: 93, y: 14 },
];

const TRACK_PATH = "M 7 78 C 12 81, 16 76, 20 73 S 27 69, 34 59 S 39 47, 43 51 S 49 59, 52 55 S 57 41, 61 46 S 65 42, 67 37 S 70 31, 73 31 S 76 20, 78 24 S 82 19, 85 20 S 90 8, 93 14";
const FRESHNESS_MS = 10 * 60 * 1000;

function isFresh(live) {
  if (!live?.lastUpdatedAt) return false;
  const updated = new Date(live.lastUpdatedAt).getTime();
  return Number.isFinite(updated) && Date.now() - updated >= 0 && Date.now() - updated <= FRESHNESS_MS;
}

function markerFor(service) {
  const live = service.live;
  if (live?.status !== "running" || !live.currentLocation?.isActualPosition || !isFresh(live)) return null;
  const station = STATIONS.find((item) => item.code === live.currentLocation.stationCode);
  return station ? { ...station, fresh: true } : null;
}

function statusFor(service) {
  const live = service.live;
  if (live?.status === "running" && markerFor(service)) return "Live position verified";
  if (live?.status === "running") return "Position withheld — stale or unverified";
  return service.boardStatus?.type?.replaceAll("-", " ") || live?.status?.replaceAll("-", " ") || "Status unavailable";
}

export default function DhrOperationsMap() {
  const [services, setServices] = useState([]);
  const [syncedAt, setSyncedAt] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/dhr-services?at=${Date.now()}`);
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload?.error?.message || "Live DHR service data is unavailable.");
      setServices(payload.data.services || []);
      setSyncedAt(payload.data.fetchedAt);
      setError("");
    } catch (requestError) {
      setError(requestError.message || "Could not refresh current DHR services.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(interval);
  }, [refresh]);

  const activeMarkers = useMemo(() => services.map((service, index) => ({ service, index, point: markerFor(service) })).filter((item) => item.point), [services]);

  return <div className="space-y-6" data-testid="dhr-operations-map">
    <div className="rounded-xl border border-[#C89B3C]/30 bg-[#C89B3C]/10 p-4 flex gap-3">
      <Route className="h-5 w-5 shrink-0 text-[#0F2747]" />
      <div><h2 className="font-bold text-[#0F2747]">DHR live operations board</h2><p className="text-sm text-[#495057]">A self-contained operational route diagram. Pins appear only for provider-confirmed, fresh telemetry; stale readings are deliberately excluded.</p></div>
    </div>
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="overflow-hidden rounded-xl border border-[#d7c7a5] bg-[#f7efd9] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dccba4] bg-[#f2e3bf] px-5 py-4"><div><h3 className="font-bold text-[#0F2747]">Hand-drawn DHR corridor</h3><p className="text-xs text-[#6d5a35]">New Jalpaiguri → Darjeeling · stations shown as an operational schematic</p></div><div className="flex items-center gap-2 text-xs font-semibold text-[#0F2747]"><span className="h-2 w-2 rounded-full bg-[#28A745]" />{activeMarkers.length} verified live position{activeMarkers.length === 1 ? "" : "s"}</div></div>
        <div className="relative min-h-[510px] overflow-hidden bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,.8),transparent_28%),linear-gradient(135deg,#f8f0db,#efe1bd)]">
          <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(108,83,40,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(108,83,40,.12)_1px,transparent_1px)] [background-size:28px_28px]" />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-label="Darjeeling Himalayan Railway operational corridor">
            <path d={TRACK_PATH} fill="none" stroke="#5d4930" strokeWidth="1.4" strokeLinecap="round" />
            <path d={TRACK_PATH} fill="none" stroke="#c89b3c" strokeWidth="0.55" strokeLinecap="round" strokeDasharray="2 1.2" />
          </svg>
          {STATIONS.map((station) => <div key={station.code} className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: `${station.x}%`, top: `${station.y}%` }}><div className="h-3.5 w-3.5 rounded-full border-2 border-[#f7efd9] bg-[#0F2747] shadow" /><div className="mt-1 whitespace-nowrap text-center text-[10px] font-bold text-[#3e3020] [text-shadow:0_1px_0_#fff]">{station.label}</div></div>)}
          {activeMarkers.map(({ service, index, point }) => <div key={service.number} className="absolute z-20" style={{ left: `${point.x}%`, top: `${point.y}%`, transform: `translate(${-50 + (index % 3) * 35}%, ${-125 - Math.floor(index / 3) * 70}%)` }} title={`${service.number}: ${service.name}`}><div className="flex h-9 min-w-9 items-center justify-center gap-1 rounded-full border-2 border-white bg-[#DC3545] px-2 text-[10px] font-bold text-white shadow-lg"><Train className="h-3.5 w-3.5" />{service.number}</div><div className="mx-auto h-2 w-2 rotate-45 bg-[#DC3545] -mt-1" /></div>)}
          {!loading && activeMarkers.length === 0 && <div className="absolute inset-x-0 bottom-6 mx-auto w-max rounded-full border border-[#cdbb92] bg-[#fff8e8]/90 px-4 py-2 text-xs font-semibold text-[#6d5a35]">No verified DHR train positions at this moment</div>}
        </div>
      </section>
      <aside className="space-y-4"><section className="rounded-xl border border-[#E9ECEF] bg-white p-5"><div className="flex items-center justify-between"><div className="flex items-center gap-2"><Radio className="h-4 w-4 text-[#0F2747]" /><h3 className="font-bold text-[#0F2747]">Current service feed</h3></div><button onClick={refresh} disabled={loading} className="rounded-lg p-2 text-[#0F2747] hover:bg-[#F8F9FA] disabled:opacity-50" aria-label="Refresh current services"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></button></div><p className="mt-3 text-sm text-[#495057]">Terminal boards from New Jalpaiguri and Darjeeling are refreshed every minute.</p>{syncedAt && <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-[#198754]"><Clock3 className="h-3.5 w-3.5" />Last provider sync: {new Date(syncedAt).toLocaleString("en-IN")}</p>}</section>{error && <section className="rounded-xl border border-[#DC3545]/25 bg-[#DC3545]/5 p-4"><div className="flex gap-2"><TriangleAlert className="h-4 w-4 shrink-0 text-[#DC3545]" /><p className="text-sm text-[#842029]">{error}</p></div></section>}<section className="rounded-xl border border-[#E9ECEF] bg-white overflow-hidden"><div className="border-b border-[#E9ECEF] px-5 py-4"><h3 className="font-bold text-[#0F2747]">DHR services in current window</h3><p className="mt-1 text-xs text-[#495057]">{services.length} scheduled services detected</p></div><div className="max-h-[355px] divide-y divide-[#E9ECEF] overflow-y-auto">{services.map((service) => <div key={service.number} className="px-5 py-3"><div className="flex justify-between gap-3"><span className="font-mono text-xs font-bold text-[#0F2747]">{service.number}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${markerFor(service) ? "bg-[#28A745]/10 text-[#198754]" : "bg-[#F8F9FA] text-[#6c757d]"}`}>{statusFor(service)}</span></div><p className="mt-1 text-xs text-[#495057]">{service.name}</p></div>)}{!loading && services.length === 0 && <p className="px-5 py-8 text-center text-sm text-[#495057]">No DHR service records returned for the current window.</p>}</div></section></aside>
    </div>
  </div>;
}
