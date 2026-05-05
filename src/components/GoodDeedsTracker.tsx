"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "good-deeds-tracker-v1";

export type Deed = {
  id: string;
  name: string;
  color: string;
  date: string;
  done: boolean;
};

type StoredData = {
  deeds: Deed[];
  lastSelectedDate: string;
};

const COLOR_PRESETS: { label: string; value: string }[] = [
  { label: "Индиго", value: "#6366f1" },
  { label: "Розовый", value: "#ec4899" },
  { label: "Бирюза", value: "#14b8a6" },
  { label: "Янтарь", value: "#f59e0b" },
  { label: "Изумруд", value: "#22c55e" },
  { label: "Небо", value: "#0ea5e9" },
];

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateRu(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00`);
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function loadFromStorage(): StoredData {
  const defaultDate = todayKey();
  if (typeof window === "undefined") {
    return { deeds: [], lastSelectedDate: defaultDate };
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { deeds: [], lastSelectedDate: defaultDate };
    const data = JSON.parse(raw) as Partial<StoredData>;
    return {
      deeds: Array.isArray(data.deeds) ? data.deeds : [],
      lastSelectedDate:
        typeof data.lastSelectedDate === "string" && data.lastSelectedDate
          ? data.lastSelectedDate
          : defaultDate,
    };
  } catch {
    return { deeds: [], lastSelectedDate: defaultDate };
  }
}

export function GoodDeedsTracker() {
  const initialData = useMemo(() => loadFromStorage(), []);
  const [deeds, setDeeds] = useState<Deed[]>(initialData.deeds);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(COLOR_PRESETS[0].value);
  const [newDate, setNewDate] = useState(initialData.lastSelectedDate);
  const [statsDateFilter, setStatsDateFilter] = useState<"all" | string>(
    initialData.lastSelectedDate
  );

  useEffect(() => {
    const payload: StoredData = { deeds, lastSelectedDate: newDate };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [deeds, newDate]);

  const addDeed = useCallback(() => {
    const name = newName.trim();
    if (!name || !newDate) return;
    const id =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setDeeds((prev) => [...prev, { id, name, color: newColor, date: newDate, done: false }]);
    setNewName("");
  }, [newName, newColor, newDate]);

  const toggleDone = useCallback((deedId: string) => {
    setDeeds((prev) =>
      prev.map((deed) => (deed.id === deedId ? { ...deed, done: !deed.done } : deed))
    );
  }, []);

  const deleteDeed = useCallback((id: string) => {
    setDeeds((prev) => prev.filter((deed) => deed.id !== id));
  }, []);

  const groupedDeeds = useMemo(() => {
    const groups = new Map<string, Deed[]>();
    for (const deed of deeds) {
      const bucket = groups.get(deed.date) ?? [];
      bucket.push(deed);
      groups.set(deed.date, bucket);
    }

    for (const [date, list] of groups.entries()) {
      groups.set(
        date,
        [...list].sort((a, b) => a.name.localeCompare(b.name, "ru"))
      );
    }

    return [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [deeds]);

  const availableDates = useMemo(
    () =>
      [...new Set(deeds.map((deed) => deed.date))].sort((a, b) => a.localeCompare(b)),
    [deeds]
  );

  const { total, doneCount, percent } = useMemo(() => {
    const filtered =
      statsDateFilter === "all"
        ? deeds
        : deeds.filter((deed) => deed.date === statsDateFilter);

    const total = filtered.length;
    const doneCount = filtered.filter((deed) => deed.done).length;
    const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);
    return { total, doneCount, percent };
  }, [deeds, statsDateFilter]);

  const moveStatsDate = useCallback(
    (direction: "prev" | "next") => {
      if (statsDateFilter === "all") {
        if (availableDates.length === 0) return;
        setStatsDateFilter(
          direction === "prev" ? availableDates[availableDates.length - 1] : availableDates[0]
        );
        return;
      }

      const currentIndex = availableDates.indexOf(statsDateFilter);
      if (currentIndex === -1) {
        setStatsDateFilter(todayKey());
        return;
      }

      const nextIndex = direction === "prev" ? currentIndex - 1 : currentIndex + 1;
      if (nextIndex < 0 || nextIndex >= availableDates.length) return;
      setStatsDateFilter(availableDates[nextIndex]);
    },
    [availableDates, statsDateFilter]
  );

  const canMovePrev =
    statsDateFilter === "all"
      ? availableDates.length > 0
      : availableDates.indexOf(statsDateFilter) > 0;
  const canMoveNext =
    statsDateFilter === "all"
      ? availableDates.length > 0
      : availableDates.indexOf(statsDateFilter) >= 0 &&
        availableDates.indexOf(statsDateFilter) < availableDates.length - 1;

  const statsCaption =
    statsDateFilter === "all"
      ? "За весь период"
      : `На ${formatDateRu(statsDateFilter).toLowerCase()}`;

  const resetDateToToday = useCallback(() => {
    setNewDate(todayKey());
  }, []);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <header className="mb-8 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Трекер хороших дел
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Добавляйте хорошие дела, отмечайте выполнение и смотрите историю
        </p>
      </header>

      <section
        className="mb-8 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
        aria-label="Статистика выполнения дел"
      >
        <div className="mb-3 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              {statsCaption}
            </p>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {percent}
              <span className="text-lg font-normal text-zinc-400">%</span>
            </p>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            {total === 0 ? (
              <span className="text-zinc-400">Пока нет дел</span>
            ) : (
              <>
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                  {doneCount}
                </span>
                <span className="text-zinc-400"> / </span>
                {total}
              </>
            )}
          </p>
        </div>
        <div
          className="h-3 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-linear-to-r from-violet-500 to-teal-500 transition-[width] duration-300 ease-out dark:from-violet-400 dark:to-teal-400"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="mt-4 flex items-center justify-between gap-2 text-sm">
          <button
            type="button"
            onClick={() => moveStatsDate("prev")}
            disabled={!canMovePrev}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-zinc-700 transition enabled:hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200 dark:enabled:hover:bg-zinc-900"
          >
            ← Предыдущая дата
          </button>
          <button
            type="button"
            onClick={() =>
              setStatsDateFilter((prev) => (prev === "all" ? todayKey() : "all"))
            }
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900"
          >
            {statsDateFilter === "all" ? "Перейти к сегодня" : "За весь период"}
          </button>
          <button
            type="button"
            onClick={() => moveStatsDate("next")}
            disabled={!canMoveNext}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-zinc-700 transition enabled:hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200 dark:enabled:hover:bg-zinc-900"
          >
            Следующая дата →
          </button>
        </div>
      </section>

      <section
        className="mb-8 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
        aria-label="Новое дело"
      >
        <h2 className="mb-4 text-sm font-medium text-zinc-900 dark:text-zinc-100">
          Добавить хорошее дело
        </h2>
        <div className="space-y-4">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addDeed()}
            placeholder="Название дела"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50/80 px-4 py-3 text-zinc-900 placeholder:text-zinc-400 outline-none ring-violet-500/30 focus:border-violet-400 focus:bg-white focus:ring-4 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-violet-500 dark:focus:bg-zinc-900"
          />
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="block">
              <span className="mb-2 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Дата
              </span>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/80 px-4 py-3 text-zinc-900 outline-none ring-violet-500/30 focus:border-violet-400 focus:bg-white focus:ring-4 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-100 dark:focus:border-violet-500 dark:focus:bg-zinc-900"
              />
            </label>
            <button
              type="button"
              onClick={resetDateToToday}
              className="rounded-xl border border-zinc-200 px-4 py-3 text-sm text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900"
            >
              По умолчанию (сегодня)
            </button>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Цвет / категория
            </p>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  title={c.label}
                  onClick={() => setNewColor(c.value)}
                  className={`size-9 rounded-full ring-2 ring-offset-2 ring-offset-white transition-transform hover:scale-105 dark:ring-offset-zinc-950 ${
                    newColor === c.value
                      ? "ring-zinc-900 dark:ring-zinc-100"
                      : "ring-transparent"
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={addDeed}
            className="w-full rounded-xl bg-zinc-900 py-3 text-sm font-medium text-white transition hover:bg-zinc-800 active:scale-[0.99] dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            Добавить дело
          </button>
        </div>
      </section>

      <section aria-label="Список дел">
        <h2 className="mb-3 text-sm font-medium text-zinc-500 dark:text-zinc-400">
          Ваши дела по датам
        </h2>
        {deeds.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-zinc-200 py-12 text-center text-sm text-zinc-400 dark:border-zinc-700">
            Пока нет дел. Добавьте первое выше.
          </p>
        ) : (
          <div className="space-y-5">
            {groupedDeeds.map(([date, dayDeeds]) => (
              <div key={date}>
                <h3 className="mb-2 text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                  {formatDateRu(date)}
                </h3>
                <ul className="space-y-3">
                  {dayDeeds.map((deed) => (
                    <li key={deed.id}>
                      <article className="flex items-stretch gap-0 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm transition hover:border-zinc-300 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700">
                        <div
                          className="w-1.5 shrink-0"
                          style={{ backgroundColor: deed.color }}
                          aria-hidden
                        />
                        <div className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3">
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                            <input
                              type="checkbox"
                              checked={deed.done}
                              onChange={() => toggleDone(deed.id)}
                              className="size-5 shrink-0 rounded-md border-zinc-300 text-violet-600 focus:ring-violet-500/40 dark:border-zinc-600 dark:bg-zinc-900"
                            />
                            <span
                              className={`truncate text-sm font-medium ${
                                deed.done
                                  ? "text-zinc-400 line-through dark:text-zinc-500"
                                  : "text-zinc-900 dark:text-zinc-100"
                              }`}
                            >
                              {deed.name}
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() => deleteDeed(deed.id)}
                            className="shrink-0 rounded-lg p-2 text-zinc-400 transition hover:bg-red-50 hover:text-red-600 active:scale-95 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                            title="Удалить дело"
                            aria-label={`Удалить дело «${deed.name}»`}
                          >
                            <TrashIcon className="size-5" />
                          </button>
                        </div>
                      </article>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      stroke="currentColor"
      className={className}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.134-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.067-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
      />
    </svg>
  );
}
