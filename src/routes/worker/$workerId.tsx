import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, MapPin, Phone, MessageCircle, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL, useAccount, useSession, workersQueryOptions } from "@/lib/zamwork";
import { ShowcaseGallery } from "@/components/Showcase";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/worker/$workerId")({
  loader: ({ context }) => context.queryClient.ensureQueryData(workersQueryOptions),
  head: ({ loaderData, params }) => {
    const worker = loaderData?.find((w) => w.id === params.workerId);
    const title = worker ? `${worker.full_name} — ${worker.skills[0] ?? "Worker"} | Zamwork` : "Worker profile | Zamwork";
    const description = worker ? `${worker.full_name}, ${worker.skills[0] ?? "worker"} in ${worker.town || worker.location}. ${worker.about || "View skills, experience and public work examples on Zamwork."}`.slice(0, 200) : "Discover a worker's skills, experience and public work examples on Zamwork.";
    return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
      { property: "og:url", content: `${SITE_URL}worker/${params.workerId}` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}worker/${params.workerId}` }],
  }; },
  component: WorkerProfilePage,
});

function whatsappNumber(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("260")) return d;
  if (d.startsWith("0")) return "260" + d.slice(1);
  return d.length === 9 ? "260" + d : d;
}

function WorkerProfilePage() {
  const { workerId } = Route.useParams();
  const { data: workers } = useSuspenseQuery(workersQueryOptions);
  const { user, ready } = useSession();
  const ownAccount = useAccount(user?.id === workerId ? user.id : undefined);
  const worker = workers.find((w) => w.id === workerId) ?? (ownAccount.data?.role === "worker" ? ownAccount.data.profile : null);
  const contact = useQuery({
    queryKey: ["worker-contact", workerId, user?.id],
    enabled: !!user && !!worker,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_worker_contact", { _worker_id: workerId });
      if (error) throw error;
      return data ?? "";
    },
  });

  if (!worker && user?.id === workerId && ownAccount.isPending) return <p className="p-6 text-muted-foreground">Loading your profile…</p>;
  if (!worker) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center">
        <User className="w-12 h-12 text-muted-foreground mb-4" />
        <h1 className="text-xl font-bold mb-2">Worker not found</h1>
        <p className="text-muted-foreground mb-6">This profile may have been removed.</p>
        <Link to="/" search={{ view: "workers" }} className="px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium">Find other workers</Link>
      </div>
    );
  }

  const [profession, ...otherSkills] = worker.skills ?? [];
  const place = [...new Set([worker.town, worker.district, worker.province].filter(Boolean))].join(", ") || worker.location;
  const btn = "flex-1 flex items-center justify-center gap-2 py-4 rounded-xl font-bold text-lg";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center gap-2">
          <Link to="/" search={{ view: "workers" }} className="flex items-center gap-2 p-2 -ml-2 rounded hover:bg-muted font-medium">
            <ArrowLeft className="w-5 h-5" /> Back to workers
          </Link>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 py-6 space-y-5">
        <div>
          <h1 className="text-3xl font-bold break-words">{worker.full_name}</h1>
          {profession && <p className="text-xl text-primary font-semibold mt-1">{profession}</p>}
          {place && <p className="text-base text-muted-foreground flex items-center gap-1 mt-2"><MapPin className="w-5 h-5 text-primary" />{place}</p>}
        </div>


        {worker.about && <section><h2 className="font-bold text-lg mb-1">About Me</h2><p className="text-base leading-relaxed whitespace-pre-line break-words">{worker.about}</p></section>}
        {otherSkills.length > 0 && <section><h2 className="font-bold text-lg mb-1">Skills</h2><ul className="list-disc pl-5 text-base space-y-0.5">{otherSkills.map((s) => <li key={s}>{s}</li>)}</ul></section>}
        {worker.experience && <section><h2 className="font-bold text-lg mb-1">Experience</h2><p className="text-base">{worker.experience}</p></section>}

        <ShowcaseGallery workerId={worker.id} />

        <section className="border-t border-border pt-5">
          <h2 className="font-bold text-lg mb-3">Contact / Hire {worker.full_name.split(" ")[0]}</h2>
          {!ready ? null : !user ? (
            <>
              <Button asChild className="w-full h-14 text-lg font-bold"><Link to="/auth" search={{ mode: "signin", workerId }}>Sign in to contact (free)</Link></Button>
            </>
          ) : contact.isError ? <p role="alert" className="text-destructive">Couldn't load contact details. <Button variant="link" onClick={() => contact.refetch()}>Try again</Button></p> : contact.isLoading ? <p className="text-muted-foreground">Loading…</p> : contact.data ? (
            <>
              <div className="flex gap-3">
                <Button asChild className={`h-14 ${btn}`}><a href={`tel:${contact.data}`}><Phone className="w-5 h-5" />Call</a></Button>
                <Button asChild className={`h-14 ${btn} bg-brand-gold text-brand-ink`}><a href={`https://wa.me/${whatsappNumber(contact.data)}`} target="_blank" rel="noreferrer"><MessageCircle className="w-5 h-5" />WhatsApp</a></Button>
              </div>
              <p className="text-sm text-muted-foreground mt-2">{contact.data}</p>
            </>
          ) : <p className="text-muted-foreground">This worker hasn't added a phone number yet.</p>}
        </section>

        <p className="text-xs text-muted-foreground">Stay safe: never pay money upfront. Meet in a safe place.</p>
      </main>
    </div>
  );
}
