"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { setToken } from "@/lib/auth";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      const result = await api<{ token: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      setToken(result.token);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <form onSubmit={submit} className="w-full space-y-4 rounded-md border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-semibold">Create account</h1>
        <input className="rounded-md border px-3 py-2" placeholder="Email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <input className="rounded-md border px-3 py-2" placeholder="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        {error && <p className="text-sm text-red-700">{error}</p>}
        <button className="w-full rounded-md bg-ink px-4 py-2 font-semibold text-white">Create account</button>
        <Link className="block text-sm text-mint" href="/login">Already have an account?</Link>
      </form>
    </main>
  );
}
