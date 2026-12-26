"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Compass, LayoutDashboard, LogIn, LogOut, Sparkles } from "lucide-react";

export default function Navbar() {
  const pathname = usePathname();
  const { data: session } = useSession();

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link href="/" className="brand-link">
          <span className="brand-icon">
            <Compass size={20} />
          </span>
          <span>
            Trip<span className="text-gradient">Planner</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <Link
            href="/plan-trip"
            className={`nav-link ${pathname === "/plan-trip" ? "nav-link-active" : ""}`}
          >
            <Sparkles size={16} />
            Plan Trip
          </Link>
          <Link
            href="/dashboard"
            className={`nav-link ${pathname === "/dashboard" ? "nav-link-active" : ""}`}
          >
            <LayoutDashboard size={16} />
            My Trips
          </Link>

          {session?.user ? (
            <div className="flex items-center gap-3">
              <span className="badge badge-teal">
                {session.user.name || session.user.email}
              </span>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
                className="btn btn-ghost btn-sm"
              >
                <LogOut size={15} />
                Sign Out
              </button>
            </div>
          ) : (
            <Link
              href="/auth/login"
              className={`nav-link ${pathname?.startsWith("/auth") ? "nav-link-active" : ""}`}
            >
              <LogIn size={16} />
              Sign In
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

