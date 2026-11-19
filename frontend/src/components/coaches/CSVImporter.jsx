import { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, FileUp, Loader2 } from "lucide-react";
import { importCoachesFromParsed, parseCSV, validateRow } from "@/services/coachService";

export default function CSVImporter({ onImported }) {
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState("");
  const [parseError, setParseError] = useState("");
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState(null);
  const validation = useMemo(() => rows.map((row, index) => ({ row, index, errors: validateRow(row, index) })), [rows]);
  const invalidCount = validation.filter((item) => item.errors.length).length;

  async function chooseFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setParseError(""); setSummary(null); setRows([]); setFileName(file.name);
    if (!file.name.toLowerCase().endsWith(".csv")) { setParseError("Choose a CSV file."); return; }
    try {
      const result = await parseCSV(file);
      if (result.errors?.length) setParseError(result.errors[0].message || "The CSV could not be read.");
      setRows(result.data || []);
    } catch { setParseError("The CSV could not be read."); }
  }

  async function importRows() {
    setImporting(true); setParseError("");
    try { const result = await importCoachesFromParsed(rows); setSummary(result); onImported?.(); }
    catch (error) { setParseError(error.message || "Import failed."); }
    finally { setImporting(false); }
  }

  return <section className="space-y-5" data-testid="csv-importer">
    <div className="rounded-xl border border-dashed border-[#C8D0D8] bg-white p-6">
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 text-center">
        <FileUp className="h-8 w-8 text-[#0F2747]" /><span className="text-sm font-bold text-[#0F2747]">Select coach holding CSV</span><span className="text-xs text-[#6C757D]">Expected columns: coach_no, type, built_year, built_at, brake_type, bearing_type, seating_capacity, is_heritage, status, notes.</span>
        <input className="sr-only" type="file" accept=".csv,text/csv" onChange={chooseFile} />
        <span className="mt-1 rounded-lg bg-[#0F2747] px-3 py-2 text-xs font-bold text-white">Choose CSV</span>
      </label>
      {fileName && <p className="mt-4 text-center text-xs text-[#495057]">Selected: <strong>{fileName}</strong></p>}
    </div>
    {parseError && <div className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><AlertCircle className="h-4 w-4 shrink-0" />{parseError}</div>}
    {rows.length > 0 && <div className="rounded-xl border border-[#E9ECEF] bg-white p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-bold text-[#0F2747]">Import preview</h3><p className="mt-1 text-xs text-[#6C757D]">{rows.length} rows detected · {invalidCount} row{invalidCount === 1 ? "" : "s"} need attention and will be skipped.</p></div><button disabled={importing || !rows.length} onClick={importRows} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F2747] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{importing && <Loader2 className="h-4 w-4 animate-spin" />}{importing ? "Importing…" : "Import valid rows"}</button></div>
      <div className="mt-4 max-h-72 overflow-auto rounded-lg border border-[#E9ECEF]"><table className="w-full min-w-[650px] text-xs"><thead className="sticky top-0 bg-[#F8F9FA] text-left text-[#6C757D]"><tr><th className="p-3">Row</th><th className="p-3">Coach</th><th className="p-3">Type</th><th className="p-3">Year</th><th className="p-3">Validation</th></tr></thead><tbody>{validation.slice(0, 100).map(({ row, index, errors }) => <tr key={index} className="border-t border-[#F1F3F5]"><td className="p-3">{index + 2}</td><td className="p-3 font-semibold">{row.coach_no || "—"}</td><td className="p-3">{row.type || "—"}</td><td className="p-3">{row.built_year || "—"}</td><td className="p-3">{errors.length ? <span className="text-red-700">{errors.join(", ")}</span> : <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Valid</span>}</td></tr>)}</tbody></table></div>
    </div>}
    {summary && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><strong>Import complete.</strong> {summary.inserted} inserted, {summary.updated} updated, and {summary.invalid.length} skipped as invalid.</div>}
  </section>;
}
