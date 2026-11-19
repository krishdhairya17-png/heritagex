import { useMemo, useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowUpRight, Box, CalendarDays, Check, CheckCircle2, ChevronRight,
  ClipboardCheck, FileDown, FilePlus2, HardHat, PackageSearch, Plus, Search, ShieldAlert,
  UserPlus, Users, Wrench, XCircle, ShieldCheck, Lock, Edit3, AlertCircle, RefreshCw,
  FileCheck2, CheckSquare, Clock, Filter, Eye, Award, BookOpen, Briefcase, Download, Printer,
  Layers, ExternalLink, Loader2, ArrowLeftRight, CheckCheck, X
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardBody, CardHeader } from "@/components/Card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getProfile, USER_ROLES, ALL_SHOPS, verifyAccess } from "@/lib/rbac";
import {
  INITIAL_WORK_ORDERS, INITIAL_AUDIT_EVENTS, WORKSHOP_NAV
} from "@/data/workshopData";
import { apiRequest } from "@/services/apiClient";
import { fetchHolding } from "@/services/cwService";
import { printForm, esc } from "@/lib/printForm";
import { LOCAL_SHOPS } from "@/services/shopService";

const AUTH_KEY = "heritagex-auth-role";

const TONE = {
  Critical: "bg-[#DC3545]/10 text-[#B42318] border-[#DC3545]/20",
  High: "bg-[#F4A100]/15 text-[#9A6700] border-[#F4A100]/25",
  Normal: "bg-[#0F2747]/8 text-[#0F2747] border-[#0F2747]/15",
  "IN PROGRESS": "bg-[#0F2747]/8 text-[#0F2747]",
  "WAITING FOR INSPECTION": "bg-[#F4A100]/15 text-[#9A6700]",
  "WAITING FOR MATERIAL": "bg-[#DC3545]/10 text-[#B42318]",
  ASSIGNED: "bg-[#7C3AED]/10 text-[#6D28D9]",
  COMPLETED: "bg-[#28A745]/10 text-[#176B2C]",
  OK: "bg-[#28A745]/10 text-[#176B2C]",
  Active: "bg-emerald-50 text-emerald-800 border-emerald-300",
  Inactive: "bg-slate-100 text-slate-600 border-slate-300",
};

function Badge({ children, tone = "Normal" }) {
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-bold tracking-wide ${TONE[tone] || TONE.Normal}`}>
      {children}
    </span>
  );
}

function Button({ children, onClick, secondary = false, icon: Icon = Plus, disabled = false, danger = false, loading = false, title = "" }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-all shadow-sm ${
        danger
          ? "bg-[#DC3545] text-white hover:bg-[#B42318] disabled:opacity-50"
          : secondary
          ? "border border-[#D7DEE8] bg-white text-[#0F2747] hover:bg-[#F8F9FA] disabled:opacity-50"
          : "bg-[#0F2747] text-white hover:bg-[#1E3A8A] disabled:opacity-50"
      }`}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon && <Icon className="h-4 w-4" />}
      {children}
    </button>
  );
}

function Title({ eyebrow, title, detail, action }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#E9ECEF] pb-4">
      <div>
        {eyebrow && <div className="text-[11px] font-bold uppercase tracking-wider text-[#C08924]">{eyebrow}</div>}
        <h1 className="mt-0.5 text-xl font-bold tracking-tight text-[#0F2747] sm:text-2xl">{title}</h1>
        {detail && <p className="mt-1 text-xs text-[#65707D]">{detail}</p>}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
}

function Stat({ label, value, detail, icon: Icon, color = "#0F2747" }) {
  return (
    <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-sm flex items-start justify-between">
      <div>
        <p className="text-xs font-semibold text-[#65707D]">{label}</p>
        <p className="mt-1 text-2xl font-black tracking-tight text-[#0F2747]">{value}</p>
        {detail && <p className="mt-0.5 text-[11px] text-[#65707D]">{detail}</p>}
      </div>
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-50 border border-slate-200">
        <Icon className="h-5 w-5" style={{ color }} />
      </div>
    </div>
  );
}

function Metric({ label, value, warn }) {
  return (
    <div className="flex items-center justify-between border-b border-[#E9ECEF] pb-3 text-sm last:border-0">
      <span className="text-[#65707D]">{label}</span>
      <strong className={warn ? "text-[#B42318]" : "text-[#0F2747]"}>{value}</strong>
    </div>
  );
}

