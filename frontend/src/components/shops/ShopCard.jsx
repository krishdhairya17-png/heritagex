import { ArrowRight, MessageSquare, Wrench } from "lucide-react";
import { Link } from "react-router-dom";

export default function ShopCard({ shop, interactive = false }) {
  return (
    <article className="flex flex-col rounded-xl border border-[#E9ECEF] bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F8F9FA] text-2xl">{shop.logo_emoji || "🔧"}</div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-[#0F2747]">{shop.name}</h2>
          <p className="mt-1 text-xs leading-relaxed text-[#6C757D]">{shop.description}</p>
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#F1F3F5] pt-4">
        {interactive ? (
          <Link to={`/workshop/shops/${shop.slug}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F2747] hover:underline">
            <Wrench className="h-3.5 w-3.5" /> Open workspace <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <span className="text-[11px] font-semibold text-[#6C757D]">Directory listing</span>
        )}
        <Link to={`/workshop/messages?shop=${shop.slug}`} className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9ECEF] px-2.5 py-1.5 text-[11px] font-bold text-[#0F2747] hover:bg-[#F8F9FA]">
          <MessageSquare className="h-3.5 w-3.5" /> Message
        </Link>
      </div>
    </article>
  );
}
