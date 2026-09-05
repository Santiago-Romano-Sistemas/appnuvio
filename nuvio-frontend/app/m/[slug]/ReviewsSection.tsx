"use client";

import { useState, useEffect, useCallback } from "react";
import type { CSSProperties } from "react";
import { useTranslation } from "@/context/LanguageContext";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";

type Review = {
  id: number;
  author: string;
  rating: number;
  text: string;
  createdAt: string;
};

// ── SVG Star con clipPath pixel-perfect ──────────────────────────────────────
const STAR_PATH =
  "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z";

function SvgStar({
  fill,
  uid,
  starColor = "#FBBF24",
  emptyColor = "#1E293B",
}: {
  fill: "full" | "half" | "empty";
  uid: string;
  starColor?: string;
  emptyColor?: string;
}) {
  const clipW = fill === "full" ? 24 : fill === "half" ? 12 : 0;
  return (
    <svg viewBox="0 0 24 24" style={{ width: "1em", height: "1em", display: "block", flexShrink: 0 }}>
      <defs>
        <clipPath id={uid}>
          <rect x="0" y="0" width={clipW} height="24" />
        </clipPath>
      </defs>
      <path fill={emptyColor} d={STAR_PATH} />
      <path fill={starColor} d={STAR_PATH} clipPath={`url(#${uid})`} />
    </svg>
  );
}

function StarRow({
  rating,
  size = 14,
  uid,
  starColor,
  emptyColor,
}: {
  rating: number;
  size?: number;
  uid: string;
  starColor?: string;
  emptyColor?: string;
}) {
  return (
    <span style={{ display: "inline-flex", gap: 2, fontSize: size }}>
      {[1, 2, 3, 4, 5].map((s) => (
        <SvgStar
          key={s}
          uid={`${uid}x${s}`}
          fill={rating >= s ? "full" : rating >= s - 0.5 ? "half" : "empty"}
          starColor={starColor}
          emptyColor={emptyColor}
        />
      ))}
    </span>
  );
}

// ── StarPicker interactivo ────────────────────────────────────────────────────
const LABEL_KEYS: Record<number, string> = {
  0.5: "reviews.rating_very_bad",      1: "reviews.rating_bad",         1.5: "reviews.rating_regular_minus",
  2: "reviews.rating_regular",         2.5: "reviews.rating_acceptable",  3: "reviews.rating_good",
  3.5: "reviews.rating_very_good",     4: "reviews.rating_excellent",    4.5: "reviews.rating_outstanding",
  5: "reviews.rating_perfect",
};

function StarPicker({
  value,
  onChange,
  uid,
  starColor,
  emptyColor,
}: {
  value: number;
  onChange: (v: number) => void;
  uid: string;
  starColor?: string;
  emptyColor?: string;
}) {
  const { t } = useTranslation();
  const [hovered, setHovered] = useState<number | null>(null);
  const display = hovered ?? value;

  return (
    <div>
      <div style={{ display: "flex", gap: 6 }} onMouseLeave={() => setHovered(null)}>
        {[1, 2, 3, 4, 5].map((s) => (
          <span
            key={s}
            style={{
              position: "relative", cursor: "pointer",
              fontSize: 34, lineHeight: "1",
              display: "inline-block", width: "1em", height: "1em",
            }}
          >
            <SvgStar
              uid={`${uid}x${s}`}
              fill={display >= s ? "full" : display >= s - 0.5 ? "half" : "empty"}
              starColor={starColor}
              emptyColor={emptyColor}
            />
            <span
              style={{ position: "absolute", top: 0, left: 0, bottom: 0, width: "50%", zIndex: 10 }}
              onMouseEnter={() => setHovered(s - 0.5)}
              onClick={() => onChange(s - 0.5)}
            />
            <span
              style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: "50%", zIndex: 10 }}
              onMouseEnter={() => setHovered(s)}
              onClick={() => onChange(s)}
            />
          </span>
        ))}
      </div>
      {display > 0 && (
        <p style={{ fontSize: 12, color: starColor, fontWeight: 600, marginTop: 5, opacity: 0.9 }}>
          {t(LABEL_KEYS[display])}
        </p>
      )}
    </div>
  );
}

function getInitials(name: string) {
  return name.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
}

