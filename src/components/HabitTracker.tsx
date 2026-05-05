"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "habit-tracker-v1";

export type Habit = {
  id: string;
  name: string;
  color: string;
};

type StoredData = {
  habits: Habit[];
  completions: Record<string, string[]>;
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

function loadFromStorage(): StoredData {
  if (typeof window === "undefined") {
    return { habits: [], completions: {} };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { habits: [], completions: {} };
    const data = JSON.parse(raw) as StoredData;
    return {
      habits: Array.isArray(data.habits) ? data.habits : [],
      completions:
        data.completions && typeof data.completions === "object"
          ? data.completions
          : {},
    };
  } catch {
    return { habits: [], completions: {} };
  }
}

export function HabitTracker() {
  const [hydrated, setHydrated] = useState(false);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<Record<string, string[]>>({});
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(COLOR_PRESETS[0].value);

  useEffect(() => {
    const { habits: h, completions: c } = loadFromStorage();
    setHabits(h);
    setCompletions(c);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const payload: StoredData = { habits, completions };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [habits, completions, hydrated]);

  const tKey = todayKey();

  const { doneToday, total, percent } = useMemo(() => {
    const total = habits.length;
    if (total === 0) {
      return { doneToday: 0, total: 0, percent: 0 };
    }
    let done = 0;
    for (const h of habits) {
      const dates = completions[h.id] ?? [];
      if (dates.includes(tKey)) done += 1;
    }
    return {
      doneToday: done,
      total,
      percent: Math.round((done / total) * 100),
    };
  }, [habits, completions, tKey]);

  const addHabit = useCallback(() => {
    const name = newName.trim();
    if (!name) return;
    const id =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setHabits((prev) => [...prev, { id, name, color: newColor }]);
    setNewName("");
  }, [newName, newColor]);

  const toggleToday = useCallback((habitId: string) => {
    setCompletions((prev) => {
      const dates = [...(prev[habitId] ?? [])];
      const idx = dates.indexOf(tKey);
      if (idx >= 0) {
        dates.splice(idx, 1);
      } else {
        dates.push(tKey);
      }
      return { ...prev, [habitId]: dates };
    });
  }, [tKey]);

  const deleteHabit = useCallback((id: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== id));
    setCompletions((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const isDone = useCallback(
    (habitId: string) => (completions[habitId] ?? []).includes(tKey),
    [completions, tKey]
  );

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-10 sm:px-6">
      <header className="mb-8 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Трекер привычек
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Отмечайте выполнение за сегодня — данные сохраняются в браузере
        </p>
      </header>

      <section
        className="mb-8 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
        aria-label="Прогресс за сегодня"
      >
        <div className="mb-3 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Сегодня
            </p>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {percent}
              <span className="text-lg font-normal text-zinc-400">%</span>
            </p>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            {total === 0 ? (
              <span className="text-zinc-400">Нет привычек</span>
            ) : (
              <>
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                  {doneToday}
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
      </section>

      <section
        className="mb-8 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
        aria-label="Новая привычка"
      >
        <h2 className="mb-4 text-sm font-medium text-zinc-900 dark:text-zinc-100">
          Добавить привычку
        </h2>
        <div className="space-y-4">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addHabit()}
            placeholder="Название"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50/80 px-4 py-3 text-zinc-900 placeholder:text-zinc-400 outline-none ring-violet-500/30 focus:border-violet-400 focus:bg-white focus:ring-4 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-violet-500 dark:focus:bg-zinc-900"
          />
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
            onClick={addHabit}
            className="w-full rounded-xl bg-zinc-900 py-3 text-sm font-medium text-white transition hover:bg-zinc-800 active:scale-[0.99] dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            Добавить
          </button>
        </div>
      </section>

      <section aria-label="Список привычек">
        <h2 className="mb-3 text-sm font-medium text-zinc-500 dark:text-zinc-400">
          Ваши привычки
        </h2>
        {!hydrated ? (
          <p className="rounded-2xl border border-dashed border-zinc-200 py-12 text-center text-sm text-zinc-400 dark:border-zinc-700">
            Загрузка…
          </p>
        ) : habits.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-zinc-200 py-12 text-center text-sm text-zinc-400 dark:border-zinc-700">
            Пока нет привычек. Добавьте первую выше.
          </p>
        ) : (
          <ul className="space-y-3">
            {habits.map((habit) => {
              const done = isDone(habit.id);
              return (
                <li key={habit.id}>
                  <article className="flex items-stretch gap-0 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm transition hover:border-zinc-300 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700">
                    <div
                      className="w-1.5 shrink-0"
                      style={{ backgroundColor: habit.color }}
                      aria-hidden
                    />
                    <div className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3">
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => toggleToday(habit.id)}
                          className="size-5 shrink-0 rounded-md border-zinc-300 text-violet-600 focus:ring-violet-500/40 dark:border-zinc-600 dark:bg-zinc-900"
                        />
                        <span
                          className={`truncate text-sm font-medium ${
                            done
                              ? "text-zinc-400 line-through dark:text-zinc-500"
                              : "text-zinc-900 dark:text-zinc-100"
                          }`}
                        >
                          {habit.name}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => deleteHabit(habit.id)}
                        className="shrink-0 rounded-lg p-2 text-zinc-400 transition hover:bg-red-50 hover:text-red-600 active:scale-95 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                        title="Удалить"
                        aria-label={`Удалить «${habit.name}»`}
                      >
                        <TrashIcon className="size-5" />
                      </button>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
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
