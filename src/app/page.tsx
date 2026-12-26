"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  CalendarRange,
  Compass,
  Hotel,
  LayoutDashboard,
  Plane,
  ShieldCheck,
  Sparkles,
  Utensils,
} from "lucide-react";

const highlights = [
  {
    icon: Plane,
    badge: "Parallel Research",
    badgeClass: "badge-purple",
    title: "4 Specialist Agents in Sync",
    description:
      "Flights, hotels, dining, and landmark agents gather live web intelligence in parallel before synthesizing your route.",
  },
  {
    icon: ShieldCheck,
    badge: "Human-in-the-Loop",
    badgeClass: "badge-teal",
    title: "Review & Refine Instantly",
    description:
      "Pause at the draft stage, inspect every day and cost estimate, and request tailored revisions before finalizing.",
  },
  {
    icon: CalendarRange,
    badge: "Saved Timelines",
    badgeClass: "badge-purple",
    title: "Interactive Trip Dashboard",
    description:
      "Approved itineraries are persisted to your local SQLite database and rendered as animated day-by-day timelines.",
  },
];

export default function HomePage() {
  return (
    <main className="page-shell">
      <div
        className="orb orb-purple"
        style={{ width: 380, height: 380, top: -60, left: -80 }}
      />
      <div
        className="orb orb-teal"
        style={{ width: 340, height: 340, bottom: 40, right: -80 }}
      />

      <div className="container">
        <motion.section
          className="hero-section"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <span className="badge badge-purple">
            <Sparkles size={13} />
            Powered by LangGraph &amp; Gemini 2.5 Flash
          </span>

          <h1 className="hero-title">
            Design Your Next Journey with{" "}
            <span className="text-gradient">Autonomous Travel Agents</span>
          </h1>

          <p className="hero-subtitle">
            Enter your route, dates, and travel style. Four specialized research
            agents explore flights, stays, restaurants, and experiences in
            parallel—crafting a personalized itinerary you can review and save.
          </p>

          <div className="hero-actions">
            <Link href="/plan-trip" className="btn btn-primary btn-lg">
              <Compass size={18} />
              Start Planning Now
              <ArrowRight size={18} />
            </Link>
            <Link href="/dashboard" className="btn btn-secondary btn-lg">
              <LayoutDashboard size={18} />
              View Saved Trips
            </Link>
          </div>
        </motion.section>

        <section className="card-glass" style={{ marginBottom: "var(--space-10)" }}>
          <div
            className="flex items-center justify-between"
            style={{ flexWrap: "wrap", gap: "var(--space-4)" }}
          >
            <div className="flex items-center gap-3">
              <div className="brand-icon">
                <Bot size={18} />
              </div>
              <div>
                <h2 style={{ fontSize: "var(--text-lg)" }}>
                  Deterministic Multi-Agent Pipeline
                </h2>
                <p style={{ fontSize: "var(--text-sm)" }}>
                  Live Tavily search with automatic Gemini fallback and single-pass itinerary synthesis.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
              <span className="badge badge-purple">
                <Plane size={12} /> Flights
              </span>
              <span className="badge badge-teal">
                <Hotel size={12} /> Hotels
              </span>
              <span className="badge badge-purple">
                <Utensils size={12} /> Dining
              </span>
              <span className="badge badge-teal">
                <Compass size={12} /> Attractions
              </span>
            </div>
          </div>
        </section>

        <section className="feature-grid">
          {highlights.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.article
                key={item.title}
                className="card"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 * (idx + 1) }}
              >
                <div className="feature-icon">
                  <Icon size={22} />
                </div>
                <span className={`badge ${item.badgeClass}`}>{item.badge}</span>
                <h3
                  style={{
                    fontSize: "var(--text-xl)",
                    marginTop: "var(--space-3)",
                    marginBottom: "var(--space-2)",
                  }}
                >
                  {item.title}
                </h3>
                <p style={{ fontSize: "var(--text-sm)" }}>{item.description}</p>
              </motion.article>
            );
          })}
        </section>
      </div>
    </main>
  );
}