// ── Componente principal ──────────────────────────────────────────────────────
export default function ReviewsSection({
  slug,
  primaryColor,
  cardColor,
  theme = "dark",
}: {
  slug: string;
  primaryColor?: string | null;
  cardColor?: string | null;
  theme?: "dark" | "light" | "warm";
}) {
  const { t } = useTranslation();
  const storageKey = `nuvio_reviewed_${slug}`;

  const [reviews, setReviews]     = useState<Review[]>([]);
  const [average, setAverage]     = useState<number | null>(null);
  const [count, setCount]         = useState(0);
  const [loading, setLoading]     = useState(true);
  const [showForm, setShowForm]   = useState(false);
  const [myReviewId, setMyReviewId] = useState<number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed === "object" && parsed.id) {
        setMyReviewId(Number(parsed.id));
      }
    } catch {}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);
  const submitted = myReviewId !== null;
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [author, setAuthor] = useState("");
  const [rating, setRating] = useState(0);
  const [text, setText]     = useState("");

  // Edit state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editRating, setEditRating] = useState(0);
  const [editText, setEditText]   = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Delete confirm
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isDark = theme === "dark" || (theme === "warm" && !cardColor);
  const accent = primaryColor || (isDark ? "#3B82F6" : "#2563EB");

  // Luminosity helper para decidir contraste sobre un color de fondo.
  const luminosity = (hex: string) => {
    const h = hex.replace("#", "");
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return 128;
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return (r * 299 + g * 587 + b * 114) / 1000;
  };
  const accentLum = luminosity(accent);
  const accentIsLight = accentLum >= 180;
  // Cuando el accent es muy claro, usamos negro para texto sobre accent (botón)
  // y un color oscuro de marca para texto que debe leerse sobre el sectionBg (link "Nuvio").
  const onAccentText = accentIsLight ? "#0B1220" : "#FFFFFF";
  const accentReadable = accentIsLight ? (isDark ? "#93C5FD" : "#4F46E5") : accent;

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/reviews/${slug}`);
      if (!res.ok) return;
      const data = await res.json();
      setReviews(data.reviews ?? []);
      setAverage(data.average);
      setCount(data.count ?? 0);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
    // Hidratar myReviewId desde backend si localStorage tiene formato viejo o está limpio
    if (myReviewId === null) {
      fetch(`${API_BASE}/api/reviews/${slug}/mine`)
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data?.id) {
            setMyReviewId(data.id);
            localStorage.setItem(storageKey, JSON.stringify({ id: data.id }));
          }
        })
        .catch(() => {});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  async function handleSubmit() {
    if (!author.trim()) { setFormError(t("reviews.error_name")); return; }
    if (rating === 0)   { setFormError(t("reviews.error_rating")); return; }
    if (!text.trim())   { setFormError(t("reviews.error_text")); return; }
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/reviews/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ author: author.trim(), rating, text: text.trim() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || t("reviews.error_publish"));
      }
      const created: Review = await res.json();
      setMyReviewId(created.id);
      localStorage.setItem(storageKey, JSON.stringify({ id: created.id }));
      setShowForm(false);
      load();
    } catch (e: any) {
      setFormError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(r: Review) {
    setEditingId(r.id);
    setEditRating(r.rating);
    setEditText(r.text);
    setEditError(null);
  }

  async function handleEdit() {
    if (editRating === 0) { setEditError(t("reviews.error_rating")); return; }
    if (!editText.trim()) { setEditError(t("reviews.error_text")); return; }
    setEditError(null);
    setEditSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/reviews/${slug}/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: editRating, text: editText.trim() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || t("reviews.error_edit"));
      }
      setEditingId(null);
      load();
    } catch (e: any) {
      setEditError(e.message);
    } finally {
      setEditSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`${API_BASE}/api/reviews/${slug}/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || t("reviews.error_delete"));
      }
      setMyReviewId(null);
      localStorage.removeItem(storageKey);
      setConfirmDeleteId(null);
      load();
    } catch (e: any) {
      setDeleteError(e.message);
    } finally {
      setDeleting(false);
    }
  }

  // ── Design tokens ─────────────────────────────────────────────────────────
  const D = isDark
    ? {
        sectionBg:     "linear-gradient(180deg, #020617 0%, #0B1220 50%, #020617 100%)",
        sectionBorder: "#162032",
        cardBg:        "#0C1A30",
        surfaceBg:     "#091525",
        textPrimary:   "#E0E7FF",
        textSecondary: "#A5B4FC",
        starColor:     "#FBBF24",
        emptyStarColor:"#1E3A5F",
        border:        "#162032",
        inputBg:       "#091525",
        inputBorder:   "#1E3A5F",
        divider:       "#162032",
        reviewText:    "#CBD5E1",
        cardShadow:    "0 2px 12px rgba(0,0,0,0.4)",
        avatarBg:      `${accent}1A`,
        avatarBorder:  `${accent}33`,
        myBadgeBg:     "rgba(99,102,241,0.12)",
        myBadgeBorder: "rgba(99,102,241,0.3)",
        myBadgeColor:  "#A5B4FC",
        dangerColor:   "#F87171",
        dangerBg:      "rgba(248,113,113,0.1)",
        dangerBorder:  "rgba(248,113,113,0.25)",
      }
    : {
        sectionBg:     "linear-gradient(180deg, #FFFFFF 0%, #EEF2FF 100%)",
        sectionBorder: "#DDE3FF",
        cardBg:        "#F5F7FF",
        surfaceBg:     "#EAEEFF",
        textPrimary:   "#0B1220",
        textSecondary: "#475569",
        starColor:     "#D97706",
        emptyStarColor:"#C7D2FE",
        border:        "#DDE3FF",
        inputBg:       "#EAEEFF",
        inputBorder:   "#C7D2FE",
        divider:       "#DDE3FF",
        reviewText:    "#374151",
        cardShadow:    "0 1px 3px rgba(11,18,32,0.04), 0 6px 20px rgba(79,70,229,0.06)",
        avatarBg:      `${accent}12`,
        avatarBorder:  `${accent}28`,
        myBadgeBg:     "rgba(79,70,229,0.08)",
        myBadgeBorder: "rgba(79,70,229,0.2)",
        myBadgeColor:  "#4F46E5",
        dangerColor:   "#DC2626",
        dangerBg:      "rgba(220,38,38,0.06)",
        dangerBorder:  "rgba(220,38,38,0.2)",
      };

  const cardStyle: CSSProperties = {
    borderRadius: 14,
    background: D.cardBg,
    border: `1px solid ${D.border}`,
    boxShadow: D.cardShadow,
  };

  const inputStyle: CSSProperties = {
    width: "100%", padding: "10px 14px", borderRadius: 10, fontSize: 14,
    background: D.inputBg, border: `1px solid ${D.inputBorder}`,
    color: D.textPrimary, outline: "none", boxSizing: "border-box",
  };

  return (
    <section
      style={{
        marginTop: 32, borderRadius: 20, overflow: "hidden",
        background: D.sectionBg, color: D.textPrimary,
        border: `1px solid ${D.sectionBorder}`,
      }}
    >
      {/* ── Header ── */}
      <div style={{ padding: "22px 20px 18px", borderBottom: `1px solid ${D.divider}` }}>
        <p style={{ fontSize: 10, letterSpacing: "0.14em", textTransform: "uppercase", color: D.textSecondary, marginBottom: 14, fontWeight: 700 }}>
          {t("reviews.section_title")}
        </p>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontSize: 30, fontWeight: 800, lineHeight: 1, color: D.textPrimary }}>{count}</span>
            <span style={{ fontSize: 13, color: D.textSecondary, fontWeight: 500 }}>
              {count === 1 ? t("reviews.review_singular") : t("reviews.review_plural")}
            </span>
          </div>
          {average !== null && count > 0 && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
              <span style={{ fontSize: 46, fontWeight: 900, color: D.starColor, lineHeight: 1, letterSpacing: "-0.02em" }}>
                {average % 1 === 0 ? average : average.toFixed(1)}
              </span>
              <StarRow rating={average} size={17} uid="ravg" starColor={D.starColor} emptyColor={D.emptyStarColor} />
            </div>
          )}
        </div>
      </div>

      {/* ── Lista de reseñas ── */}
      <div style={{ padding: "14px 12px 6px", display: "flex", flexDirection: "column", gap: 10 }}>
        {loading ? (
          <p style={{ textAlign: "center", padding: "28px 0", fontSize: 14, color: D.textSecondary }}>
            {t("reviews.loading")}
          </p>
        ) : reviews.length === 0 ? (
          <p style={{ textAlign: "center", padding: "36px 0", fontSize: 14, color: D.textSecondary }}>
            {t("reviews.empty")}
          </p>
        ) : (
          reviews.map((r) => {
            const isOwn = r.id === myReviewId;
            const isEditing = editingId === r.id;
            const isConfirmDelete = confirmDeleteId === r.id;

            return (
              <div key={r.id} style={{ ...cardStyle, padding: "14px 16px", outline: isOwn ? `1.5px solid ${D.myBadgeBorder}` : undefined }}>
                {/* Confirm delete overlay */}
                {isConfirmDelete && (
                  <div
                    style={{
                      borderRadius: 10, padding: "14px 16px", marginBottom: 12,
                      background: D.dangerBg, border: `1px solid ${D.dangerBorder}`,
                      display: "flex", flexDirection: "column", gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                      <p style={{ fontSize: 13, color: D.dangerColor, fontWeight: 600 }}>
                        {t("reviews.delete_confirm_title")}
                      </p>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          onClick={() => { setConfirmDeleteId(null); setDeleteError(null); }}
                          style={{ fontSize: 12, padding: "5px 12px", borderRadius: 8, border: `1px solid ${D.border}`, background: D.inputBg, color: D.textSecondary, cursor: "pointer" }}
                        >
                          {t("common.cancel")}
                        </button>
                        <button
                          onClick={() => handleDelete(r.id)}
                          disabled={deleting}
                          style={{ fontSize: 12, padding: "5px 12px", borderRadius: 8, border: "none", background: D.dangerColor, color: "#fff", cursor: deleting ? "not-allowed" : "pointer", opacity: deleting ? 0.6 : 1 }}
                        >
                          {deleting ? t("reviews.deleting") : t("reviews.delete")}
                        </button>
                      </div>
                    </div>
                    {deleteError && (
                      <p style={{ fontSize: 12, color: D.dangerColor, fontWeight: 500 }}>{deleteError}</p>
                    )}
                  </div>
                )}

                <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                  {/* Avatar iniciales */}
                  <div
                    style={{
                      width: 38, height: 38, borderRadius: "50%", flexShrink: 0,
                      background: D.avatarBg, border: `1.5px solid ${D.avatarBorder}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 12, fontWeight: 800, color: accent, letterSpacing: "0.04em",
                    }}
                  >
                    {getInitials(r.author)}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginBottom: 7 }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: 14, fontWeight: 700, color: D.textPrimary }}>{r.author}</span>
                          {isOwn && (
                            <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 20, background: D.myBadgeBg, border: `1px solid ${D.myBadgeBorder}`, color: D.myBadgeColor }}>
                              {t("reviews.your_review")}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: D.textSecondary, marginTop: 2 }}>
                          {new Date(r.createdAt).toLocaleDateString("es-AR", { year: "numeric", month: "short", day: "numeric" })}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 20, background: isDark ? "rgba(251,191,36,0.1)" : "rgba(217,119,6,0.1)", color: D.starColor, border: `1px solid ${isDark ? "rgba(251,191,36,0.2)" : "rgba(217,119,6,0.2)"}` }}>
                          ★ {r.rating % 1 === 0 ? r.rating : r.rating.toFixed(1)}/5
                        </span>
                        {isOwn && !isEditing && (
                          <>
                            <button
                              onClick={() => startEdit(r)}
                              title={t("reviews.edit")}
                              style={{ background: "none", border: "none", cursor: "pointer", fontSize: 15, padding: "2px 4px", opacity: 0.7, color: D.textSecondary }}
                            >
                              ✏️
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(r.id)}
                              title={t("reviews.delete")}
                              style={{ background: "none", border: "none", cursor: "pointer", fontSize: 15, padding: "2px 4px", opacity: 0.7, color: D.dangerColor }}
                            >
                              🗑️
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {isEditing ? (
                      /* Edit inline form */
                      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 6 }}>
                        <StarPicker
                          value={editRating}
                          onChange={setEditRating}
                          uid="redit"
                          starColor={D.starColor}
                          emptyColor={D.emptyStarColor}
                        />
                        <textarea
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          maxLength={1000}
                          rows={3}
                          style={{ ...inputStyle, resize: "none", fontFamily: "inherit" }}
                        />
                        {editError && (
                          <p style={{ fontSize: 12, color: D.dangerColor, fontWeight: 500 }}>{editError}</p>
                        )}
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            onClick={() => setEditingId(null)}
                            style={{ flex: 1, padding: "9px 0", borderRadius: 10, fontSize: 13, fontWeight: 600, background: D.inputBg, border: `1px solid ${D.border}`, color: D.textSecondary, cursor: "pointer" }}
                          >
                            {t("common.cancel")}
                          </button>
                          <button
                            onClick={handleEdit}
                            disabled={editSubmitting}
                            style={{ flex: 2, padding: "9px 0", borderRadius: 10, fontSize: 13, fontWeight: 700, background: accent, color: "#fff", border: "none", cursor: editSubmitting ? "not-allowed" : "pointer", opacity: editSubmitting ? 0.6 : 1 }}
                          >
                            {editSubmitting ? t("common.saving") : t("reviews.save_changes")}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <StarRow rating={r.rating} size={12} uid={`rr${r.id}`} starColor={D.starColor} emptyColor={D.emptyStarColor} />
                        <p style={{ fontSize: 13, lineHeight: 1.7, color: D.reviewText, marginTop: 9 }}>
                          {r.text}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ── CTA / Formulario ── */}
      <div style={{ padding: "10px 12px 16px" }}>
        {submitted ? (
          <div
            style={{
              borderRadius: 14, padding: "14px 18px", textAlign: "center",
              background: isDark ? "rgba(16,185,129,0.08)" : "rgba(16,185,129,0.06)",
              border: "1px solid rgba(16,185,129,0.2)",
            }}
          >
            <p style={{ color: "#10B981", fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
              {t("reviews.thanks")}
            </p>
            <p style={{ fontSize: 12, color: D.textSecondary }}>
              {t("reviews.thanks_hint")}
            </p>
          </div>
        ) : !showForm ? (
          <button
            onClick={() => setShowForm(true)}
            onMouseOver={(e) => (e.currentTarget.style.filter = "brightness(0.88)")}
            onMouseOut={(e)  => (e.currentTarget.style.filter = "brightness(1)")}
            style={{
              width: "100%", padding: "13px 0", borderRadius: 14,
              fontWeight: 700, fontSize: 14, cursor: "pointer",
              background: accent, color: onAccentText, border: "none",
              letterSpacing: "0.03em",
              boxShadow: isDark ? `0 4px 20px ${accent}33` : `0 4px 16px ${accent}28`,
            }}
          >
            + {t("reviews.write_review")}
          </button>
        ) : (
          <div
            style={{
              ...cardStyle, background: D.surfaceBg, padding: 20,
              display: "flex", flexDirection: "column", gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <p style={{ fontWeight: 700, fontSize: 15, color: D.textPrimary }}>{t("reviews.new_review")}</p>
              <button
                onClick={() => setShowForm(false)}
                style={{ fontSize: 12, color: D.textSecondary, background: "none", border: "none", cursor: "pointer", padding: 0 }}
              >
                ✕ {t("reviews.cancel_action")}
              </button>
            </div>

            <StarPicker
              value={rating}
              onChange={setRating}
              uid="rpick"
              starColor={D.starColor}
              emptyColor={D.emptyStarColor}
            />

            <input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder={t("reviews.name_placeholder")}
              maxLength={100}
              style={inputStyle}
            />

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("reviews.text_placeholder")}
              maxLength={1000}
              rows={3}
              style={{ ...inputStyle, resize: "none", fontFamily: "inherit" }}
            />

            {formError && (
              <p style={{ fontSize: 12, color: "#F87171", fontWeight: 500 }}>{formError}</p>
            )}

            <button
              onClick={handleSubmit}
              disabled={submitting}
              onMouseOver={(e) => !submitting && (e.currentTarget.style.filter = "brightness(0.88)")}
              onMouseOut={(e)  => (e.currentTarget.style.filter = "brightness(1)")}
              style={{
                width: "100%", padding: "12px 0", borderRadius: 12,
                fontWeight: 700, fontSize: 14,
                cursor: submitting ? "not-allowed" : "pointer",
                background: accent, color: onAccentText, border: "none",
                opacity: submitting ? 0.55 : 1,
                boxShadow: submitting ? "none" : (isDark ? `0 4px 16px ${accent}33` : `0 4px 12px ${accent}28`),
              }}
            >
              {submitting ? t("reviews.publishing") : t("reviews.publish")}
            </button>

            <p style={{ fontSize: 11, textAlign: "center", color: D.textSecondary }}>
              {t("reviews.one_per_device")}
            </p>
          </div>
        )}
      </div>

      {/* ── Powered by Nuvio ── */}
      <div
        style={{
          padding: "10px 16px 13px", textAlign: "center", fontSize: 11,
          color: D.textSecondary, borderTop: `1px solid ${D.divider}`, letterSpacing: "0.02em",
        }}
      >
        {t("reviews.powered_by")}{" "}
        <a
          href="https://nuviostudio.com/"
          target="_blank"
          rel="noreferrer"
          style={{ color: accentReadable, textDecoration: "underline", fontWeight: 700 }}
        >
          Nuvio
        </a>
      </div>
    </section>
  );
}
