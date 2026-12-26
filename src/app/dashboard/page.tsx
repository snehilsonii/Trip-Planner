"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Compass,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import Timeline from "@/components/Timeline";
import type { IDay } from "@/types/itinerary";

interface TripRecord {
  id: string;
  destination: string;
  budget: number;
  currency: string;
  startDate: string;
  endDate: string;
  status: string;
  totalEstimatedCost: number | null;
  itinerary: string | null;
  createdAt: string;
}

export default function DashboardPage() {
  const [trips, setTrips] = useState<TripRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  const loadTrips = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/dashboard/trips");
      if (!res.ok) {
        throw new Error("Could not load saved trips.");
      }
      const data = await res.json();
      const fetched: TripRecord[] = data.trips ?? [];
      setTrips(fetched);
      if (fetched.length > 0) {
        setSelectedId((prev) =>
          fetched.some((t) => t.id === prev) ? prev : fetched[0].id
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load trips.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrips();
  }, []);

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/dashboard/trips?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        const nextTrips = trips.filter((t) => t.id !== id);
        setTrips(nextTrips);
        if (selectedId === id) {
          setSelectedId(nextTrips[0]?.id ?? "");
        }
      }
    } catch (err) {
      console.error("Failed to delete trip:", err);
    }
  };

  const selectedTrip = trips.find((t) => t.id === selectedId) ?? trips[0];

  let parsedItinerary: IDay[] = [];
  if (selectedTrip?.itinerary) {
    try {
      const raw = JSON.parse(selectedTrip.itinerary);
      if (Array.isArray(raw)) {
        parsedItinerary = raw;
      }
    } catch {
      parsedItinerary = [];
    }
  }

  return (
    <main className="page-shell">
      <div
        className="orb orb-purple"
        style={{ width: 320, height: 320, top: 0, left: -70 }}
      />
      <div
        className="orb orb-teal"
        style={{ width: 280, height: 280, bottom: 20, right: -60 }}
      />

      <div className="container">
        <div
          className="flex items-center justify-between gap-4"
          style={{ flexWrap: "wrap", marginBottom: "var(--space-8)" }}
        >
          <div>
            <span className="badge badge-teal">Finalized Trips</span>
            <h1
              className="text-gradient"
              style={{
                fontSize: "var(--text-4xl)",
                marginTop: "var(--space-2)",
              }}
            >
              My Travel Dashboard
            </h1>
          </div>

          <Link href="/plan-trip" className="btn btn-primary">
            <Plus size={16} />
            Plan New Trip
          </Link>
        </div>

        {loading ? (
          <div
            className="card-glass flex items-center justify-center gap-3"
            style={{ padding: "var(--space-16)" }}
          >
            <div className="spinner" />
            <span>Loading your finalized itineraries...</span>
          </div>
        ) : error ? (
          <div className="card-glass">
            <p className="form-error">{error}</p>
          </div>
        ) : trips.length === 0 ? (
          <div
            className="card-glass"
            style={{ textAlign: "center", padding: "var(--space-16)" }}
          >
            <div
              className="feature-icon"
              style={{ margin: "0 auto var(--space-4)" }}
            >
              <Compass size={22} />
            </div>
            <h2 style={{ fontSize: "var(--text-2xl)", marginBottom: "var(--space-2)" }}>
              No Finalized Trips Yet
            </h2>
            <p
              style={{
                maxWidth: 460,
                margin: "0 auto var(--space-6)",
                fontSize: "var(--text-sm)",
              }}
            >
              Launch the AI Trip Wizard to research flights, hotels, restaurants,
              and attractions, then approve a draft to see it here.
            </p>
            <Link href="/plan-trip" className="btn btn-primary">
              Create Your First Itinerary
            </Link>
          </div>
        ) : (
          <div className="dashboard-layout">
            {/* Left Sidebar: Saved Trips */}
            <aside className="card-glass">
              <h2
                style={{
                  fontSize: "var(--text-lg)",
                  marginBottom: "var(--space-4)",
                }}
              >
                Saved Trips ({trips.length})
              </h2>

              <div className="trip-list">
                {trips.map((trip) => {
                  const isActive = selectedTrip?.id === trip.id;
                  return (
                    <button
                      key={trip.id}
                      type="button"
                      onClick={() => setSelectedId(trip.id)}
                      className={`trip-selector-card ${
                        isActive ? "trip-selector-active" : ""
                      }`}
                    >
                      <div
                        className="flex items-center justify-between gap-2"
                        style={{ marginBottom: 6 }}
                      >
                        <strong style={{ fontSize: "var(--text-base)" }}>
                          {trip.destination}
                        </strong>
                        <span className="badge badge-teal">{trip.status}</span>
                      </div>
                      <p
                        className="flex items-center gap-2"
                        style={{
                          fontSize: "var(--text-xs)",
                          color: "var(--color-text-secondary)",
                        }}
                      >
                        <Calendar size={12} />
                        {new Date(trip.startDate).toLocaleDateString()} –{" "}
                        {new Date(trip.endDate).toLocaleDateString()}
                      </p>
                      <p
                        className="flex items-center gap-2"
                        style={{
                          fontSize: "var(--text-xs)",
                          color: "var(--color-text-muted)",
                          marginTop: 4,
                        }}
                      >
                        <Wallet size={12} />
                        Budget: {trip.budget} {trip.currency}
                      </p>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Pane: Selected Trip Timeline */}
            {selectedTrip && (
              <section className="flex-col gap-6">
                <div className="card-glass">
                  <div
                    className="flex items-center justify-between gap-4"
                    style={{ flexWrap: "wrap" }}
                  >
                    <div>
                      <span className="badge badge-purple">Itinerary Overview</span>
                      <h2
                        style={{
                          fontSize: "var(--text-3xl)",
                          marginTop: "var(--space-2)",
                        }}
                      >
                        {selectedTrip.destination}
                      </h2>
                      <p style={{ fontSize: "var(--text-sm)" }}>
                        {new Date(selectedTrip.startDate).toLocaleDateString()} –{" "}
                        {new Date(selectedTrip.endDate).toLocaleDateString()} ·
                        Target Budget: {selectedTrip.budget} {selectedTrip.currency}
                        {typeof selectedTrip.totalEstimatedCost === "number"
                          ? ` · Estimated Total: ${selectedTrip.totalEstimatedCost} ${selectedTrip.currency}`
                          : ""}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(selectedTrip.id)}
                      className="btn btn-danger btn-sm"
                    >
                      <Trash2 size={14} />
                      Delete Trip
                    </button>
                  </div>
                </div>

                <Timeline
                  itinerary={parsedItinerary}
                  currency={selectedTrip.currency}
                />
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