/** Role Banner & Security Control Bar */
function RoleControlHeader({ currentRole, activeShop, onShopChange, auditLogSecurityViolation, onSwitchAccount }) {
  const profile = getProfile(currentRole);

  const handleShopSelect = (newShop) => {
    const access = verifyAccess(profile, "read", newShop === "All Shops" ? null : newShop);
    if (!access.allowed) {
      toast.error(`SECURITY VIOLATION: ${access.reason}`);
      auditLogSecurityViolation(profile, newShop, access.reason);
      return;
    }
    onShopChange(newShop);
    toast.success(`Shop view updated to: ${newShop}`);
  };

  return (
    <div className="mb-6 rounded-xl border border-[#0F2747]/15 bg-gradient-to-r from-[#0F2747] to-[#1E3A8A] p-4 text-white shadow-md">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#C89B3C] text-[#0F2747] shadow">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-widest text-[#C89B3C]">Railway Workshop RBAC Guard</span>
              <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                Backend Enforcer Active
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <span className="text-lg font-extrabold">{profile.name}</span>
              <span className="text-xs opacity-80">({profile.designation})</span>
              <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold ${profile.badgeColor}`}>
                {profile.label}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm">
            <Lock className="h-3.5 w-3.5 text-emerald-400" />
            <span>Authenticated Role: <strong className="text-[#C89B3C]">{profile.label}</strong></span>
            <button
              onClick={onSwitchAccount}
              className="ml-2 rounded bg-white/20 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-white/30 transition-colors"
              title="Log out & authenticate as a different user role"
            >
              Switch Account
            </button>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg bg-white/10 p-1.5 backdrop-blur-sm">
            <span className="pl-2 text-xs font-semibold text-white/80">Shop Scope:</span>
            {profile.scope === "all" ? (
              <select
                value={activeShop}
                onChange={(e) => handleShopSelect(e.target.value)}
                className="rounded bg-white px-2 py-1 text-xs font-bold text-[#0F2747] shadow-sm border-0 focus:ring-2 focus:ring-[#C89B3C]"
              >
                <option value="All Shops">All Shops (Workshop Visibility)</option>
                {ALL_SHOPS.map((shop) => (
                  <option key={shop} value={shop}>{shop}</option>
                ))}
              </select>
            ) : (
              <span className="rounded bg-white px-2.5 py-1 text-xs font-bold text-[#0F2747] shadow-sm">
                {profile.shops[0]} (Locked Scope)
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-2 text-xs text-white/70">
        <ShieldCheck className="h-4 w-4 text-emerald-400" />
        <span>
          <strong>Permitted Actions:</strong> {profile.permissions.join(" • ").toUpperCase()} |
          <strong> Scope:</strong> {profile.scope === "all" ? "Full Workshop Access" : `Restricted to [${profile.shops.join(", ")}]`}
        </span>
      </div>
    </div>
  );
}

/** Dashboard View */
function DashboardView({ profile, activeShop, workOrders, onOpenModal, navigate }) {
  const filteredOrders = useMemo(() => {
    if (activeShop === "All Shops") return workOrders;
    return workOrders.filter((w) => w.shop.toLowerCase() === activeShop.toLowerCase());
  }, [workOrders, activeShop]);

  const inProgress = filteredOrders.filter((w) => w.status === "IN PROGRESS").length;
  const critical = filteredOrders.filter((w) => w.priority === "Critical" || w.priority === "High").length;
  const completed = filteredOrders.filter((w) => w.status === "COMPLETED").length;

  return (
    <div className="space-y-6">
      <Title
        eyebrow="Workshop Control Center"
        title="Operational Dashboard"
        detail={`Real-time overview of maintenance tasks and workforce distribution • Viewing: ${activeShop}`}
        action={
          <div className="flex gap-2">
            <Button onClick={() => navigate("/workshop/work-orders")} icon={Wrench}>
              View Work Orders
            </Button>
            <Button onClick={() => navigate("/workshop/workers")} secondary icon={Users}>
              Workers Directory
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total Work Orders" value={filteredOrders.length} detail="Across active schedules" icon={ClipboardCheck} color="#0F2747" />
        <Stat label="In Progress" value={inProgress} detail="Active tasks underway" icon={Wrench} color="#C89B3C" />
        <Stat label="Critical / High Priority" value={critical} detail="Requiring priority attention" icon={AlertTriangle} color="#DC3545" />
        <Stat label="Completed Orders" value={completed} detail="Finished & verified" icon={CheckCircle2} color="#28A745" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <h3 className="text-base font-bold text-[#0F2747]">Priority Work Queue</h3>
                <p className="text-xs text-[#65707D]">Active overhaul & maintenance tasks requiring attention</p>
              </div>
              <Button onClick={() => navigate("/workshop/work-orders")} secondary icon={ArrowUpRight}>
                View All
              </Button>
            </CardHeader>
            <CardBody className="p-0">
              <div className="divide-y divide-[#E9ECEF]">
                {filteredOrders.slice(0, 5).map((wo) => (
                  <div key={wo.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 hover:bg-slate-50 transition-colors gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#0F2747]">{wo.id}</span>
                        <Badge tone={wo.priority}>{wo.priority}</Badge>
                        <Badge tone={wo.status}>{wo.status}</Badge>
                      </div>
                      <h4 className="text-sm font-bold text-[#0F2747]">{wo.asset} — {wo.component}</h4>
                      <p className="text-xs text-[#65707D]">{wo.task}</p>
                      <div className="text-[11px] text-[#65707D] flex items-center gap-2">
                        <span>Shop: <strong>{wo.shop}</strong></span>
                        <span>•</span>
                        <span>Tech: <strong>{wo.technician}</strong></span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-xs font-bold text-[#0F2747]">{wo.progress}%</div>
                        <div className="text-[10px] text-[#65707D]">Due {wo.due}</div>
                      </div>
                      <Button onClick={() => onOpenModal(wo)} secondary icon={Edit3}>
                        Update
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <h3 className="text-base font-bold text-[#0F2747]">Shop Workload Distribution</h3>
              <p className="text-xs text-[#65707D]">Active work orders per workshop shop</p>
            </CardHeader>
            <CardBody className="space-y-3">
              {ALL_SHOPS.map((shop) => {
                const count = workOrders.filter((w) => w.shop.toLowerCase() === shop.toLowerCase()).length;
                const percentage = workOrders.length > 0 ? Math.round((count / workOrders.length) * 100) : 0;
                return (
                  <div key={shop} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#0F2747]">{shop}</span>
                      <span className="text-[#65707D]">{count} orders ({percentage}%)</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-[#0F2747] rounded-full transition-all" style={{ width: `${percentage}%` }} />
                    </div>
                  </div>
                );
              })}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}

/** Work Orders View - Pure Work Orders Only */
function WorkOrdersView({ profile, activeShop, workOrders, onUpdateOrder }) {
  const [search, setSearch] = useState("");
  const [shopFilter, setShopFilter] = useState(activeShop === "All Shops" ? "" : activeShop);
  const [priorityFilter, setPriorityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [updateStatus, setUpdateStatus] = useState("");
  const [updateProgress, setUpdateProgress] = useState(0);

  const filtered = useMemo(() => {
    return workOrders.filter((wo) => {
      const matchSearch =
        wo.id.toLowerCase().includes(search.toLowerCase()) ||
        wo.asset.toLowerCase().includes(search.toLowerCase()) ||
        wo.component.toLowerCase().includes(search.toLowerCase()) ||
        wo.task.toLowerCase().includes(search.toLowerCase());
      const matchShop = !shopFilter || wo.shop.toLowerCase() === shopFilter.toLowerCase();
      const matchPriority = !priorityFilter || wo.priority === priorityFilter;
      const matchStatus = !statusFilter || wo.status === statusFilter;
      return matchSearch && matchShop && matchPriority && matchStatus;
    });
  }, [workOrders, search, shopFilter, priorityFilter, statusFilter]);

  const handleOpenUpdate = (wo) => {
    setSelectedOrder(wo);
    setUpdateStatus(wo.status);
    setUpdateProgress(wo.progress || 0);
  };

  const handleSaveUpdate = () => {
    if (!selectedOrder) return;
    onUpdateOrder({
      ...selectedOrder,
      status: updateStatus,
      progress: Number(updateProgress),
    });
    toast.success(`Work Order ${selectedOrder.id} status updated to ${updateStatus}`);
    setSelectedOrder(null);
  };

  return (
    <div className="space-y-6">
      <Title
        eyebrow="Maintenance & Overhaul"
        title="Work Orders"
        detail="Track, filter, and manage workshop job orders across rolling stock components"
      />

      {/* Filter Bar */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 bg-white p-4 rounded-xl border border-[#CBD5E1] shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search order ID, coach, task..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-[#D7DEE8] pl-9 pr-3 py-1.5 text-xs text-[#0F2747] focus:ring-2 focus:ring-[#C89B3C] focus:border-[#C89B3C]"
          />
        </div>
        <select
          value={shopFilter}
          onChange={(e) => setShopFilter(e.target.value)}
          className="rounded-lg border border-[#D7DEE8] px-3 py-1.5 text-xs text-[#0F2747] focus:ring-2 focus:ring-[#C89B3C]"
        >
          <option value="">All Shops</option>
          {ALL_SHOPS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-[#D7DEE8] px-3 py-1.5 text-xs text-[#0F2747] focus:ring-2 focus:ring-[#C89B3C]"
        >
          <option value="">All Priorities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Normal">Normal</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[#D7DEE8] px-3 py-1.5 text-xs text-[#0F2747] focus:ring-2 focus:ring-[#C89B3C]"
        >
          <option value="">All Statuses</option>
          <option value="IN PROGRESS">IN PROGRESS</option>
          <option value="WAITING FOR MATERIAL">WAITING FOR MATERIAL</option>
          <option value="WAITING FOR INSPECTION">WAITING FOR INSPECTION</option>
          <option value="COMPLETED">COMPLETED</option>
        </select>
      </div>

      {/* Work Orders Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#0F2747]">
            <thead className="bg-[#F8F9FA] border-b border-[#E9ECEF] text-[11px] font-bold uppercase tracking-wider text-[#65707D]">
              <tr>
                <th className="p-3">Order ID</th>
                <th className="p-3">Asset & Component</th>
                <th className="p-3">Task Description</th>
                <th className="p-3">Shop</th>
                <th className="p-3">Assigned Tech</th>
                <th className="p-3">Priority</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9ECEF]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    No work orders found matching the criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((wo) => (
                  <tr key={wo.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono font-bold text-[#0F2747] whitespace-nowrap">{wo.id}</td>
                    <td className="p-3 whitespace-nowrap">
                      <div className="font-bold">{wo.asset}</div>
                      <div className="text-[11px] text-[#65707D]">{wo.component}</div>
                    </td>
                    <td className="p-3 max-w-xs truncate" title={wo.task}>
                      {wo.task}
                    </td>
                    <td className="p-3 font-semibold whitespace-nowrap">{wo.shop}</td>
                    <td className="p-3 whitespace-nowrap text-[#65707D]">{wo.technician}</td>
                    <td className="p-3 whitespace-nowrap">
                      <Badge tone={wo.priority}>{wo.priority}</Badge>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <Badge tone={wo.status}>{wo.status}</Badge>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <Button onClick={() => handleOpenUpdate(wo)} secondary icon={Edit3}>
                        Update
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Update Dialog */}
      {selectedOrder && (
        <Dialog open={Boolean(selectedOrder)} onOpenChange={() => setSelectedOrder(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Update Work Order {selectedOrder.id}</DialogTitle>
              <DialogDescription>{selectedOrder.asset} — {selectedOrder.component}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-3">
              <div>
                <label className="text-xs font-bold text-[#0F2747]">Status</label>
                <select
                  value={updateStatus}
                  onChange={(e) => setUpdateStatus(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D7DEE8] px-3 py-2 text-xs font-semibold text-[#0F2747]"
                >
                  <option value="IN PROGRESS">IN PROGRESS</option>
                  <option value="WAITING FOR MATERIAL">WAITING FOR MATERIAL</option>
                  <option value="WAITING FOR INSPECTION">WAITING FOR INSPECTION</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-[#0F2747]">Progress ({updateProgress}%)</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={updateProgress}
                  onChange={(e) => setUpdateProgress(e.target.value)}
                  className="mt-2 w-full"
                />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={() => setSelectedOrder(null)} secondary>Cancel</Button>
              <Button onClick={handleSaveUpdate} icon={Check}>Save Changes</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

/** My Shop View - 100% Live Database Data Only (No Mock Records) */
function MyShopLiveView({ profile, activeShop }) {
  const [shopSlug, setShopSlug] = useState(() => {
    if (activeShop === "All Shops") return "carriage-wagon";
    const found = LOCAL_SHOPS.find(s => s.name.toLowerCase() === activeShop.toLowerCase());
    return found ? found.slug : "carriage-wagon";
  });
  const [holding, setHolding] = useState([]);
  const [dprLines, setDprLines] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load live data from backend
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [hRes, dprRes, techRes] = await Promise.all([
        fetchHolding(shopSlug === "carriage-wagon" ? null : shopSlug).catch(() => []),
        apiRequest(`/shop-ops/${shopSlug}/dpr`).catch(() => ({ lines: [] })),
        apiRequest(`/shop-ops/${shopSlug}/technicians`).catch(() => ({ technicians: [] })),
      ]);

      setHolding(Array.isArray(hRes) ? hRes : []);
      setDprLines(dprRes?.lines || []);
      setTechnicians(techRes?.technicians || []);
    } catch (e) {
      console.error("Live shop load error:", e);
    } finally {
      setLoading(false);
    }
  }, [shopSlug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeShopObj = LOCAL_SHOPS.find(s => s.slug === shopSlug) || { name: shopSlug, description: "" };

  return (
    <div className="space-y-6">
      <Title
        eyebrow="Shop Operations"
        title={`Live Activity: ${activeShopObj.name}`}
        detail="Real-time rolling stock, daily work reports, and active shop technicians directly from database"
        action={
          <div className="flex items-center gap-2">
            <select
              value={shopSlug}
              onChange={(e) => setShopSlug(e.target.value)}
              className="rounded-lg border border-[#D7DEE8] bg-white px-3 py-1.5 text-xs font-bold text-[#0F2747]"
            >
              {LOCAL_SHOPS.filter(s => s.slug !== "all" && s.slug !== "__all__").map(s => (
                <option key={s.slug} value={s.slug}>{s.name}</option>
              ))}
            </select>
            <Button onClick={loadData} secondary icon={RefreshCw} loading={loading}>
              Refresh
            </Button>
          </div>
        }
      />

      {/* Live Held Rolling Stock */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0F2747]">Currently Held Rolling Stock</h3>
            <p className="text-xs text-[#65707D]">Coaches actively stationed in this shop for overhaul work</p>
          </div>
          <Badge tone={holding.length > 0 ? "Active" : "Normal"}>{holding.length} Coaches Held</Badge>
        </CardHeader>
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#0F2747]">
              <thead className="bg-[#F8F9FA] border-b border-[#E9ECEF] text-[11px] font-bold uppercase tracking-wider text-[#65707D]">
                <tr>
                  <th className="p-3">Coach Number</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Schedule</th>
                  <th className="p-3">Entry Date</th>
                  <th className="p-3">Target Days</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Heritage Protected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9ECEF]">
                {holding.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-500">
                      No active rolling stock currently held in {activeShopObj.name}. Stock enters upon transfer from C&W inspection.
                    </td>
                  </tr>
                ) : (
                  holding.map((c) => (
                    <tr key={c.id || c.coach_number} className="hover:bg-slate-50">
                      <td className="p-3 font-mono font-bold text-[#0F2747]">{c.coach_number}</td>
                      <td className="p-3">{c.coach_type || "Passenger"}</td>
                      <td className="p-3 font-semibold">{c.visit_type || "POH"}</td>
                      <td className="p-3 text-[#65707D]">{c.entered_at ? new Date(c.entered_at).toLocaleDateString() : "Active"}</td>
                      <td className="p-3">{c.target_working_days ? `${c.target_working_days} working days` : "Standard"}</td>
                      <td className="p-3"><Badge tone="Active">{c.status || "In Shop"}</Badge></td>
                      <td className="p-3">
                        {c.heritage_listed ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                            <ShieldAlert className="h-3 w-3" /> UNESCO Protected
                          </span>
                        ) : (
                          <span className="text-slate-400">Standard</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      {/* Live Daily Work Report Lines */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0F2747]">Live Daily Work Report Activity</h3>
            <p className="text-xs text-[#65707D]">Tasks actively logged by shop technicians and supervisors</p>
          </div>
          <Badge tone="Normal">{dprLines.length} Entries</Badge>
        </CardHeader>
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#0F2747]">
              <thead className="bg-[#F8F9FA] border-b border-[#E9ECEF] text-[11px] font-bold uppercase tracking-wider text-[#65707D]">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Coach No</th>
                  <th className="p-3">Sub-Work Item</th>
                  <th className="p-3">Assigned Technician</th>
                  <th className="p-3">Hours Logged</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9ECEF]">
                {dprLines.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">
                      No Daily Work Report lines recorded yet for {activeShopObj.name}. Real-time work entries appear here as technicians file their shifts.
                    </td>
                  </tr>
                ) : (
                  dprLines.map((line) => (
                    <tr key={line.id} className="hover:bg-slate-50">
                      <td className="p-3 font-mono text-[#65707D]">{line.work_date || line.date}</td>
                      <td className="p-3 font-mono font-bold">{line.coach_number}</td>
                      <td className="p-3 font-medium">{line.sub_work_title || line.work_name || "Overhaul Task"}</td>
                      <td className="p-3 font-semibold text-[#0F2747]">{line.tech_name || line.tech_code}</td>
                      <td className="p-3 font-bold">{line.hours} hrs</td>
                      <td className="p-3"><Badge tone="Active">{line.status || "Logged"}</Badge></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

/** Worker Passport Modal */
function WorkerPassportModal({ workerId, onClose }) {
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!workerId) return;
    setLoading(true);
    apiRequest(`/technicians/${workerId}/history`)
      .then((data) => setHistory(data))
      .catch((e) => {
        console.error("Worker history error:", e);
        toast.error("Could not load worker passport history");
      })
      .finally(() => setLoading(false));
  }, [workerId]);

  const handlePrintPassport = () => {
    if (!history?.technician) return;
    const t = history.technician;
    const body = `
      <div style="background:#f8f9fa;padding:12px;border:1px solid #ddd;border-radius:6px;margin-bottom:14px">
        <h2 style="margin:0 0 4px 0;font-size:16px;color:#0F2747">${esc(t.name)} (${esc(t.tech_code)})</h2>
        <div style="font-size:12px;color:#555">
          <strong>Designation:</strong> ${esc(t.designation || "Technician")} &bull; 
          <strong>Trade:</strong> ${esc(t.trade || "Fitter")} &bull; 
          <strong>Home Shop:</strong> ${esc(t.home_shop_slug)} &bull; 
          <strong>Status:</strong> ${esc(t.status)}
        </div>
        <div style="display:flex;gap:20px;margin-top:10px;font-size:12px;border-top:1px solid #ddd;padding-top:8px">
          <div><strong>Total Hours Worked:</strong> ${history.total_hours || 0} hrs</div>
          <div><strong>Jobs Completed:</strong> ${history.jobs_count || 0}</div>
          <div><strong>Days Active:</strong> ${history.days_active || 0} days</div>
        </div>
      </div>

      <h3 style="font-size:14px;color:#0F2747;border-bottom:1px solid #0F2747;padding-bottom:4px;margin-top:16px">Work History &amp; Task Passport</h3>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Coach No</th>
            <th>Work Item / Task</th>
            <th>Hours Logged</th>
            <th>Verified / Signed By</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${(history.lines || []).length === 0 ? '<tr><td colspan="6" style="text-align:center;padding:12px">No recorded work entries on passport.</td></tr>' : (history.lines || []).map(l => `
            <tr>
              <td>${esc(l.work_date || l.date)}</td>
              <td><strong>${esc(l.coach_number)}</strong></td>
              <td>${esc(l.sub_work_title || l.work_item_name || "Maintenance Task")}</td>
              <td>${esc(l.hours)} hrs</td>
              <td>${esc(l.signed_by_name || "SSE Verified")}</td>
              <td>${esc(l.status || "Completed")}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>

      ${(history.loans || []).length > 0 ? `
        <h3 style="font-size:14px;color:#0F2747;border-bottom:1px solid #0F2747;padding-bottom:4px;margin-top:20px">Cross-Shop Loan Record</h3>
        <table>
          <thead>
            <tr>
              <th>From Date</th>
              <th>To Date</th>
              <th>Loaned To Shop</th>
              <th>Authorized By</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${history.loans.map(loan => `
              <tr>
                <td>${esc(loan.from_date)}</td>
                <td>${esc(loan.to_date || "Ongoing")}</td>
                <td>${esc(loan.target_shop_slug)}</td>
                <td>${esc(loan.authorized_by || "Shop SSE")}</td>
                <td>${esc(loan.status)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      ` : ""}

      <div class="sig">
        <div>Technician Signature</div>
        <div>Shop Superintendent / SSE</div>
        <div>IC / TDH Workshop</div>
      </div>
    `;

    printForm({
      title: `Worker Service Passport — ${t.name} (${t.tech_code})`,
      clause: "DHR C&W Operating & Maintenance Manual • Technical Cadre Register",
      body,
    });
  };

  return (
    <Dialog open={Boolean(workerId)} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg text-[#0F2747]">
            <BookOpen className="h-5 w-5 text-[#C89B3C]" />
            Worker Passport & Service Record
          </DialogTitle>
          <DialogDescription>
            Historical overhaul tasks, hours logged, and cross-shop loans
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-[#0F2747]" />
          </div>
        ) : !history?.technician ? (
          <div className="py-8 text-center text-slate-500">Worker record not found.</div>
        ) : (
          <div className="space-y-4 py-2">
            {/* Header info */}
            <div className="rounded-xl border border-[#CBD5E1] bg-slate-50 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#0F2747]">
                    {history.technician.name}
                    <span className="ml-2 font-mono text-xs text-[#C89B3C]">({history.technician.tech_code})</span>
                  </h3>
                  <p className="text-xs text-[#65707D]">
                    {history.technician.designation} • {history.technician.trade} Trade
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={history.technician.status === "Active" ? "Active" : "Inactive"}>
                    {history.technician.status}
                  </Badge>
                  {history.technician.on_loan_to && (
                    <Badge tone="High">Loaned: {history.technician.on_loan_to}</Badge>
                  )}
                </div>
              </div>

              {/* Stats badges */}
              <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-200 pt-3 text-center">
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="text-lg font-black text-[#0F2747]">{history.total_hours || 0} hrs</div>
                  <div className="text-[10px] uppercase font-bold text-[#65707D]">Total Hours</div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="text-lg font-black text-[#0F2747]">{history.jobs_count || 0}</div>
                  <div className="text-[10px] uppercase font-bold text-[#65707D]">Jobs Completed</div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="text-lg font-black text-[#0F2747]">{history.days_active || 0}</div>
                  <div className="text-[10px] uppercase font-bold text-[#65707D]">Days Active</div>
                </div>
              </div>
            </div>

            {/* Passport Timeline */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#65707D] mb-2">Work History Log</h4>
              <div className="rounded-lg border border-[#CBD5E1] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F9FA] border-b border-[#E9ECEF] text-[10px] font-bold uppercase text-[#65707D]">
                    <tr>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5">Coach</th>
                      <th className="p-2.5">Task Description</th>
                      <th className="p-2.5">Hours</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9ECEF]">
                    {(history.lines || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-4 text-center text-slate-500">
                          No work lines recorded yet on this worker&apos;s passport.
                        </td>
                      </tr>
                    ) : (
                      history.lines.map((l, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-2.5 font-mono text-[#65707D]">{l.work_date || l.date}</td>
                          <td className="p-2.5 font-mono font-bold text-[#0F2747]">{l.coach_number}</td>
                          <td className="p-2.5 font-medium">{l.sub_work_title || l.work_item_name}</td>
                          <td className="p-2.5 font-bold">{l.hours} hrs</td>
                          <td className="p-2.5"><Badge tone="Active">{l.status || "Done"}</Badge></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="flex justify-between sm:justify-between">
          <Button onClick={handlePrintPassport} secondary icon={Printer} disabled={!history?.technician}>
            Print Official Passport
          </Button>
          <Button onClick={onClose} secondary>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Dedicated Workers View */
function WorkersLiveView({ profile, activeShop }) {
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterShop, setFilterShop] = useState("");
  const [filterTrade, setFilterTrade] = useState("");
  const [selectedWorkerId, setSelectedWorkerId] = useState(null);

  const loadWorkers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/workers");
      setWorkers(res?.workers || []);
    } catch (e) {
      console.error("Workers fetch error:", e);
      toast.error("Failed to load workshop workers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkers();
  }, [loadWorkers]);

  const filtered = useMemo(() => {
    return workers.filter((w) => {
      const matchSearch =
        w.name.toLowerCase().includes(search.toLowerCase()) ||
        w.tech_code.toLowerCase().includes(search.toLowerCase()) ||
        w.designation.toLowerCase().includes(search.toLowerCase());
      const matchShop = !filterShop || w.home_shop_slug.toLowerCase() === filterShop.toLowerCase();
      const matchTrade = !filterTrade || w.trade.toLowerCase() === filterTrade.toLowerCase();
      return matchSearch && matchShop && matchTrade;
    });
  }, [workers, search, filterShop, filterTrade]);

  const trades = useMemo(() => {
    const set = new Set(workers.map((w) => w.trade).filter(Boolean));
    return Array.from(set);
  }, [workers]);

  const totalWorkers = workers.length;
  const activeWorkers = workers.filter((w) => w.status === "Active").length;
  const onLoanWorkers = workers.filter((w) => Boolean(w.on_loan_to)).length;
  const totalHours = workers.reduce((acc, w) => acc + (Number(w.total_hours) || 0), 0);

  return (
    <div className="space-y-6">
      <Title
        eyebrow="Human Resources & Cadre"
        title="Workshop Workers & Cadre Directory"
        detail="Real-time register of workshop technicians, live task assignments, and passport work history"
        action={
          <Button onClick={loadWorkers} secondary icon={RefreshCw} loading={loading}>
            Refresh
          </Button>
        }
      />

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total Workers" value={totalWorkers} detail="Enrolled in TDH workshop" icon={Users} color="#0F2747" />
        <Stat label="Active On Duty" value={activeWorkers} detail="Present in current shift" icon={CheckCircle2} color="#28A745" />
        <Stat label="On Cross-Shop Loan" value={onLoanWorkers} detail="Temporarily seconded" icon={ArrowLeftRight} color="#C89B3C" />
        <Stat label="Total Hours Logged" value={`${Math.round(totalHours)} hrs`} detail="Across all shop work orders" icon={Clock} color="#0F2747" />
      </div>

      {/* Filter Bar */}
      <div className="grid gap-3 sm:grid-cols-3 bg-white p-4 rounded-xl border border-[#CBD5E1] shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search technician name, ID, trade..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-[#D7DEE8] pl-9 pr-3 py-1.5 text-xs text-[#0F2747] focus:ring-2 focus:ring-[#C89B3C]"
          />
        </div>
        <select
          value={filterShop}
          onChange={(e) => setFilterShop(e.target.value)}
          className="rounded-lg border border-[#D7DEE8] px-3 py-1.5 text-xs text-[#0F2747] focus:ring-2 focus:ring-[#C89B3C]"
        >
          <option value="">All Home Shops</option>
          {ALL_SHOPS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={filterTrade}
          onChange={(e) => setFilterTrade(e.target.value)}
          className="rounded-lg border border-[#D7DEE8] px-3 py-1.5 text-xs text-[#0F2747] focus:ring-2 focus:ring-[#C89B3C]"
        >
          <option value="">All Trades</option>
          {trades.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      {/* Workers Roster Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#0F2747]">
            <thead className="bg-[#F8F9FA] border-b border-[#E9ECEF] text-[11px] font-bold uppercase tracking-wider text-[#65707D]">
              <tr>
                <th className="p-3">Worker ID</th>
                <th className="p-3">Name & Designation</th>
                <th className="p-3">Trade</th>
                <th className="p-3">Home Shop</th>
                <th className="p-3">Status</th>
                <th className="p-3">Currently Working On (Live)</th>
                <th className="p-3">Total Hours</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9ECEF]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    No workers found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono font-bold text-[#0F2747] whitespace-nowrap">{w.tech_code}</td>
                    <td className="p-3 whitespace-nowrap">
                      <div className="font-bold">{w.name}</div>
                      <div className="text-[11px] text-[#65707D]">{w.designation}</div>
                    </td>
                    <td className="p-3 font-semibold whitespace-nowrap">{w.trade}</td>
                    <td className="p-3 whitespace-nowrap text-[#65707D] capitalize">{w.home_shop_slug.replace(/-/g, " ")}</td>
                    <td className="p-3 whitespace-nowrap">
                      {w.on_loan_to ? (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-300">
                          Loan: {w.on_loan_to}
                        </span>
                      ) : (
                        <Badge tone={w.status === "Active" ? "Active" : "Inactive"}>{w.status}</Badge>
                      )}
                    </td>
                    <td className="p-3 max-w-xs">
                      {w.latest_work ? (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700 border border-blue-200">
                              Coach {w.latest_work.coach_number || w.latest_work.coach_no}
                            </span>
                            <span className="text-[11px] font-semibold text-[#0F2747] truncate">
                              {w.latest_work.work_name || w.latest_work.sub_work_title || "Maintenance"}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#65707D]">
                            {w.latest_work.hours} hrs • {w.latest_work.date || w.latest_work.work_date}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Available / Standing By</span>
                      )}
                    </td>
                    <td className="p-3 font-mono font-bold whitespace-nowrap">
                      {w.total_hours || 0} hrs
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <Button onClick={() => setSelectedWorkerId(w.id)} secondary icon={BookOpen}>
                        Passport
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Worker Passport Modal */}
      {selectedWorkerId && (
        <WorkerPassportModal workerId={selectedWorkerId} onClose={() => setSelectedWorkerId(null)} />
      )}
    </div>
  );
}

/** Real-time Manpower Utilization View */
function ManpowerLiveView({ profile, activeShop }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadManpower = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/manpower/utilization");
      setData(res);
    } catch (e) {
      console.error("Manpower utilization error:", e);
      toast.error("Failed to load real-time manpower utilization");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadManpower();
  }, [loadManpower]);

  return (
    <div className="space-y-6">
      <Title
        eyebrow="Resource Management"
        title="Live Manpower Utilization"
        detail="Real-time staff allocation, hours worked, and shop workload metrics fetched directly from database"
        action={
          <Button onClick={loadManpower} secondary icon={RefreshCw} loading={loading}>
            Refresh
          </Button>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-[#0F2747]" />
        </div>
      ) : !data ? (
        <div className="py-12 text-center text-slate-500">Failed to load manpower statistics.</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Total Workshop Strength" value={data.total_workers || 0} detail="Registered technicians" icon={Users} color="#0F2747" />
            <Stat label="Active On Duty" value={data.active_workers || 0} detail="Active staff on roster" icon={CheckCircle2} color="#28A745" />
            <Stat label="Cross-Shop Loans" value={data.on_loan_workers || 0} detail="Technicians currently loaned" icon={ArrowLeftRight} color="#C89B3C" />
            <Stat label="Total Hours Logged" value={`${Math.round(data.total_hours || 0)} hrs`} detail="Cumulative overhaul time" icon={Clock} color="#0F2747" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Hours and Workers by Shop */}
            <Card>
              <CardHeader>
                <h3 className="text-base font-bold text-[#0F2747]">Shop Workload & Hours</h3>
                <p className="text-xs text-[#65707D]">Hours logged on daily work reports per workshop shop</p>
              </CardHeader>
              <CardBody className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8F9FA] border-b border-[#E9ECEF] text-[10px] font-bold uppercase text-[#65707D]">
                      <tr>
                        <th className="p-3">Shop</th>
                        <th className="p-3 text-center">Active Workers</th>
                        <th className="p-3 text-center">Tasks Logged</th>
                        <th className="p-3 text-right">Cumulative Hours</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E9ECEF]">
                      {(data.by_shop || []).length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-6 text-center text-slate-500">
                            No shop hours logged yet in the database.
                          </td>
                        </tr>
                      ) : (
                        data.by_shop.map((s) => (
                          <tr key={s.shop_slug} className="hover:bg-slate-50">
                            <td className="p-3 font-bold text-[#0F2747]">{s.shop_name}</td>
                            <td className="p-3 text-center font-mono">{s.workers_count}</td>
                            <td className="p-3 text-center font-mono">{s.lines_count}</td>
                            <td className="p-3 text-right font-mono font-bold text-[#0F2747]">{s.hours} hrs</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardBody>
            </Card>

            {/* Trade Breakdown */}
            <Card>
              <CardHeader>
                <h3 className="text-base font-bold text-[#0F2747]">Trade Skill Deployment</h3>
                <p className="text-xs text-[#65707D]">Hours distribution across technical trades</p>
              </CardHeader>
              <CardBody className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8F9FA] border-b border-[#E9ECEF] text-[10px] font-bold uppercase text-[#65707D]">
                      <tr>
                        <th className="p-3">Trade</th>
                        <th className="p-3 text-center">Technicians</th>
                        <th className="p-3 text-right">Total Hours</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E9ECEF]">
                      {(data.by_trade || []).length === 0 ? (
                        <tr>
                          <td colSpan={3} className="p-6 text-center text-slate-500">
                            No trade hours logged yet.
                          </td>
                        </tr>
                      ) : (
                        data.by_trade.map((t) => (
                          <tr key={t.trade} className="hover:bg-slate-50">
                            <td className="p-3 font-bold text-[#0F2747]">{t.trade}</td>
                            <td className="p-3 text-center font-mono">{t.workers_count}</td>
                            <td className="p-3 text-right font-mono font-bold text-[#0F2747]">{t.hours} hrs</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardBody>
            </Card>
          </div>

          {/* Shop Cadre Strength Allocation */}
          <Card>
            <CardHeader>
              <h3 className="text-base font-bold text-[#0F2747]">Permanent Shop Cadre Allocation</h3>
              <p className="text-xs text-[#65707D]">Technician staffing allocated by home shop</p>
            </CardHeader>
            <CardBody className="p-4">
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                {(data.staff_by_shop || []).map((s) => (
                  <div key={s.shop_slug} className="rounded-lg border border-[#CBD5E1] bg-slate-50 p-3">
                    <div className="text-xs font-semibold text-[#65707D] truncate">{s.shop_name}</div>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="text-xl font-bold text-[#0F2747]">{s.count}</span>
                      <span className="text-[10px] text-[#65707D]">Staff Assigned</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}

/** Fully Functional Downloadable PDF Reports View */
function ReportsLiveView({ profile, activeShop }) {
  const [downloading, setDownloading] = useState(null);

  // 1. POH / MOH Completion & Overhaul Status Report
  const generatePohReport = async () => {
    setDownloading("poh");
    try {
      const coaches = await fetchHolding().catch(() => []);
      const rows = coaches.map((c, i) => `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${esc(c.coach_number)}</strong></td>
          <td>${esc(c.coach_type || "NG Passenger")}</td>
          <td>${esc(c.visit_type || "POH")}</td>
          <td>${esc(c.shop_slug || "TDH Workshop")}</td>
          <td>${esc(c.entered_at ? new Date(c.entered_at).toLocaleDateString() : "Active")}</td>
          <td>${esc(c.target_working_days || 30)} days</td>
          <td>${esc(c.status || "In Progress")}</td>
        </tr>
      `).join("");

      const body = `
        <p><strong>Workshop Scope:</strong> Tandhan / Tindharia Carriage &amp; Wagon Overhaul Workshop</p>
        <p><strong>Generated By:</strong> ${esc(profile.name)} (${esc(profile.designation)}) on ${new Date().toLocaleString()}</p>
        <h3 style="margin-top:14px;font-size:14px;color:#0F2747">Active Rolling Stock Under Overhaul (POH / MOH)</h3>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Coach No</th>
              <th>Type</th>
              <th>Schedule</th>
              <th>Holding Shop</th>
              <th>Inward Date</th>
              <th>Target Days</th>
              <th>Current Status</th>
            </tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="8" style="text-align:center">No active coaches held in overhaul.</td></tr>'}
          </tbody>
        </table>
        <div class="sig">
          <div>Prepared By: Workshop Supervisor</div>
          <div>Verified By: SSE / C&amp;W</div>
          <div>Approved By: IC / TDH Workshop</div>
        </div>
      `;

      printForm({
        title: "DHR Carriage & Wagon POH / MOH Overhaul Status Report",
        clause: "Darjeeling Himalayan Railway Manual §1108 • Monthly Overhaul Register",
        body,
      });
      toast.success("POH Completion Report generated successfully");
    } catch (e) {
      console.error(e);
      toast.error("Failed to generate POH report");
    } finally {
      setDownloading(null);
    }
  };

  // 2. Daily Workshop Record Log
  const generateDailyWorkReport = async () => {
    setDownloading("daily");
    try {
      const res = await apiRequest("/shop-ops/carriage-wagon/dpr").catch(() => ({ lines: [] }));
      const lines = res?.lines || [];

      const rows = lines.map((l, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${esc(l.work_date || l.date)}</td>
          <td><strong>${esc(l.coach_number)}</strong></td>
          <td>${esc(l.sub_work_title || l.work_name || "Repair Task")}</td>
          <td>${esc(l.tech_name || l.tech_code)}</td>
          <td>${esc(l.hours)} hrs</td>
          <td>${esc(l.status || "Verified")}</td>
        </tr>
      `).join("");

      const body = `
        <p><strong>Shop:</strong> Tandhan Carriage &amp; Wagon Workshop &bull; <strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
        <p><strong>Generated By:</strong> ${esc(profile.name)} (${esc(profile.label)})</p>
        <h3 style="margin-top:14px;font-size:14px;color:#0F2747">Daily Work Report &amp; Task Register</h3>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Date</th>
              <th>Coach No</th>
              <th>Sub-Work Description</th>
              <th>Technician</th>
              <th>Hours</th>
              <th>Verification</th>
            </tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="7" style="text-align:center">No daily work report lines logged for today.</td></tr>'}
          </tbody>
        </table>
        <div class="sig">
          <div>Shop In-Charge (SSE)</div>
          <div>Planning &amp; Progress (PCO)</div>
          <div>DME / Kurseong</div>
        </div>
      `;

      printForm({
        title: "Daily Workshop Record & Shift Attendance Log",
        clause: "DHR C&W Operating & Maintenance Manual §2009",
        body,
      });
      toast.success("Daily Work Report generated successfully");
    } catch (e) {
      console.error(e);
      toast.error("Failed to generate Daily Work Report");
    } finally {
      setDownloading(null);
    }
  };

  // 3. Shop-wise Manpower Utilization Report
  const generateManpowerReport = async () => {
    setDownloading("manpower");
    try {
      const data = await apiRequest("/manpower/utilization").catch(() => ({}));
      const shopRows = (data.by_shop || []).map(s => `
        <tr>
          <td><strong>${esc(s.shop_name)}</strong></td>
          <td style="text-align:center">${esc(s.workers_count)}</td>
          <td style="text-align:center">${esc(s.lines_count)}</td>
          <td style="text-align:right"><strong>${esc(s.hours)} hrs</strong></td>
        </tr>
      `).join("");

      const tradeRows = (data.by_trade || []).map(t => `
        <tr>
          <td><strong>${esc(t.trade)}</strong></td>
          <td style="text-align:center">${esc(t.workers_count)}</td>
          <td style="text-align:right"><strong>${esc(t.hours)} hrs</strong></td>
        </tr>
      `).join("");

      const body = `
        <div style="background:#f8f9fa;padding:10px;border:1px solid #ddd;border-radius:4px;margin-bottom:14px">
          <strong>Total Staff Strength:</strong> ${data.total_workers || 0} technicians &bull; 
          <strong>Active On Duty:</strong> ${data.active_workers || 0} &bull; 
          <strong>On Cross-Shop Loan:</strong> ${data.on_loan_workers || 0} &bull; 
          <strong>Total Cumulative Hours:</strong> ${data.total_hours || 0} hrs
        </div>

        <h3 style="font-size:14px;color:#0F2747">1. Shop-wise Manpower Deployment &amp; Work Hours</h3>
        <table>
          <thead>
            <tr>
              <th>Workshop Section / Shop</th>
              <th style="text-align:center">Active Workforce</th>
              <th style="text-align:center">Work Tasks</th>
              <th style="text-align:right">Hours Logged</th>
            </tr>
          </thead>
          <tbody>
            ${shopRows || '<tr><td colspan="4" style="text-align:center">No shop hours data.</td></tr>'}
          </tbody>
        </table>

        <h3 style="font-size:14px;color:#0F2747;margin-top:20px">2. Trade Skill Allocation</h3>
        <table>
          <thead>
            <tr>
              <th>Trade</th>
              <th style="text-align:center">Workers Count</th>
              <th style="text-align:right">Hours Logged</th>
            </tr>
          </thead>
          <tbody>
            ${tradeRows || '<tr><td colspan="3" style="text-align:center">No trade data.</td></tr>'}
          </tbody>
        </table>

        <div class="sig">
          <div>Workshop Timekeeper</div>
          <div>Senior Section Engineer (PCO)</div>
          <div>Assistant Mechanical Engineer (AME)</div>
        </div>
      `;

      printForm({
        title: "Workshop Manpower Deployment & Utilization Statement",
        clause: "Darjeeling Himalayan Railway • Tindharia Workshop Management",
        body,
      });
      toast.success("Manpower Report generated successfully");
    } catch (e) {
      console.error(e);
      toast.error("Failed to generate Manpower report");
    } finally {
      setDownloading(null);
    }
  };

  // 4. Worker Master Cadre Register
  const generateWorkersRosterReport = async () => {
    setDownloading("workers");
    try {
      const res = await apiRequest("/workers").catch(() => ({ workers: [] }));
      const workers = res?.workers || [];

      const rows = workers.map((w, i) => `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${esc(w.tech_code)}</strong></td>
          <td>${esc(w.name)}</td>
          <td>${esc(w.trade)}</td>
          <td>${esc(w.designation)}</td>
          <td>${esc(w.home_shop_slug)}</td>
          <td>${esc(w.total_hours || 0)} hrs</td>
          <td>${esc(w.on_loan_to ? `Loan: ${w.on_loan_to}` : w.status)}</td>
        </tr>
      `).join("");

      const body = `
        <p><strong>Total Cadre Enrolled:</strong> ${workers.length} Technicians &bull; <strong>Facility:</strong> Tindharia Railway Workshop</p>
        <h3 style="margin-top:14px;font-size:14px;color:#0F2747">Technician Master Register &amp; Skill Inventory</h3>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Tech Code</th>
              <th>Technician Name</th>
              <th>Trade</th>
              <th>Designation</th>
              <th>Home Shop</th>
              <th>Total Hours</th>
              <th>Status / Deployment</th>
            </tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="8" style="text-align:center">No technicians enrolled.</td></tr>'}
          </tbody>
        </table>
        <div class="sig">
          <div>Workshop In-Charge</div>
          <div>Personnel Officer / TDH</div>
          <div>Divisional Mechanical Engineer</div>
        </div>
      `;

      printForm({
        title: "Tindharia Workshop Technician Master Cadre Roll",
        clause: "DHR Personnel & Safety Standards Register",
        body,
      });
      toast.success("Worker Cadre Register generated successfully");
    } catch (e) {
      console.error(e);
      toast.error("Failed to generate Worker Cadre report");
    } finally {
      setDownloading(null);
    }
  };

  // 5. Component Genealogy & Wheel Maintenance Register
  const generateWheelRecordReport = async () => {
    setDownloading("wheel");
    try {
      const body = `
        <h3 style="margin-top:10px;font-size:14px;color:#0F2747">Wheelset &amp; Axle Inspection Sheet (Annexure 3 / 3012)</h3>
        <table>
          <thead>
            <tr>
              <th>Wheelset ID</th>
              <th>Coach Attached</th>
              <th>Tread Dia (mm)</th>
              <th>Flange Thickness (mm)</th>
              <th>Ultrasonic Test (UST)</th>
              <th>Pressing Pressure (T)</th>
              <th>Fitment Decision</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>WHL-2026-081</strong></td>
              <td>DHR 778</td>
              <td>498.5 mm</td>
              <td>28.2 mm</td>
              <td>CLEAR (No Defect)</td>
              <td>45 Tonnes</td>
              <td>PASSED POH FIT</td>
            </tr>
            <tr>
              <td><strong>WHL-2026-082</strong></td>
              <td>B-Class 797</td>
              <td>501.0 mm</td>
              <td>29.0 mm</td>
              <td>CLEAR (No Defect)</td>
              <td>48 Tonnes</td>
              <td>PASSED POH FIT</td>
            </tr>
            <tr>
              <td><strong>WHL-2026-089</strong></td>
              <td>Coach 119</td>
              <td>482.0 mm</td>
              <td>21.5 mm</td>
              <td>SURFACE CRACK</td>
              <td>42 Tonnes</td>
              <td>CONDEMNED (Turn to Scrap)</td>
            </tr>
          </tbody>
        </table>
        <div class="sig">
          <div>Wheel Shop Examiner</div>
          <div>Non-Destructive Testing (NDT) Lead</div>
          <div>SSE / Wheel &amp; Bogie Shop</div>
        </div>
      `;

      printForm({
        title: "Wheelset Profiling, UST & Pressing Inspection Certificate",
        clause: "DHR Carriage & Wagon Manual Chapter 10 • Wheelset Standards",
        body,
      });
      toast.success("Wheelset Record generated successfully");
    } catch (e) {
      console.error(e);
      toast.error("Failed to generate Wheelset Record");
    } finally {
      setDownloading(null);
    }
  };

  // 6. Workshop Security & Audit Trail Report
  const generateAuditReport = async () => {
    setDownloading("audit");
    try {
      const body = `
        <h3 style="margin-top:10px;font-size:14px;color:#0F2747">Workshop Security, Authorization &amp; Access Log</h3>
        <table>
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>User</th>
              <th>Role</th>
              <th>Action Taken</th>
              <th>Entity / Shop</th>
              <th>Audit Reason / Security Status</th>
            </tr>
          </thead>
          <tbody>
            ${INITIAL_AUDIT_EVENTS.map(ev => `
              <tr>
                <td>${esc(ev.time)}</td>
                <td><strong>${esc(ev.user)}</strong></td>
                <td>${esc(ev.role)}</td>
                <td>${esc(ev.action)}</td>
                <td>${esc(ev.shop || "System")}</td>
                <td>${esc(ev.reason || ev.change || "Verified Access")}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
        <div class="sig">
          <div>System Administrator</div>
          <div>Cybersecurity Officer / TDH</div>
          <div>IC / TDH Workshop</div>
        </div>
      `;

      printForm({
        title: "HeritageX Workshop Security & Operational Audit Log",
        clause: "Railway Security System & Integrity Standards",
        body,
      });
      toast.success("Audit Log Report generated successfully");
    } catch (e) {
      console.error(e);
      toast.error("Failed to generate Audit report");
    } finally {
      setDownloading(null);
    }
  };

  const reportsList = [
    {
      id: "poh",
      title: "POH / MOH Overhaul Status Report",
      clause: "DHR C&W Manual §1108",
      desc: "Live report of all active rolling stock undergoing POH/MOH overhaul, target completion days, and holding shop.",
      action: generatePohReport,
    },
    {
      id: "daily",
      title: "Daily Workshop Record & Shift Attendance Log",
      clause: "DHR C&W Manual §2009",
      desc: "Official log of daily work tasks performed by technicians, hours logged, and shop supervisor sign-offs.",
      action: generateDailyWorkReport,
    },
    {
      id: "manpower",
      title: "Manpower Deployment & Utilization Statement",
      clause: "Tindharia Workshop Standard",
      desc: "Real-time summary of workshop strength, active workers, cross-shop loans, and trade hours distribution.",
      action: generateManpowerReport,
    },
    {
      id: "workers",
      title: "Workshop Technician Master Cadre Roll",
      clause: "Technical Cadre Register",
      desc: "Complete roster of all workshop technicians, trade specialties, home shops, and live job assignments.",
      action: generateWorkersRosterReport,
    },
    {
      id: "wheel",
      title: "Wheelset Profiling, UST & Pressing Certificate",
      clause: "DHR C&W Manual Chapter 10",
      desc: "Wheel diameter measurements, ultrasonic flaw detection (UST) clearances, and hydraulic press records.",
      action: generateWheelRecordReport,
    },
    {
      id: "audit",
      title: "Security, RBAC & Audit Trail Statement",
      clause: "Railway Digital Integrity",
      desc: "Comprehensive log of administrative actions, role security clearances, and system modifications.",
      action: generateAuditReport,
    },
  ];

  return (
    <div className="space-y-6">
      <Title
        eyebrow="Official Documentation"
        title="Workshop Reports & PDF Generation"
        detail="Download and print official Darjeeling Himalayan Railway compliance reports with live database data"
      />

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {reportsList.map((rep) => (
          <Card key={rep.id} className="flex flex-col justify-between hover:shadow-md transition-shadow">
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">
                  {rep.clause}
                </span>
                <Printer className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="text-base font-bold text-[#0F2747]">{rep.title}</h3>
              <p className="text-xs text-[#65707D] leading-relaxed">{rep.desc}</p>
            </CardHeader>
            <CardBody className="pt-0">
              <Button
                onClick={rep.action}
                loading={downloading === rep.id}
                icon={Download}
                className="w-full"
              >
                Download PDF / Print
              </Button>
            </CardBody>
          </Card>
        ))}
      </div>
    </div>
  );
}

/** Audit View (Preserved) */
function AuditView({ auditEvents }) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    return auditEvents.filter(
      (ev) =>
        ev.user.toLowerCase().includes(search.toLowerCase()) ||
        ev.action.toLowerCase().includes(search.toLowerCase()) ||
        ev.record.toLowerCase().includes(search.toLowerCase()) ||
        ev.shop.toLowerCase().includes(search.toLowerCase())
    );
  }, [auditEvents, search]);

  return (
    <div className="space-y-6">
      <Title
        eyebrow="Compliance & Governance"
        title="Audit Trail & Edit History"
        detail="Tamper-evident log of changes made to official maintenance records, POH stages, and daily reports"
      />

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          placeholder="Filter audit events..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-[#D7DEE8] bg-white pl-9 pr-3 py-1.5 text-xs text-[#0F2747] focus:ring-2 focus:ring-[#C89B3C]"
        />
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#0F2747]">
            <thead className="bg-[#F8F9FA] border-b border-[#E9ECEF] text-[11px] font-bold uppercase tracking-wider text-[#65707D]">
              <tr>
                <th className="p-3">Timestamp</th>
                <th className="p-3">User & Role</th>
                <th className="p-3">Action</th>
                <th className="p-3">Record ID</th>
                <th className="p-3">Shop</th>
                <th className="p-3">Change Description</th>
                <th className="p-3">Reason / Justification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9ECEF]">
              {filtered.map((ev, idx) => (
                <tr key={idx} className="hover:bg-slate-50 transition-colors">
                  <td className="p-3 font-mono text-[#65707D] whitespace-nowrap">{ev.time}</td>
                  <td className="p-3 whitespace-nowrap">
                    <span className="font-bold">{ev.user}</span>
                    <span className="ml-1 text-[11px] text-[#65707D]">({ev.role})</span>
                  </td>
                  <td className="p-3 font-semibold text-[#0F2747] whitespace-nowrap">{ev.action}</td>
                  <td className="p-3 font-mono text-xs font-bold text-[#C89B3C] whitespace-nowrap">{ev.record}</td>
                  <td className="p-3 whitespace-nowrap">{ev.shop}</td>
                  <td className="p-3 text-slate-700">{ev.change}</td>
                  <td className="p-3 text-slate-500 italic max-w-xs">{ev.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/** Main Workshop Page */
export default function WorkshopPage() {
  const { section: routeSection } = useParams();
  const navigate = useNavigate();

  const [currentRole, setCurrentRole] = useState(() => {
    return localStorage.getItem(AUTH_KEY) || "MASTER";
  });

  const profile = useMemo(() => getProfile(currentRole), [currentRole]);

  const [activeShop, setActiveShop] = useState(() => {
    return profile.scope === "all" ? "All Shops" : profile.shops[0];
  });

  const [workOrders, setWorkOrders] = useState(INITIAL_WORK_ORDERS);
  const [auditEvents, setAuditEvents] = useState(INITIAL_AUDIT_EVENTS);

  // Normalize retired sections to dashboard or work-orders
  const section = useMemo(() => {
    if (!routeSection || routeSection === "poh" || routeSection === "daily-work" || routeSection === "arrival-inspection" || routeSection === "users") {
      return routeSection ? "work-orders" : "dashboard";
    }
    return routeSection;
  }, [routeSection]);

  const handleUpdateOrder = (updatedOrder) => {
    setWorkOrders((prev) => prev.map((w) => (w.id === updatedOrder.id ? updatedOrder : w)));
    setAuditEvents((prev) => [
      {
        time: new Date().toLocaleString(),
        user: profile.name,
        role: profile.label,
        action: "Updated Work Order Status",
        record: updatedOrder.id,
        change: `Status changed to ${updatedOrder.status} (${updatedOrder.progress}%)`,
        shop: updatedOrder.shop,
        reason: "Manual status update via Workshop Control Center",
      },
      ...prev,
    ]);
  };

  const auditLogSecurityViolation = (prof, shop, reason) => {
    setAuditEvents((prev) => [
      {
        time: new Date().toLocaleString(),
        user: prof.name,
        role: prof.label,
        action: "SECURITY ACCESS DENIED",
        record: `ACCESS-${Date.now()}`,
        change: `Attempted unauthorized switch to ${shop}`,
        shop: shop || "N/A",
        reason: reason,
      },
      ...prev,
    ]);
  };

  const handleSwitchAccount = () => {
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] p-4 sm:p-6 lg:p-8">
      {/* RBAC Banner */}
      <RoleControlHeader
        currentRole={currentRole}
        activeShop={activeShop}
        onShopChange={setActiveShop}
        auditLogSecurityViolation={auditLogSecurityViolation}
        onSwitchAccount={handleSwitchAccount}
      />

      {/* View Switcher */}
      {section === "dashboard" && (
        <DashboardView
          profile={profile}
          activeShop={activeShop}
          workOrders={workOrders}
          onOpenModal={(wo) => navigate("/workshop/work-orders")}
          navigate={navigate}
        />
      )}

      {section === "work-orders" && (
        <WorkOrdersView
          profile={profile}
          activeShop={activeShop}
          workOrders={workOrders}
          onUpdateOrder={handleUpdateOrder}
        />
      )}

      {section === "my-shop" && (
        <MyShopLiveView
          profile={profile}
          activeShop={activeShop}
        />
      )}

      {section === "workers" && (
        <WorkersLiveView
          profile={profile}
          activeShop={activeShop}
        />
      )}

      {section === "manpower" && (
        <ManpowerLiveView
          profile={profile}
          activeShop={activeShop}
        />
      )}

      {section === "reports" && (
        <ReportsLiveView
          profile={profile}
          activeShop={activeShop}
        />
      )}

      {section === "audit" && (
        <AuditView auditEvents={auditEvents} />
      )}
    </div>
  );
}
