/**
 * HeritageX — Shop Service
 * Handles shop listing, searching, and detail retrieval.
 * Falls back to local data when Supabase is not configured.
 */
import { supabase, isSupabaseConfigured } from "./supabaseClient";

/** Local shop data from the RBAC system + HTML shop pages */
export const LOCAL_SHOPS = [
  { id: "machine-shop", slug: "machine-shop", name: "Machine Shop", description: "Lathe work, boring, machining components", logo_emoji: "⚙", contact_email: "" },
  { id: "carriage-wagon", slug: "carriage-wagon", name: "Carriage & Wagon Shop / TDH", description: "MOH and POH overhauls only", logo_emoji: "🚃", contact_email: "" },
  { id: "electrical", slug: "electrical", name: "Electrical / Electronics & Communications", description: "Wiring, lighting, communication systems", logo_emoji: "⚡", contact_email: "" },
  { id: "wheel-shop", slug: "wheel-shop", name: "Wheel Shop", description: "Wheel and axle profiling, bearing overhaul", logo_emoji: "☸", contact_email: "" },
  { id: "boiler-welding", slug: "boiler-welding", name: "Boiler & Welding", description: "Boiler repairs, welding, plate work", logo_emoji: "🔥", contact_email: "" },
  { id: "blacksmith", slug: "blacksmith", name: "Blacksmith Shop", description: "Forging, heat treatment", logo_emoji: "🔨", contact_email: "" },
  { id: "tin-copper", slug: "tin-copper", name: "Tin & Copper Shop", description: "Plumbing, tinsmithing, copper work", logo_emoji: "🪣", contact_email: "" },
  { id: "erecting", slug: "erecting", name: "Erecting", description: "Locomotive assembly and dismantling", logo_emoji: "🏗", contact_email: "" },
  { id: "admin-stores", slug: "admin-stores", name: "General Administration & Stores", description: "Stores, procurement, administration", logo_emoji: "📦", contact_email: "" },
  { id: "carpenter", slug: "carpenter", name: "Carpenter Shop", description: "Woodwork, coach body, seats, flooring", logo_emoji: "🪚", contact_email: "" },
  { id: "welding", slug: "welding", name: "Welding Shop", description: "Arc welding, gas cutting, structural repairs", logo_emoji: "⚡", contact_email: "" },
  { id: "cw-tdh-shed", slug: "cw-tdh-shed", name: "C&W / TDH (Running Shed)", description: "Daily examination and Schedules A, B, C", logo_emoji: "🚉", contact_email: "" },
  { id: "paint-shop", slug: "paint-shop", name: "Paint Shop", description: "Coach painting, finishing, and lettering (Ch. 11)", logo_emoji: "🎨", contact_email: "" },
  { id: "painting", slug: "painting", name: "Painting Shop", description: "Coach painting and finishing", logo_emoji: "🎨", contact_email: "" },
  { id: "trimming", slug: "trimming", name: "Trimming & Upholstering", description: "Seats, curtains, upholstery", logo_emoji: "🛋", contact_email: "" },
  { id: "motor", slug: "motor", name: "Motor Shop", description: "Motors and rotating electrical machines", logo_emoji: "🔌", contact_email: "" },
  { id: "pco", slug: "pco", name: "PCO (Planning & Control Office)", description: "Incoming / outgoing register", logo_emoji: "🗂", contact_email: "" },
  { id: "rpf", slug: "rpf", name: "RPF (Gate)", description: "Gate-in / gate-out", logo_emoji: "🛡", contact_email: "" },
  { id: "administration", slug: "administration", name: "Workshop Administration", description: "DME / AME / Master office — memos, calendar and approvals", logo_emoji: "🏛", contact_email: "" },
];

/** Which shops have full interactive pages */
export const INTERACTIVE_SHOPS = ["machine-shop", "carriage-wagon", "carpenter", "welding", "paint-shop", "painting"];

/** Pseudo-recipient used for @all mentions and shop-wide memos. */
export const ALL_SHOPS_MENTION = { id: "__all__", slug: "all", name: "Everyone (@all)", description: "Notify every shop", logo_emoji: "📢" };

export async function fetchShops() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.from("shops").select("*").order("name");
    if (!error && data?.length) return data;
  }
  return LOCAL_SHOPS;
}

export async function fetchShopBySlug(slug) {
  if (isSupabaseConfigured) {
    const { data } = await supabase.from("shops").select("*").eq("slug", slug).single();
    if (data) return data;
  }
  return LOCAL_SHOPS.find((s) => s.slug === slug) || null;
}

export function searchShops(shops, query) {
  if (!query?.trim()) return shops;
  const q = query.toLowerCase().trim();
  return shops.filter(
    (s) =>
      s.name.toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q) ||
      (s.description || "").toLowerCase().includes(q)
  );
}
