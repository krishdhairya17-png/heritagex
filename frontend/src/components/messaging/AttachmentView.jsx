import { useEffect, useState } from "react";
import { FileText, FileImage, File as FileIcon, Download, ExternalLink, X } from "lucide-react";
import { getAttachmentUrl } from "@/services/messageService";

export const prettySize = (bytes = 0) => (bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
export const isImage = (att) => (att.type || "").startsWith("image/");
export const isPdf = (att) => att.type === "application/pdf" || /\.pdf$/i.test(att.name || "");

export function useAttachmentUrl(att) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let active = true; let created = null;
    getAttachmentUrl(att).then((u) => { if (active) { setUrl(u); created = u; } }).catch(() => {});
    return () => { active = false; if (created?.startsWith("blob:")) URL.revokeObjectURL(created); };
  }, [att.id, att.path]); // eslint-disable-line react-hooks/exhaustive-deps
  return url;
}

export default function AttachmentView({ att, onDark = false }) {
  const url = useAttachmentUrl(att);
  const [zoom, setZoom] = useState(false);
  if (isImage(att)) {
    return (
      <>
        <button type="button" onClick={() => url && setZoom(true)} className="block overflow-hidden rounded-lg border border-black/10 bg-black/5" aria-label={`Open photo ${att.name}`}>
          {url ? <img src={url} alt={att.name} className="max-h-56 max-w-full object-cover" /> : <div className="flex h-24 w-40 items-center justify-center text-xs opacity-60">Loading photo…</div>}
        </button>
        {zoom && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-6" onClick={() => setZoom(false)}>
            <button className="absolute right-5 top-5 rounded-full bg-white/10 p-2 text-white" aria-label="Close"><X className="h-5 w-5" /></button>
            <img src={url} alt={att.name} className="max-h-full max-w-full rounded-lg" />
          </div>
        )}
      </>
    );
  }
  const Icon = isPdf(att) ? FileText : FileIcon;
  return (
    <div className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${onDark ? "border-white/25 bg-white/10" : "border-[#E9ECEF] bg-[#F8F9FA]"}`}>
      <Icon className={`h-8 w-8 shrink-0 ${isPdf(att) ? "text-red-500" : "text-[#6C757D]"}`} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-semibold">{att.name}</p>
        <p className="text-[10px] opacity-70">{isPdf(att) ? "PDF" : "File"} · {prettySize(att.size)}</p>
      </div>
      {url && <>
        <a href={url} target="_blank" rel="noreferrer" className="rounded p-1.5 hover:bg-black/10" aria-label="Open"><ExternalLink className="h-4 w-4" /></a>
        <a href={url} download={att.name} className="rounded p-1.5 hover:bg-black/10" aria-label="Download"><Download className="h-4 w-4" /></a>
      </>}
    </div>
  );
}
export { FileImage };
