import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Plus, Trash2, FileText, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { inputCls, useSession } from "@/lib/zamwork";
import { validateWork } from "@/lib/discovery";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export type ShowcaseItem = { id: string; description: string; media_type: string; media_url: string; is_public: boolean; src: string };

/** RLS controls both records and signed media; cache entries are isolated by viewer. */
export function useShowcase(workerId: string) {
  const { user, ready } = useSession();
  return useQuery({
    queryKey: ["showcase", workerId, user?.id ?? "public"],
    enabled: ready,
    staleTime: 60_000,
    refetchInterval: 30 * 60 * 1000,
    queryFn: async (): Promise<ShowcaseItem[]> => {
      const { data, error } = await supabase.from("work_showcase").select("id, description, media_type, media_url, is_public").eq("worker_id", workerId).order("created_at", { ascending: false });
      if (error) throw error;
      const paths = data.filter((d) => d.media_url).map((d) => d.media_url);
      const signed = paths.length ? await supabase.storage.from("showcase").createSignedUrls(paths, 3600) : null;
      if (signed?.error) throw signed.error;
      const byPath = Object.fromEntries((signed?.data ?? []).map((s) => [s.path, s.signedUrl]));
      return data.map((d) => ({ ...d, src: d.media_url ? byPath[d.media_url] ?? "" : "" }));
    },
  });
}

function Media({ item, thumbnail = false }: { item: ShowcaseItem; thumbnail?: boolean }) {
  if (!item.src) return <FileText className="h-8 w-8 text-muted-foreground" />;
  const cls = thumbnail ? "h-full w-full object-cover" : "w-full max-h-[60vh] object-contain rounded-lg bg-muted";
  return item.media_type === "video"
    ? <video src={item.src} controls={!thumbnail} playsInline muted={thumbnail} preload="metadata" className={cls} />
    : <img src={item.src} alt={item.description} loading="lazy" className={cls} />;
}

export function ShowcaseGallery({ workerId }: { workerId: string }) {
  const q = useShowcase(workerId);
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<ShowcaseItem | null>(null);
  const items = (q.data ?? []).filter((item) => item.is_public);
  return (
    <section>
      <h2 className="font-bold text-lg mb-3">My Work Showcase</h2>
      {q.isError ? <p role="alert" className="text-destructive">Couldn't load work examples. <Button variant="link" onClick={() => q.refetch()}>Try again</Button></p>
        : q.isPending ? <p className="text-muted-foreground">Loading work…</p>
        : !items.length ? <p className="text-muted-foreground">No public work examples yet.</p>
        : <>
          <div className="grid grid-cols-2 gap-3">
            {(showAll ? items : items.slice(0, 4)).map((item) => (
              <Button key={item.id} variant="outline" onClick={() => setOpen(item)} className="h-auto p-0 block text-left whitespace-normal overflow-hidden rounded-lg">
                <div className="aspect-square relative bg-muted flex items-center justify-center"><Media item={item} thumbnail />{item.media_type === "video" && <Play className="absolute bottom-2 right-2 text-primary bg-card rounded p-1 h-7 w-7" />}</div>
                <p className="p-3 text-sm line-clamp-2 min-h-16 break-words">{item.description}</p>
              </Button>
            ))}
          </div>
          {items.length > 4 && <Button variant="outline" onClick={() => setShowAll(!showAll)} className="mt-3 w-full h-12">{showAll ? "Show less" : `View all work (${items.length})`}</Button>}
        </>}
      <Dialog open={!!open} onOpenChange={(value) => { if (!value) setOpen(null); }}>
        <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogTitle>Work example</DialogTitle>
          {open && <><Media item={open} /><DialogDescription className="whitespace-pre-wrap break-words text-foreground text-base">{open.description}</DialogDescription></>}
        </DialogContent>
      </Dialog>
    </section>
  );
}

