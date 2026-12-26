"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { UserPlus } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }

      await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      router.push("/plan-trip");
      router.refresh();
    } catch {
      setError("Unexpected error while creating your account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-shell">
      <div className="container-sm">
        <section className="card-glass animate-fade-in-up">
          <span className="badge badge-teal">Get Started</span>
          <h1
            className="text-gradient"
            style={{
              fontSize: "var(--text-3xl)",
              marginTop: "var(--space-3)",
              marginBottom: "var(--space-2)",
            }}
          >
            Create Your Account
          </h1>
          <p style={{ fontSize: "var(--text-sm)", marginBottom: "var(--space-6)" }}>
            Save and manage AI-generated travel plans in your private dashboard.
          </p>

          <form onSubmit={handleSubmit} className="flex-col gap-4">
            <div className="form-group">
              <label className="form-label" htmlFor="reg-name">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                placeholder="Alex Rivera"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-email">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                required
                placeholder="alex@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-password">
                Password (min 6 characters)
              </label>
              <input
                id="reg-password"
                type="password"
                minLength={6}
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
              <UserPlus size={16} />
              {loading ? "Creating account..." : "Create Account"}
            </button>
          </form>

          <hr className="divider" style={{ margin: "var(--space-6) 0" }} />

          <p style={{ fontSize: "var(--text-sm)", textAlign: "center" }}>
            Already have an account? <Link href="/auth/login">Sign in</Link>
          </p>
        </section>
      </div>
    </main>
  );
}

