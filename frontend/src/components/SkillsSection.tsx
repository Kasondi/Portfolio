import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useLocation } from "react-router-dom";
import { api, type Skill } from "../api";
import { useAsync } from "../hooks";

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Skill cards that turn over like pages: the first time the section scrolls into view,
 * whenever the "Skills" menu link is clicked, and when a card itself is clicked.
 */
export default function SkillsSection() {
  const { data } = useAsync(() => api.skills(), []);
  const location = useLocation();
  const sectionRef = useRef<HTMLElement>(null);
  // 0 = not played yet (cards wait face-down); each increment replays the whole flip.
  const [round, setRound] = useState(() => (reducedMotion() ? 1 : 0));
  const [cardRounds, setCardRounds] = useState<Record<string, number>>({});
  // When opened from the menu, wait for the smooth scroll to finish before flipping.
  const [startDelay, setStartDelay] = useState(0);

  // Replay when the "Skills" menu link is clicked (each click is a new location key).
  useEffect(() => {
    if (location.hash === "#skills") {
      setStartDelay(reducedMotion() ? 0 : 650);
      setRound((r) => r + 1);
    }
  }, [location.key, location.hash]);

  // Play once when the section first scrolls into view.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || round > 0) return;
    if (!("IntersectionObserver" in window)) {
      setRound(1);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStartDelay(0);
          setRound((r) => Math.max(r, 1));
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [data, round]);

  if (!data?.length) return null;

  const groups = data.reduce<Record<string, Skill[]>>((acc, s) => {
    (acc[s.category] ??= []).push(s);
    return acc;
  }, {});

  const flipCard = (category: string) => setCardRounds((c) => ({ ...c, [category]: (c[category] ?? 0) + 1 }));
  const onKey = (e: KeyboardEvent, category: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      flipCard(category);
    }
  };

  return (
    <section id="skills" className="section skills-stage" ref={sectionRef}>
      <div className="container">
        <h2>Skills</h2>
        <div className="skills-grid">
          {Object.entries(groups).map(([category, skills], i) => {
            const own = cardRounds[category] ?? 0;
            return (
              <div
                // Changing the key remounts the card, which restarts its flip animation.
                key={`${category}-${round}-${own}`}
                className={`flip-card ${round > 0 ? "play" : "armed"}`}
                style={{ "--d": own ? "0ms" : `${startDelay + i * 180}ms` } as CSSProperties}
                role="button"
                tabIndex={0}
                aria-label={`${category} skills (click to flip)`}
                onClick={() => flipCard(category)}
                onKeyDown={(e) => onKey(e, category)}
              >
                <div className="card skill-group flip-front">
                  <h3>{category}</h3>
                  <ul>
                    {skills.map((s, j) => (
                      <li key={s.id} style={{ "--i": j } as CSSProperties}>
                        <span>{s.name}</span>
                        {s.level > 0 && (
                          <span className="meter" aria-label={`${s.level} out of 5`}>
                            {[1, 2, 3, 4, 5].map((n) => (
                              <span key={n} className={n <= s.level ? "on" : ""} />
                            ))}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flip-back" aria-hidden="true">
                  <span className="flip-back-label">{category}</span>
                  <span className="flip-back-count">
                    {skills.length} skill{skills.length === 1 ? "" : "s"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
