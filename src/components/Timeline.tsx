"use client";

import { motion } from "framer-motion";
import {
  Clock,
  Compass,
  Hotel,
  MapPin,
  Plane,
  Train,
  Utensils,
} from "lucide-react";
import type { IActivity, IDay } from "@/types/itinerary";

interface TimelineProps {
  itinerary: IDay[];
  currency?: string;
}

function getActivityMeta(type: string) {
  const normalized = type.toLowerCase();
  if (normalized.includes("flight")) {
    return { Icon: Plane, badge: "badge-purple" };
  }
  if (normalized.includes("hotel") || normalized.includes("stay")) {
    return { Icon: Hotel, badge: "badge-teal" };
  }
  if (normalized.includes("restaurant") || normalized.includes("food") || normalized.includes("dining")) {
    return { Icon: Utensils, badge: "badge-amber" };
  }
  if (normalized.includes("transport") || normalized.includes("train")) {
    return { Icon: Train, badge: "badge-purple" };
  }
  return { Icon: Compass, badge: "badge-teal" };
}

export default function Timeline({ itinerary, currency = "USD" }: TimelineProps) {
  if (!Array.isArray(itinerary) || itinerary.length === 0) {
    return (
      <div className="card-glass">
        <p>No itinerary days available for this trip.</p>
      </div>
    );
  }

  return (
    <div className="timeline-root">
      <div className="timeline-track" />

      <ul className="timeline-list">
        {itinerary.map((day, dayIndex) => (
          <motion.li
            key={`${day.day}-${dayIndex}`}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.45, delay: dayIndex * 0.05 }}
            className="timeline-node"
          >
            <span className="timeline-dot" />

            <div className="timeline-card">
              <div className="timeline-day-header">
                <div>
                  <span className="badge badge-purple">Day {day.day}</span>
                  <h4
                    style={{
                      fontSize: "var(--text-xl)",
                      marginTop: "var(--space-2)",
                    }}
                  >
                    {day.title || `Day ${day.day} Exploration`}
                  </h4>
                </div>

                <div className="flex items-center gap-3">
                  {day.date && (
                    <span
                      className="badge badge-teal"
                      style={{ textTransform: "none" }}
                    >
                      {day.date}
                    </span>
                  )}
                  {typeof day.estimatedCost === "number" && (
                    <span className="badge badge-amber">
                      ~{day.estimatedCost} {currency}
                    </span>
                  )}
                </div>
              </div>

              <ul className="activity-list">
                {(day.activities ?? []).map((act: IActivity, actIdx: number) => {
                  const { Icon, badge } = getActivityMeta(act.type || "");
                  return (
                    <li key={actIdx} className="activity-row">
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: "var(--radius-sm)",
                          background: "var(--color-bg-elevated)",
                          border: "1px solid var(--color-border)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "var(--color-teal-400)",
                          flexShrink: 0,
                          marginTop: 2,
                        }}
                      >
                        <Icon size={16} />
                      </div>

                      <div style={{ flex: 1 }}>
                        <div
                          className="flex items-center justify-between gap-2"
                          style={{ flexWrap: "wrap", marginBottom: 4 }}
                        >
                          <strong style={{ color: "var(--color-text-primary)" }}>
                            {act.name}
                          </strong>
                          <div className="flex items-center gap-2">
                            <span className={`badge ${badge}`}>{act.type}</span>
                            {typeof act.estimatedCost === "number" && (
                              <span
                                style={{
                                  fontSize: "var(--text-xs)",
                                  color: "var(--color-teal-300)",
                                  fontWeight: 600,
                                }}
                              >
                                {act.estimatedCost} {currency}
                              </span>
                            )}
                          </div>
                        </div>

                        <p style={{ fontSize: "var(--text-sm)", marginBottom: 6 }}>
                          {act.details}
                        </p>

                        <div
                          className="flex items-center gap-4"
                          style={{
                            fontSize: "var(--text-xs)",
                            color: "var(--color-text-muted)",
                            flexWrap: "wrap",
                          }}
                        >
                          {act.time && (
                            <span className="flex items-center gap-1">
                              <Clock size={12} /> {act.time}
                            </span>
                          )}
                          {act.location && (
                            <span className="flex items-center gap-1">
                              <MapPin size={12} /> {act.location}
                            </span>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
