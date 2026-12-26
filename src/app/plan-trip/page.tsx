"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  MapPin,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import ThinkingAgentUI, {
  type TripPlanPayload,
} from "@/components/ThinkingAgentUI";

const PRESET_PREFERENCES = [
  "Cultural Landmarks",
  "Local Street Food",
  "Boutique Hotels",
  "Museums & Art",
  "Nightlife",
  "Nature & Parks",
  "Vegetarian Friendly",
  "Relaxed Pace",
];

export default function PlanTripPage() {
  const [step, setStep] = useState<number>(1);
  const [origin, setOrigin] = useState<string>("");
  const [destination, setDestination] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  useEffect(() => {
    const start = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 4 * 24 * 60 * 60 * 1000);
    setStartDate(start.toISOString().slice(0, 10));
    setEndDate(end.toISOString().slice(0, 10));
  }, []);
  const [budget, setBudget] = useState<string>("2500");
  const [currency, setCurrency] = useState<string>("USD");
  const [selectedTags, setSelectedTags] = useState<string[]>([
    "Cultural Landmarks",
    "Local Street Food",
  ]);
  const [customNotes, setCustomNotes] = useState<string>("");
  const [formError, setFormError] = useState<string>("");

  const [activeRequest, setActiveRequest] = useState<TripPlanPayload | null>(null);
  const [runKey, setRunKey] = useState<number>(0);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const goToStep2 = () => {
    if (!origin.trim() || !destination.trim()) {
      setFormError("Please enter both your origin city and destination.");
      return;
    }
    setFormError("");
    setStep(2);
  };

  const goToStep3 = () => {
    if (!startDate || !endDate) {
      setFormError("Please select both a departure and return date.");
      return;
    }
    if (new Date(endDate) < new Date(startDate)) {
      setFormError("End date must be on or after your start date.");
      return;
    }
    if (!budget || Number(budget) <= 0) {
      setFormError("Please enter a valid positive budget.");
      return;
    }
    setFormError("");
    setStep(3);
  };

  const handleLaunchAgents = () => {
    setFormError("");
    const combinedPrefs = [
      ...selectedTags,
      ...(customNotes.trim() ? [customNotes.trim()] : []),
    ].join(", ");

    setActiveRequest({
      origin: origin.trim(),
      destination: destination.trim(),
      startDate,
      endDate,
      budget: Number(budget),
      currency,
      preferences: combinedPrefs || "Balanced sightseeing and dining",
    });
    setRunKey((prev) => prev + 1);
  };

  const handleReset = () => {
    setActiveRequest(null);
    setRunKey(0);
    setStep(1);
  };

  const progressPercent = step === 1 ? 33 : step === 2 ? 66 : 100;

  return (
    <main className="page-shell">
      <div
        className="orb orb-purple"
        style={{ width: 320, height: 320, top: 20, right: -60 }}
      />
      <div
        className="orb orb-teal"
        style={{ width: 280, height: 280, bottom: 80, left: -70 }}
      />

      <div className="container-md">
        <div style={{ textAlign: "center", marginBottom: "var(--space-8)" }}>
          <span className="badge badge-purple">
            <Sparkles size={13} /> AI Itinerary Builder
          </span>
          <h1
            className="text-gradient"
            style={{
              fontSize: "var(--text-4xl)",
              marginTop: "var(--space-3)",
              marginBottom: "var(--space-2)",
            }}
          >
            Plan Your Custom Trip
          </h1>
          <p style={{ fontSize: "var(--text-base)" }}>
            Complete the 3-step brief and watch our multi-agent system research
            and assemble your itinerary live.
          </p>
        </div>

        {/* Stepper Header */}
        <div className="stepper">
          <div
            className={`step-pill ${
              step === 1 ? "step-pill-active" : step > 1 ? "step-pill-done" : ""
            }`}
          >
            <span className="step-num">1</span>
            <span>Locations</span>
          </div>
          <div
            className={`step-pill ${
              step === 2 ? "step-pill-active" : step > 2 ? "step-pill-done" : ""
            }`}
          >
            <span className="step-num">2</span>
            <span>Budget &amp; Dates</span>
          </div>
          <div className={`step-pill ${step === 3 ? "step-pill-active" : ""}`}>
            <span className="step-num">3</span>
            <span>Preferences</span>
          </div>
        </div>

        <div className="progress-bar" style={{ marginBottom: "var(--space-6)" }}>
          <div
            className="progress-bar-fill"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Wizard Form Card */}
        <section className="card-glass" style={{ marginBottom: "var(--space-8)" }}>
          {step === 1 && (
            <div className="flex-col gap-6 animate-fade-in">
              <div className="flex items-center gap-3">
                <MapPin size={20} color="var(--color-teal-400)" />
                <h2 style={{ fontSize: "var(--text-2xl)" }}>
                  Where are you traveling?
                </h2>
              </div>

              <div className="grid grid-2 gap-4">
                <div className="form-group">
                  <label className="form-label" htmlFor="origin">
                    Origin City or Airport
                  </label>
                  <input
                    id="origin"
                    type="text"
                    placeholder="New York (JFK)"
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="destination">
                    Destination City
                  </label>
                  <input
                    id="destination"
                    type="text"
                    placeholder="Tokyo, Japan"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                  />
                </div>
              </div>

              {formError && <p className="form-error">{formError}</p>}

              <div className="flex justify-between items-center">
                <span className="form-hint">
                  Step 1 of 3 · Flight &amp; hotel agents use these coordinates
                </span>
                <button
                  type="button"
                  onClick={goToStep2}
                  className="btn btn-primary"
                >
                  Continue
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="flex-col gap-6 animate-fade-in">
              <div className="flex items-center gap-3">
                <Calendar size={20} color="var(--color-teal-400)" />
                <h2 style={{ fontSize: "var(--text-2xl)" }}>
                  Dates &amp; Total Budget
                </h2>
              </div>

              <div className="grid grid-2 gap-4">
                <div className="form-group">
                  <label className="form-label" htmlFor="startDate">
                    Start Date
                  </label>
                  <input
                    id="startDate"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="endDate">
                    End Date
                  </label>
                  <input
                    id="endDate"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="budget">
                    Target Budget
                  </label>
                  <input
                    id="budget"
                    type="number"
                    min={100}
                    step={50}
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="currency">
                    Currency
                  </label>
                  <select
                    id="currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="JPY">JPY (¥)</option>
                  </select>
                </div>
              </div>

              {formError && <p className="form-error">{formError}</p>}

              <div className="flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => {
                    setFormError("");
                    setStep(1);
                  }}
                  className="btn btn-secondary"
                >
                  <ArrowLeft size={16} />
                  Back
                </button>
                <button
                  type="button"
                  onClick={goToStep3}
                  className="btn btn-primary"
                >
                  Continue
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="flex-col gap-6 animate-fade-in">
              <div className="flex items-center gap-3">
                <SlidersHorizontal size={20} color="var(--color-teal-400)" />
                <h2 style={{ fontSize: "var(--text-2xl)" }}>
                  Travel Style &amp; Preferences
                </h2>
              </div>

              <div className="form-group">
                <span className="form-label">Select Interests</span>
                <div className="chip-group">
                  {PRESET_PREFERENCES.map((tag) => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`chip ${active ? "chip-active" : ""}`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="customNotes">
                  Additional Notes (dietary needs, mobility, must-see spots)
                </label>
                <textarea
                  id="customNotes"
                  rows={3}
                  placeholder="Prefer walkable neighborhoods near transit and quiet boutique stays..."
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                />
              </div>

              {formError && <p className="form-error">{formError}</p>}

              <div className="flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => {
                    setFormError("");
                    setStep(2);
                  }}
                  className="btn btn-secondary"
                >
                  <ArrowLeft size={16} />
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleLaunchAgents}
                  className="btn btn-primary"
                >
                  <Sparkles size={16} />
                  Generate AI Itinerary
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Live Agent Console & Human Review */}
        <ThinkingAgentUI
          request={activeRequest}
          runKey={runKey}
          onReset={handleReset}
        />
      </div>
    </main>
  );
}
