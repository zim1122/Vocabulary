"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { LogIn, Shield, UserCheck } from "lucide-react";
import { useApp } from "@/components/providers/Providers";
import { Button, Card } from "@/components/ui/Primitives";

const LoginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export default function LoginPage() {
  const router = useRouter();
  const { refreshAuth, showToast } = useApp();
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function submitCredentials(values) {
    setServerError("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setServerError(data.error || "Sign in failed");
      return;
    }
    await refreshAuth();
    showToast(`Welcome back, ${data.user.name}!`, "success");
    router.push(data.user.role === "admin" ? "/admin" : "/");
  }

  async function quickDemoSignIn(email, password) {
    setValue("email", email);
    setValue("password", password);
    await submitCredentials({ email, password });
  }

  return (
    <div className="max-w-md mx-auto py-8">
      <Card className="p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mb-3">
            <LogIn className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold">Sign In to BD Vocab Master</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Save your 20-word batch progress, SM-2 revision streak, and exam scores.
          </p>
        </div>

        <form onSubmit={handleSubmit(submitCredentials)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Email Address
            </label>
            <input
              type="email"
              {...register("email")}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-emerald-500"
              placeholder="you@example.com"
            />
            {errors.email && <p className="text-xs text-rose-500 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Password
            </label>
            <input
              type="password"
              {...register("password")}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-emerald-500"
              placeholder="••••••"
            />
            {errors.password && (
              <p className="text-xs text-rose-500 mt-1">{errors.password.message}</p>
            )}
          </div>

          {serverError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-300">
              {serverError}
            </div>
          )}

          <Button type="submit" disabled={isSubmitting} className="w-full" size="lg">
            {isSubmitting ? "Signing In..." : "Sign In"}
          </Button>
        </form>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <p className="text-xs font-semibold text-center text-slate-500">
            One-Click Demo Accounts
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => quickDemoSignIn("learner@bdvocab.app", "learner123")}
            >
              <UserCheck className="w-3.5 h-3.5" /> Demo Learner
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => quickDemoSignIn("admin@bdvocab.app", "admin123")}
            >
              <Shield className="w-3.5 h-3.5" /> Demo Admin
            </Button>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500">
          New candidate?{" "}
          <Link href="/register" className="text-emerald-600 font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}
