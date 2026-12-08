"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ArrowRight, KeyRound, Mail, Sparkles } from "lucide-react";

type AuthMode = "signin" | "signup" | "magic";

export default function LoginPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const supabase = createClient();
    if (!supabase) return;

    setLoading(true);
    try {
      if (mode === "magic") {
        const { error: err } = await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (err) throw err;
        setMessage("Magic link sent! Check your email on this device or mobile.");
      } else if (mode === "signup") {
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName || email.split("@")[0] },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (err) throw err;
        setMessage("Account created! Check your email to confirm, or sign in if confirmation is disabled.");
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (err) throw err;
        router.push("/");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#090d16] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Image
            src="/logo.png"
            alt="Dompet"
            width={56}
            height={56}
            className="h-14 w-14 rounded-2xl object-cover mx-auto shadow-lg"
          />
          <h1 className="text-2xl font-bold tracking-tight text-white">Dompet</h1>
          <p className="text-sm text-slate-400">
            Personal finance synced across your mobile and desktop
          </p>
        </div>

        <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-6 shadow-2xl space-y-5">
          {!configured ? (
            <div className="space-y-4 text-center">
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-4 text-left">
                <p className="text-sm font-medium text-amber-300">
                  Supabase is not configured yet
                </p>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Add <code className="text-slate-200">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                  <code className="text-slate-200">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
                  <code className="text-slate-200">.env.local</code> to enable cloud sync across
                  devices.
                </p>
              </div>
              <Link
                href="/"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 px-4 transition"
              >
                Open Local Demo Mode
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#090d16] p-1 border border-slate-800/80">
                {(
                  [
                    { id: "signin", label: "Sign In" },
                    { id: "signup", label: "Sign Up" },
                    { id: "magic", label: "Magic Link" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setMode(tab.id);
                      setError(null);
                      setMessage(null);
                    }}
                    className={`rounded-lg py-2 text-xs font-medium transition ${
                      mode === tab.id
                        ? "bg-slate-800 text-white shadow"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "signup" && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Full Name</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Pratama"
                      className="w-full rounded-xl bg-[#090d16] border border-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Email</label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-500 absolute left-3.5 top-3" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl bg-[#090d16] border border-slate-800 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {mode !== "magic" && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Password</label>
                    <div className="relative">
                      <KeyRound className="h-4 w-4 text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl bg-[#090d16] border border-slate-800 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300">
                    {error}
                  </div>
                )}

                {message && (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs text-emerald-300">
                    {message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 px-4 text-sm transition cursor-pointer"
                >
                  {mode === "magic" && <Sparkles className="h-4 w-4" />}
                  {loading
                    ? "Please wait..."
                    : mode === "signin"
                    ? "Sign In"
                    : mode === "signup"
                    ? "Create Account"
                    : "Send Magic Link"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
