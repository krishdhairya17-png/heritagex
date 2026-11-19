/**
 * MessageComposer — textarea with @mention (+ @all) and file attachments (PDF, photos, documents).
 */
import { useState, useRef, useCallback } from "react";
import { Send, Loader2, Paperclip, X, FileText } from "lucide-react";
import { MentionDropdown } from "./MentionDropdown";
import { uploadAttachment, ACCEPTED_FILES } from "@/services/messageService";
import { prettySize } from "./AttachmentView";

export default function MessageComposer({ onSend, sending, shops = [], placeholder = "Type a message… use @ to mention a shop, or @all" }) {
  const [content, setContent] = useState("");
  const [mentionQuery, setMentionQuery] = useState(null);
  const [mentions, setMentions] = useState([]);
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const textareaRef = useRef(null);
  const fileRef = useRef(null);

  const handleChange = useCallback((e) => {
    const val = e.target.value;
    setContent(val);
    const match = val.slice(0, e.target.selectionStart).match(/@([\w-]*)$/);
    setMentionQuery(match ? match[1] : null);
  }, []);

  const selectMention = useCallback((shop) => {
    const cursor = textareaRef.current?.selectionStart ?? content.length;
    const before = content.slice(0, cursor).replace(/@[\w-]*$/, "");
    setContent(`${before}@${shop.slug} ${content.slice(cursor)}`);
    setMentionQuery(null);
    setMentions((prev) => (prev.some((m) => m.slug === shop.slug) ? prev : [...prev, shop]));
    textareaRef.current?.focus();
  }, [content]);

  async function pickFiles(event) {
    const picked = Array.from(event.target.files || []);
    event.target.value = "";
    if (!picked.length) return;
    setError(""); setUploading(true);
    try { const saved = await Promise.all(picked.map((f) => uploadAttachment(f))); setFiles((prev) => [...prev, ...saved]); }
    catch (err) { setError(err.message || "Could not attach the file."); }
    finally { setUploading(false); }
  }

  const handleSubmit = useCallback(async (e) => {
    e?.preventDefault();
    const trimmed = content.trim();
    if ((!trimmed && !files.length) || sending || uploading) return;
    // Typing "@all" by hand also counts as a mention of everyone.
    const all = /(^|\s)@all\b/i.test(trimmed) ? ["__all__"] : [];
    const ids = Array.from(new Set([...mentions.map((m) => m.id), ...all].filter(Boolean)));
    await onSend(trimmed, ids, files);
    setContent(""); setMentions([]); setFiles([]); setMentionQuery(null); setError("");
  }, [content, mentions, files, sending, uploading, onSend]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSubmit(e); }
    if (e.key === "Escape") setMentionQuery(null);
  };

  return (
    <form onSubmit={handleSubmit} className="relative border-t border-[#E9ECEF] bg-white">
      {(mentions.length > 0 || files.length > 0 || error) && (
        <div className="flex flex-wrap gap-1.5 border-b border-[#F1F3F5] px-3 py-2">
          {mentions.map((m) => (
            <span key={m.slug} className="inline-flex items-center gap-1 rounded-full bg-[#E8F0FE] px-2 py-0.5 text-[11px] font-semibold text-[#0F2747]">
              {m.logo_emoji} @{m.slug}
              <button type="button" onClick={() => setMentions((p) => p.filter((x) => x.slug !== m.slug))} className="leading-none hover:text-[#DC3545]" aria-label={`Remove mention ${m.name}`}>×</button>
            </span>
          ))}
          {files.map((f) => (
            <span key={f.id} className="inline-flex items-center gap-1.5 rounded-full border border-[#E9ECEF] bg-[#F8F9FA] px-2 py-0.5 text-[11px] font-semibold text-[#0F2747]">
              <FileText className="h-3 w-3" /> {f.name} <span className="font-normal text-[#6C757D]">{prettySize(f.size)}</span>
              <button type="button" onClick={() => setFiles((p) => p.filter((x) => x.id !== f.id))} aria-label={`Remove ${f.name}`}><X className="h-3 w-3" /></button>
            </span>
          ))}
          {error && <span className="text-[11px] text-[#DC3545]">{error}</span>}
        </div>
      )}
      <div className="relative flex items-end gap-2 p-3">
        {mentionQuery !== null && <MentionDropdown shops={shops} query={mentionQuery} onSelect={selectMention} />}
        <input ref={fileRef} type="file" multiple accept={ACCEPTED_FILES} onChange={pickFiles} className="hidden" aria-label="Attach files" />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E9ECEF] text-[#495057] hover:bg-[#F8F9FA] disabled:opacity-40" aria-label="Attach PDF or photo" title="Attach PDF, photo or document">
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
        </button>
        <textarea ref={textareaRef} id="message-composer-input" value={content} onChange={handleChange} onKeyDown={handleKeyDown} placeholder={placeholder} rows={2} disabled={sending}
          className="flex-1 resize-none rounded-xl border border-[#E9ECEF] bg-[#F8F9FA] px-3 py-2.5 text-sm text-[#0F2747] placeholder-[#ADB5BD] outline-none transition-colors focus:border-[#0F2747] disabled:opacity-50" aria-label="Message input" />
        <button type="submit" disabled={(!content.trim() && !files.length) || sending || uploading} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2747] text-white transition-colors hover:bg-[#1a3a6c] disabled:opacity-40" aria-label="Send message">
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </div>
      <p className="px-3 pb-2 text-[10px] text-[#ADB5BD]">Enter to send · Shift+Enter for new line · @ to mention a shop · @all to notify everyone · 📎 to attach PDF / photos</p>
    </form>
  );
}
