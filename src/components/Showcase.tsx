import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { inputCls } from "@/lib/zamwork";

export type ShowcaseItem = { id: string; description: string; media_type: string; media_url: string; src: string };

/** Loads a worker's public showcase; media lives in a private bucket and is shown through short-lived signed links. */
export function useShowcase(workerId: string) {
  return useQuery({
    queryKey: ["showcase", workerId],
    queryFn: async (): Promise<ShowcaseItem[]> => {
      const { data, error } = await supabase.from("work_showcase").select("id, description, media_type, media_url").eq("worker_id", workerId).order("created_at", { ascending: false });
      if (error) throw error;
      const paths = data.filter((d) => d.media_url).map((d) => d.media_url);
      const signed = paths.length ? (await supabase.storage.from("showcase").createSignedUrls(paths, 60 * 60 * 6)).data ?? [] : [];
      const byPath = Object.fromEntries(signed.map((s) => [s.path, s.signedUrl]));
      return data.map((d) => ({ ...d, src: d.media_url ? byPath[d.media_url] ?? "" : "" }));
    },
  });
}

function Media({ item, className }: { item: ShowcaseItem; className: string }) {
  if (!item.src) return null;
  return item.media_type === "video"
    ? <video src={item.src} controls playsInline preload="metadata" className={className} />
    : <img src={item.src} alt={item.description} loading="lazy" className={className} />;
}

export function ShowcaseGallery({ workerId }: { workerId: string }) {
  const q = useShowcase(workerId);
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<ShowcaseItem | null>(null);
  const items = q.data ?? [];
  const shown = showAll ? items : items.slice(0, 4);
  return (
    <section>
      <h2 className="font-bold text-lg mb-2">My Work Showcase</h2>
      {q.isLoading ? <p className="text-muted-foreground">Loading…</p> : !items.length ? (
        <p className="text-muted-foreground bg-card border border-border rounded-xl p-4">No work examples added yet.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            {shown.map((it) => (
              <button key={it.id} onClick={() => setOpen(it)} className="text-left bg-card border border-border rounded-xl overflow-hidden active:bg-muted">
                {it.src ? <Media item={it} className="w-full h-32 object-cover bg-muted" /> : <div className="w-full h-32 bg-muted flex items-center justify-center p-3 text-sm text-center">{it.description}</div>}
                <p className="p-2 text-sm line-clamp-2">{it.description}</p>
              </button>
            ))}
          </div>
          {items.length > 4 && !showAll && <button onClick={() => setShowAll(true)} className="mt-3 w-full py-3 border border-border rounded-xl font-semibold">View all work ({items.length})</button>}
        </>
      )}
      {open && (
        <div className="fixed inset-0 z-[60] bg-foreground/70 flex items-center justify-center p-4" onClick={() => setOpen(null)}>
          <div className="bg-card rounded-2xl max-w-lg w-full p-4 relative" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setOpen(null)} aria-label="Close" className="absolute top-2 right-2 p-2 rounded bg-card"><X className="w-5 h-5" /></button>
            <Media item={open} className="w-full max-h-[60vh] object-contain rounded-lg bg-muted mb-3" />
            <p className="text-base whitespace-pre-line">{open.description}</p>
          </div>
        </div>
      )}
    </section>
  );
}

export function ShowcaseEditor({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const q = useShowcase(userId);
  const [adding, setAdding] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function add() {
    setMsg("");
    if (text.trim().length < 2) { setMsg("Please say what you did."); return; }
    if (file && file.size > 20 * 1024 * 1024) { setMsg("File is too big (max 20 MB)."); return; }
    setBusy(true);
    let media_url = "", media_type = "none";
    if (file) {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("showcase").upload(path, file, { contentType: file.type });
      if (error) { setBusy(false); setMsg("Couldn't upload the file. Use a photo or short video."); return; }
      media_url = path; media_type = file.type.startsWith("video") ? "video" : "image";
    }
    const { error } = await supabase.from("work_showcase").insert({ worker_id: userId, description: text.trim().slice(0, 1000), media_url, media_type });
    setBusy(false);
    if (error) { setMsg("Couldn't save. Please try again."); return; }
    setText(""); setFile(null); setAdding(false);
    qc.invalidateQueries({ queryKey: ["showcase", userId] });
  }

  async function remove(it: ShowcaseItem) {
    if (!confirm("Remove this work example?")) return;
    await supabase.from("work_showcase").delete().eq("id", it.id);
    if (it.media_url) await supabase.storage.from("showcase").remove([it.media_url]);
    qc.invalidateQueries({ queryKey: ["showcase", userId] });
  }

  return (
    <section className="bg-card border border-border rounded-xl p-4 space-y-3">
      <h2 className="text-lg font-bold">My Work Showcase</h2>
      <p className="text-sm text-muted-foreground">Show photos or videos of work you have done. Anyone can see these on your profile.</p>
      {(q.data ?? []).map((it) => (
        <div key={it.id} className="flex gap-3 items-center border border-border rounded-lg p-2">
          {it.src ? (it.media_type === "video" ? <video src={it.src} className="w-16 h-16 object-cover rounded bg-muted" /> : <img src={it.src} alt="" className="w-16 h-16 object-cover rounded" />) : <div className="w-16 h-16 rounded bg-muted" />}
          <p className="flex-1 text-sm line-clamp-2">{it.description}</p>
          <button onClick={() => remove(it)} aria-label="Remove work" className="p-2 text-muted-foreground hover:text-destructive"><Trash2 className="w-5 h-5" /></button>
        </div>
      ))}
      {adding ? (
        <div className="space-y-3">
          <label className="flex items-center gap-2 justify-center w-full py-4 border-2 border-dashed border-border rounded-xl font-semibold cursor-pointer">
            <Camera className="w-5 h-5" />{file ? file.name : "Photo / Video (optional)"}
            <input type="file" accept="image/*,video/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <label className="block"><span className="block text-base font-semibold mb-1">What did you do?</span><textarea className={inputCls} rows={3} maxLength={1000} placeholder="e.g. Installed a 5,000L water tank and connected the supply." value={text} onChange={(e) => setText(e.target.value)} /></label>
          {msg && <p className="text-sm text-destructive">{msg}</p>}
          <div className="flex gap-3">
            <button onClick={add} disabled={busy} className="flex-1 py-4 bg-primary text-primary-foreground rounded-xl text-lg font-bold disabled:opacity-60">{busy ? "Saving…" : "Add"}</button>
            <button onClick={() => { setAdding(false); setMsg(""); }} className="px-5 py-4 border border-border rounded-xl font-semibold">Cancel</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setAdding(true)} className="w-full py-4 border-2 border-primary text-primary rounded-xl text-lg font-bold flex items-center justify-center gap-2"><Plus className="w-5 h-5" />Add Work</button>
      )}
    </section>
  );
}
