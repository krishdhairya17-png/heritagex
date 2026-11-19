import { Building2, BusFront, Package, ClipboardCheck, MessagesSquare, FileText, CalendarDays, ClipboardList, FileSpreadsheet } from "lucide-react";

/** Sidebar sections available inside every shop workspace. */
export const SHOP_MODULES = [
  { id: "", label: "Shop overview", icon: Building2 },
  { id: "coaches", label: "Coaches", icon: BusFront },
  { id: "materials", label: "Materials", icon: Package },
  { id: "inspection", label: "Inspection Checklist", icon: ClipboardCheck },
  { id: "coordination", label: "Coordination", icon: MessagesSquare },
  { id: "memos", label: "Memos", icon: FileText },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "forms", label: "Annexure 3 forms", icon: FileSpreadsheet },
  { id: "dwr", label: "Daily Work Report", icon: ClipboardList },
  { id: "dpr", label: "Daily Progress", icon: ClipboardList },
];
