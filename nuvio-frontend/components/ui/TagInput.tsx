"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useTranslation } from "@/context/LanguageContext";

export function TagInput({
  value,
  onChange,
  suggestions = [],
  placeholder,
  maxTags = 20,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  suggestions?: string[];
  placeholder?: string;
  maxTags?: number;
}) {
  const { t } = useTranslation();
  const resolvedPlaceholder = placeholder ?? t("taginput.default_placeholder");
  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dropdownIdx, setDropdownIdx] = useState(0);

  const normalized = input.trim().toLowerCase();

  const filtered = suggestions.filter(
    (s) =>
      s.toLowerCase().includes(normalized) &&
      !value.includes(s)
  );
  const showCreate = normalized.length > 0 && !suggestions.some((s) => s.toLowerCase() === normalized) && !value.includes(normalized);
  const dropdownItems = [
    ...filtered,
    ...(showCreate ? [`__create__:${input.trim()}`] : []),
  ];
  const showDropdown = focused && (filtered.length > 0 || showCreate);

  useEffect(() => { setDropdownIdx(0); }, [input]);

  function addTag(tag: string) {
    const t = tag.trim();
    if (!t || value.includes(t) || value.length >= maxTags) return;
    onChange([...value, t]);
    setInput("");
    inputRef.current?.focus();
  }

  function removeTag(tag: string) {
    onChange(value.filter((v) => v !== tag));
  }

  function handleKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (showDropdown && dropdownItems[dropdownIdx]) {
        const item = dropdownItems[dropdownIdx];
        addTag(item.startsWith("__create__:") ? item.slice(11) : item);
      } else if (input.trim()) {
        addTag(input.trim());
      }
    } else if (e.key === "Backspace" && !input && value.length > 0) {
      removeTag(value[value.length - 1]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setDropdownIdx((i) => Math.min(i + 1, dropdownItems.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setDropdownIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Escape") {
      setFocused(false);
    }
  }

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      {/* Tag container + input */}
      <div
        onClick={() => inputRef.current?.focus()}
        className={`min-h-10 w-full flex flex-wrap gap-1.5 items-center px-3 py-2 rounded-xl border transition-colors cursor-text ${
          focused
            ? "border-indigo-500 ring-1 ring-indigo-500/30 bg-slate-800"
            : "border-slate-700 bg-slate-800/60 hover:border-slate-600"
        }`}
      >
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600/20 border border-indigo-500/30 px-2 py-0.5 text-xs font-medium text-indigo-300 group"
          >
            {tag}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); removeTag(tag); }}
              className="ml-0.5 text-indigo-400 hover:text-white transition-colors leading-none"
              tabIndex={-1}
            >
              ×
            </button>
          </span>
        ))}

        {value.length < maxTags && (
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKey}
            onFocus={() => setFocused(true)}
            placeholder={value.length === 0 ? resolvedPlaceholder : ""}
            className="flex-1 min-w-28 bg-transparent text-sm text-slate-200 placeholder:text-slate-500 outline-none"
          />
        )}
      </div>

      {/* Dropdown */}
      {showDropdown && (
        <div className="absolute z-50 mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 shadow-xl shadow-black/40 overflow-hidden">
          {dropdownItems.map((item, i) => {
            const isCreate = item.startsWith("__create__:");
            const label = isCreate ? item.slice(11) : item;
            return (
              <button
                key={item}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); addTag(label); }}
                onMouseEnter={() => setDropdownIdx(i)}
                className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors ${
                  i === dropdownIdx
                    ? "bg-indigo-600/20 text-indigo-200"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                {isCreate ? (
                  <>
                    <span className="text-indigo-400 text-xs font-semibold rounded-md border border-indigo-500/40 bg-indigo-500/10 px-1.5 py-0.5">{t("taginput.create_label")}</span>
                    <span className="font-medium">{label}</span>
                  </>
                ) : (
                  <>
                    <span className="text-slate-500 text-xs">↩</span>
                    <span>{label}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}

      <p className="mt-1.5 text-xs text-slate-500">
        {t("taginput.hint_prefix")} <kbd className="px-1 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[10px]">Enter</kbd> {t("taginput.hint_add")} · <kbd className="px-1 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[10px]">⌫</kbd> {t("taginput.hint_remove")}
      </p>
    </div>
  );
}