export function ShowcaseEditor({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const q = useShowcase(userId);
  const [adding, setAdding] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [isPublic, setPublic] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["showcase", userId] });

  async function add() {
    if (busy) return;
    const validation = validateWork(text, file);
    setMsg(validation);
    if (validation) return;
    setBusy(true);
    let path = "";
    try {
      const mediaType = file ? file.type.startsWith("video/") ? "video" : "image" : "none";
      if (file) {
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
        path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("showcase").upload(path, file, { contentType: file.type });
        if (error) throw error;
      }
      const { error } = await supabase.from("work_showcase").insert({ worker_id: userId, description: text.trim(), media_url: path, media_type: mediaType, is_public: isPublic });
      if (error) {
        if (path) await supabase.storage.from("showcase").remove([path]);
        throw error;
      }
      setText(""); setFile(null); setPublic(true); setAdding(false);
      await refresh();
    } catch {
      setMsg("Couldn't save your work. Please try again.");
    } finally { setBusy(false); }
  }

  async function updateVisibility(item: ShowcaseItem, visible: boolean) {
    if (busy) return;
    setBusy(true); setMsg("");
    const previous = qc.getQueriesData<ShowcaseItem[]>({ queryKey: ["showcase", userId] });
    qc.setQueriesData<ShowcaseItem[]>({ queryKey: ["showcase", userId] }, (items) => items?.map((entry) => entry.id === item.id ? { ...entry, is_public: visible } : entry));
    const { error } = await supabase.from("work_showcase").update({ is_public: visible }).eq("id", item.id).eq("worker_id", userId);
    if (error) {
      for (const [key, data] of previous) qc.setQueryData(key, data);
      setMsg("Couldn't change visibility. Please try again.");
    }
    else await refresh();
    setBusy(false);
  }

  async function remove(item: ShowcaseItem) {
    if (busy || !confirm("Remove this work example?")) return;
    setBusy(true); setMsg("");
    const { error } = await supabase.from("work_showcase").delete().eq("id", item.id).eq("worker_id", userId);
    if (error) setMsg("Couldn't remove this work. Please try again.");
    else {
      if (item.media_url) await supabase.storage.from("showcase").remove([item.media_url]);
      await refresh();
    }
    setBusy(false);
  }

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-bold">My Work Showcase</h2>
      {q.isError && <p role="alert" className="text-destructive">Couldn't load your work. <Button variant="link" onClick={() => q.refetch()}>Try again</Button></p>}
      {(q.data ?? []).map((item) => (
        <div key={item.id} className="border border-border rounded-lg p-3 bg-card">
          <div className="flex gap-3 items-center">
            <div className="w-16 h-16 shrink-0 bg-muted rounded overflow-hidden flex items-center justify-center"><Media item={item} thumbnail /></div>
            <p className="flex-1 text-sm line-clamp-2 break-words min-w-0">{item.description}</p>
            <Button variant="ghost" size="icon" disabled={busy} onClick={() => remove(item)} aria-label="Remove work" title="Remove work" className="shrink-0 h-11 w-11 text-muted-foreground hover:text-destructive"><Trash2 /></Button>
          </div>
          <label className="flex gap-2 items-center min-h-11 text-sm mt-1"><input type="checkbox" checked={item.is_public} disabled={busy} onChange={(e) => updateVisibility(item, e.target.checked)} />Show publicly</label>
        </div>
      ))}
      {msg && <p role="alert" className="text-sm text-destructive">{msg}</p>}
      {adding ? (
        <div className="space-y-3">
          <label className="flex gap-2 items-center justify-center w-full min-h-14 p-3 border-2 border-dashed border-border rounded-lg font-semibold cursor-pointer">
            <Camera className="w-5 h-5 shrink-0" /><span className="break-all">{file ? file.name : "Photo / Video (optional)"}</span>
            <input aria-label="Photo or video" type="file" accept="image/jpeg,image/png,image/webp,image/heic,video/mp4,video/quicktime,video/webm" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <label className="block"><span className="block text-base font-semibold mb-1">What did you do?</span><textarea className={inputCls} rows={3} maxLength={1000} placeholder="e.g. Installed a water tank and connected the supply." value={text} onChange={(e) => setText(e.target.value)} /></label>
          <label className="flex gap-2 items-center min-h-11 text-sm"><input type="checkbox" checked={isPublic} onChange={(e) => setPublic(e.target.checked)} />Show this work publicly on my profile</label>
          <div className="flex gap-3">
            <Button onClick={add} disabled={busy} className="flex-1 h-14 text-lg font-bold">{busy ? "Saving…" : "Add"}</Button>
            <Button variant="outline" disabled={busy} onClick={() => { setAdding(false); setFile(null); setText(""); setMsg(""); }} className="h-14">Cancel</Button>
          </div>
        </div>
      ) : <Button variant="outline" onClick={() => setAdding(true)} className="w-full h-14 border-primary text-primary text-lg font-bold"><Plus />Add Work</Button>}
    </section>
  );
}
