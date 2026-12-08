import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Logo } from "@/components/fx/Shell";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign in — BirchOS TV" }, { name: "description", content: "Sign in or create your BirchOS TV account." }, { property: "og:title", content: "Sign in — BirchOS TV" }, { property: "og:description", content: "Sign in or create your BirchOS TV account." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => { if (data.user) navigate({ to: "/profiles", replace: true }); });
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => { if (e === "SIGNED_IN" && s) navigate({ to: "/profiles", replace: true }); });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    const u = username.trim().toLowerCase();
    if (!/^[a-z0-9_.-]{3,24}$/.test(u)) { setMsg("Username must be 3–24 letters, numbers, dots, dashes or underscores."); setBusy(false); return; }
    const login = `${u}@users.birchos.app`;
    if (mode === "up") {
      const { error } = await supabase.auth.signUp({ email: login, password, options: { data: { username: u, contact_email: email.trim() || null } } });
      if (error) setMsg(/registered|exists/i.test(error.message) ? "That username is taken." : error.message);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: login, password });
      if (error) setMsg("Wrong username or password.");
    }
    setBusy(false);
  };
  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) setMsg("Google sign-in failed. Please try again.");
  };

  return (
    <div className="min-h-screen grid place-items-center bg-background px-4">
      <div className="w-full max-w-sm rounded-3xl border border-border bg-card/60 p-8">
        <div className="mb-6"><Logo /></div>
        <h1 className="text-2xl font-black">{mode === "in" ? "Sign in" : "Create your account"}</h1>
        <p className="text-sm text-muted-foreground mt-1">One account, up to 5 profiles for everyone at home.</p>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input required autoComplete="username" placeholder="Username" value={username} onChange={e => setUsername(e.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" />
          {mode === "up" && <input type="email" placeholder="Email (optional)" value={email} onChange={e => setEmail(e.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" />}
          <input type="password" required minLength={6} placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm" />
          {msg && <p className="text-sm text-accent">{msg}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-foreground text-background py-3 font-bold disabled:opacity-60">{mode === "in" ? "Sign in" : "Sign up"}</button>
        </form>
        <button type="button" onClick={google} className="mt-3 w-full flex items-center justify-center gap-2.5 rounded-xl border border-[#8E918F] bg-[#131314] text-[#E3E3E3] py-3 text-sm font-medium">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
          Continue with Google
        </button>
        <p className="mt-5 text-sm text-muted-foreground text-center">
          {mode === "in" ? "New to BirchOS TV? " : "Already have an account? "}
          <button type="button" className="font-bold text-foreground underline" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }}>{mode === "in" ? "Create an account" : "Sign in"}</button>
        </p>
      </div>
    </div>
  );
}
