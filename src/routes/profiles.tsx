import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AVATARS, deleteProfile, listProfiles, saveProfile, setActiveProfile, type ViewerProfile } from "@/lib/profiles";
import { pullProgress } from "@/lib/progress";
import { Logo } from "@/components/fx/Shell";

export const Route = createFileRoute("/profiles")({
  head: () => ({ meta: [{ title: "Who's watching? — BirchOS TV" }, { name: "description", content: "Pick your BirchOS TV profile." }, { property: "og:title", content: "Who's watching? — BirchOS TV" }, { property: "og:description", content: "Pick your BirchOS TV profile." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ProfilesPage,
});

const MAX = 5;
type Draft = { id?: string | undefined; name: string; avatar_url: string; is_kids: boolean };

function ProfilesPage() {
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState<ViewerProfile[] | null>(null);
  const [manage, setManage] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = () => listProfiles().then(setProfiles).catch(() => setErr("Couldn't load profiles."));
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => { if (!data.user) navigate({ to: "/auth", replace: true }); else load(); });
  }, []);
  useEffect(() => { if (profiles && profiles.length === 0 && !draft) setDraft({ name: "", avatar_url: AVATARS[0]!.items[0]!, is_kids: false }); }, [profiles]);

  const pick = async (p: ViewerProfile) => {
    if (manage) { setDraft({ ...p }); return; }
    setActiveProfile(p);
    await pullProgress();
    navigate({ to: "/" });
  };
  const signOut = async () => { setActiveProfile(null); await supabase.auth.signOut(); navigate({ to: "/auth", replace: true }); };

  if (draft) return <Editor draft={draft} canCancel={!!profiles?.length} onCancel={() => setDraft(null)} onSaved={() => { setDraft(null); load(); }} />;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="p-6 flex justify-between items-center"><Logo /><button onClick={signOut} className="text-sm text-muted-foreground hover:text-foreground">Sign out</button></header>
      <main className="flex-1 grid place-items-center px-4 pb-20">
        <div className="text-center">
          <h1 className="text-4xl sm:text-5xl font-black">{manage ? "Manage profiles" : "Who's watching?"}</h1>
          {err && <p className="mt-4 text-accent">{err}</p>}
          <div className="mt-10 flex flex-wrap justify-center gap-6">
            {profiles?.map(p => (
              <button key={p.id} onClick={() => pick(p)} className="group w-28 sm:w-36 text-center">
                <div className="relative aspect-square rounded-2xl overflow-hidden ring-2 ring-transparent group-hover:ring-foreground transition bg-secondary">
                  <img src={p.avatar_url} alt="" className="w-full h-full object-cover" />
                  {manage && <div className="absolute inset-0 grid place-items-center bg-background/60 text-3xl">✎</div>}
                </div>
                <p className="mt-3 text-sm text-muted-foreground group-hover:text-foreground truncate">{p.name}{p.is_kids ? " · Kids" : ""}</p>
              </button>
            ))}
            {profiles && profiles.length < MAX && (
              <button onClick={() => setDraft({ name: "", avatar_url: AVATARS[0]!.items[profiles.length]!, is_kids: false })} className="group w-28 sm:w-36">
                <div className="aspect-square rounded-2xl grid place-items-center border-2 border-dashed border-border group-hover:border-foreground text-5xl text-muted-foreground">+</div>
                <p className="mt-3 text-sm text-muted-foreground">Add Profile</p>
              </button>
            )}
          </div>
          {!!profiles?.length && <button onClick={() => setManage(!manage)} className="mt-12 rounded-full border border-border px-6 py-2 text-sm font-semibold hover:bg-secondary">{manage ? "Done" : "Manage Profiles"}</button>}
        </div>
      </main>
    </div>
  );
}

function Editor({ draft, canCancel, onCancel, onSaved }: { draft: Draft; canCancel: boolean; onCancel: () => void; onSaved: () => void }) {
  const [d, setD] = useState(draft);
  const [cat, setCat] = useState(AVATARS[0]!.label);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const group = AVATARS.find(a => a.label === cat)!;

  const save = async () => {
    if (!d.name.trim()) { setErr("Enter a name"); return; }
    setBusy(true);
    try { await saveProfile({ ...d, name: d.name.trim().slice(0, 20) }); onSaved(); } catch { setErr("Couldn't save. Try again."); setBusy(false); }
  };
  const remove = async () => { if (!d.id || !confirm(`Delete ${d.name}? Their history will be removed.`)) return; await deleteProfile(d.id); onSaved(); };

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-black">{d.id ? "Edit profile" : "Add profile"}</h1>
        <div className="mt-8 flex flex-col sm:flex-row gap-6 items-start">
          <img src={d.avatar_url} alt="" className="w-32 h-32 rounded-2xl object-cover bg-secondary shrink-0" />
          <div className="flex-1 w-full space-y-4">
            <input autoFocus maxLength={20} placeholder="Name" value={d.name} onChange={e => setD({ ...d, name: e.target.value })} className="w-full rounded-xl border border-border bg-card px-4 py-3 text-lg" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.is_kids} onChange={e => setD({ ...d, is_kids: e.target.checked })} /> Kids profile</label>
            {err && <p className="text-sm text-accent">{err}</p>}
          </div>
        </div>
        <h2 className="mt-10 font-bold">Choose a picture</h2>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {AVATARS.map(a => <button key={a.label} onClick={() => setCat(a.label)} className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold border ${cat === a.label ? "bg-foreground text-background border-foreground" : "border-border"}`}>{a.label}</button>)}
        </div>
        <div className="mt-4 grid grid-cols-4 sm:grid-cols-6 gap-3">
          {group.items.map(u => (
            <button key={u} onClick={() => setD({ ...d, avatar_url: u })} className={`aspect-square rounded-xl overflow-hidden bg-secondary ring-2 ${d.avatar_url === u ? "ring-foreground" : "ring-transparent hover:ring-border"}`}>
              <img src={u} alt="" loading="lazy" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
        <div className="mt-4 flex gap-2">
          <input placeholder="Or paste an image link" value={custom} onChange={e => setCustom(e.target.value)} className="flex-1 rounded-xl border border-border bg-card px-4 py-2 text-sm" />
          <button onClick={() => /^https:\/\//.test(custom) && setD({ ...d, avatar_url: custom })} className="rounded-xl border border-border px-4 text-sm font-semibold">Use</button>
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <button disabled={busy} onClick={save} className="rounded-xl bg-foreground text-background px-8 py-3 font-bold disabled:opacity-60">Save</button>
          {canCancel && <button onClick={onCancel} className="rounded-xl border border-border px-8 py-3 font-semibold">Cancel</button>}
          {d.id && <button onClick={remove} className="rounded-xl border border-border px-8 py-3 font-semibold text-accent ml-auto">Delete profile</button>}
        </div>
      </div>
    </div>
  );
}
