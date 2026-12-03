import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { MapPin, X, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { inputCls, useAccount, usePublicJobs, usePublicWorkers, useSession } from "@/lib/zamwork";
import { matches } from "@/lib/zambia";
import { splitQuery } from "@/lib/discovery";
import { Button } from "@/components/ui/button";

type Filters = { search: string; location: string };


export function RealJobs({ filters: raw, jobId }: { filters: Filters; jobId?: string }) {
  const filters = splitQuery(raw);
  const jobs = usePublicJobs();
  const [openId, setOpenId] = useState<string | null>(jobId ?? null);
  const open = jobs.data?.find((job) => job.id === openId);
  const list = (jobs.data ?? []).filter((j) =>
    matches(filters.search, j.title, j.employer_name, j.category, j.description, j.requirements) &&
    matches(filters.location, j.location, j.town, j.district, j.province));
  if (jobs.isLoading) return <p className="text-muted-foreground mb-6">Loading jobs…</p>;
  if (jobs.isError) return <p role="alert" className="text-destructive">Couldn't load jobs. <Button variant="link" onClick={() => jobs.refetch()}>Try again</Button></p>;
  if (!jobs.data?.length) return null;
  return (
    <div className="mb-10">
      <h2 className="text-xl font-bold mb-4">Latest jobs ({list.length})</h2>
      {list.length === 0 ? <p className="text-muted-foreground">No posted jobs match your search.</p> : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((j) => (
            <Button variant="outline" key={j.id} onClick={() => setOpenId(j.id)} className="h-auto whitespace-normal bg-card border border-border rounded-xl p-4 flex flex-col items-stretch text-left hover:border-primary active:bg-muted">
              <h3 className="text-lg font-bold">{j.title}</h3>
              <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1"><MapPin className="w-4 h-4" />{j.location}</p>
              <p className="text-sm text-muted-foreground mt-1">Posted by: {j.employer_name}</p>
              {j.salary && <p className="text-sm font-semibold text-primary mt-1">K{j.salary}</p>}
              <span className="mt-3 block text-center w-full py-3 bg-primary text-primary-foreground rounded-lg font-semibold">View Job</span>
            </Button>
          ))}
        </div>
      )}
      {open && <ApplyModal key={open.id} job={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function ApplyModal({ job, onClose }: { job: { id: string; title: string; employer_name: string; location: string; job_type: string; salary: string; description: string; requirements: string; employer_id: string }; onClose: () => void }) {
  const { user } = useSession();
  const account = useAccount(user?.id);
  const qc = useQueryClient();
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error" | "dupe">("idle");

  async function apply() {
    if (!user || account.data?.role !== "worker") return;
    setState("busy");
    const { error } = await supabase.from("applications").insert({ job_id: job.id, worker_id: user.id, message: message.trim().slice(0, 1500) });
    if (error) setState(error.code === "23505" ? "dupe" : "error");
    else { setState("done"); qc.invalidateQueries({ queryKey: ["my-applications"] }); }
  }

  const role = account.data?.role;
  return (
    <div className="fixed inset-0 z-[60] bg-foreground/50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={job.title} className="bg-card w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-5 relative" onClick={(e) => e.stopPropagation()}>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close" className="absolute top-3 right-3"><X className="w-5 h-5" /></Button>
        <h2 className="text-xl font-bold pr-8">{job.title}</h2>
        <p className="text-muted-foreground mb-3">{job.employer_name}</p>
        <div className="flex flex-wrap gap-3 text-sm mb-4">
          <span className="flex items-center gap-1"><MapPin className="w-4 h-4" />{job.location}</span>
          <span className="bg-primary/10 text-primary px-2 py-0.5 rounded">{job.job_type}</span>
          {job.salary && <span className="font-semibold text-primary">K{job.salary}</span>}
        </div>
        <h3 className="font-semibold mb-1">Description</h3>
        <p className="text-sm text-muted-foreground mb-4 whitespace-pre-line">{job.description}</p>
        {job.requirements && <><h3 className="font-semibold mb-1">Requirements</h3><p className="text-sm text-muted-foreground mb-4 whitespace-pre-line">{job.requirements}</p></>}
        <p className="text-xs text-muted-foreground mb-4">Safety reminder: never pay money to get a job. Verify employers before sharing sensitive information.</p>
        {!user ? (
          <Button asChild className="w-full h-12"><Link to="/auth" search={{ role: "worker", mode: "signin", jobId: job.id }}>Sign in to apply (free)</Link></Button>
        ) : account.isLoading ? null : !role ? (
          <Link to="/dashboard" className="block text-center w-full py-3 bg-primary text-primary-foreground rounded font-medium">Finish setting up your account</Link>
        ) : role === "employer" ? (
          <p className="text-sm text-muted-foreground bg-muted p-3 rounded">You're signed in as an employer. Only worker accounts can apply.</p>
        ) : state === "done" || state === "dupe" ? (
          <p className="text-sm text-primary bg-primary/10 p-3 rounded">{state === "done" ? "Application sent! " : "You've already applied for this job. "}Track it in <Link to="/dashboard" className="underline font-medium">My Account</Link>.</p>
        ) : (
          <>
            <textarea className={inputCls} rows={3} maxLength={1500} placeholder="Short message to the employer (your experience, availability…)" value={message} onChange={(e) => setMessage(e.target.value)} />
            {state === "error" && <p className="text-sm text-destructive mt-2">Couldn't send your application. Please try again.</p>}
            <Button onClick={apply} disabled={state === "busy"} className="mt-3 w-full h-12">{state === "busy" ? "Sending…" : "Apply now (free)"}</Button>
            <p className="text-xs text-muted-foreground mt-2">The employer will see your name, phone number and location.</p>
          </>
        )}
      </div>
    </div>
  );
}

export function RealWorkers({ filters: raw }: { filters: Filters }) {
  const filters = splitQuery(raw);
  const workers = usePublicWorkers();
  const { user } = useSession();

  if (workers.isLoading) return <p className="text-muted-foreground mb-6">Loading workers…</p>;
  if (workers.isError) return <p role="alert" className="text-destructive">Couldn't load workers. <Button variant="link" onClick={() => workers.refetch()}>Try again</Button></p>;
  const list = (workers.data ?? []).filter((w) => matches(filters.search, w.skills, w.full_name, w.about) && matches(filters.location, w.location, w.town, w.district, w.province));

  return (
    <div className="mb-10">
      <h2 className="text-xl font-bold mb-4">Workers on Zamwork ({list.length})</h2>
      {list.length === 0 && <p className="text-muted-foreground">No workers match your search yet.</p>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((w) => (
          <Link
            key={w.id}
            to="/worker/$workerId"
            params={{ workerId: w.id }}
            className="bg-card border border-border rounded-xl p-4 flex flex-col text-left cursor-pointer transition hover:border-primary active:bg-muted focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <User className="w-6 h-6 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold truncate">{w.full_name}</p>
                {w.skills?.[0] && <p className="text-base text-primary font-medium truncate">{w.skills[0]}</p>}
                {(w.town || w.location) && <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5 truncate"><MapPin className="w-4 h-4 shrink-0" /><span className="truncate">{w.town || w.location}</span></p>}
                {w.experience && <p className="text-sm text-muted-foreground mt-0.5 truncate">{w.experience} experience</p>}
                {w.about && <p className="text-sm mt-1 line-clamp-2">"{w.about}"</p>}
              </div>
            </div>
            <span className="mt-3 block text-center w-full py-3 bg-primary text-primary-foreground rounded-lg font-semibold">View Profile</span>
          </Link>
        ))}
      </div>
      <p className="text-sm text-muted-foreground mt-3">
        Want to hire? <Link to={user ? "/dashboard" : "/auth"} search={user ? {} : { role: "employer" }} className="text-primary font-medium">Post a job</Link> and workers can apply with their contact details.
      </p>
    </div>
  );
}
