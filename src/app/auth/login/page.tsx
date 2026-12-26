"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { LogIn } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError(result.error);
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setError("Unexpected error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-shell">
      <div className="container-sm">
        <section className="card-glass animate-fade-in-up">
          <span className="badge badge-purple">Welcome Back</span>
          <h1
            className="text-gradient"
            style={{
              fontSize: "var(--text-3xl)",
              marginTop: "var(--space-3)",
              marginBottom: "var(--space-2)",
            }}
          >
            Sign In to TripPlanner
          </h1>
          <p style={{ fontSize: "var(--text-sm)", marginBottom: "var(--space-6)" }}>
            Access your saved AI itineraries across sessions.
          </p>

          <form onSubmit={handleSubmit} className="flex-col gap-4">
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                placeholder="traveler@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && <p className="form-error">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full"
              style={{ marginTop: "var(--space-2)" }}
            >
              <LogIn size={16} />
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <hr className="divider" style={{ margin: "var(--space-6) 0" }} />

          <p style={{ fontSize: "var(--text-sm)", textAlign: "center" }}>
            New here?{" "}
            <Link href="/auth/register">Create a free traveler account</Link>
          </p>
        </section>
      </div>
    </main>
  );
}

