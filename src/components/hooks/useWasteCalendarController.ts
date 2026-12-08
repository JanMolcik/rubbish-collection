import {
  addDays,
  endOfMonth,
  endOfWeek,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { WasteCategory, WasteDataset } from "@/lib/waste-types";
import { useWasteCalendarConfig } from "@/components/WasteCalendarConfigProvider";
import { resolveCategoryColor } from "@/components/wasteCalendarTheme";
import type {
  DaySummary,
  HeroData,
  ResolveCategoryColor,
  SelectedDaySummary,
  ThemeMode,
  ViewMode,
} from "@/components/wasteCalendarTypes";
import {
  buildHeroData,
  nextCursorDate,
  readStoredDate,
  readStoredTheme,
  toIsoDate,
  writeStoredDate,
} from "@/components/wasteCalendarUtils";

type WasteCalendarController = {
  view: ViewMode;
  theme: ThemeMode;
  cursorDate: Date;
  heroData: HeroData | null;
  monthCells: DaySummary[];
  weekCells: DaySummary[];
  dayCell: DaySummary;
  selectedMonthCell: SelectedDaySummary;
  resolveCategoryColorByTheme: ResolveCategoryColor;
  handleViewChange: (nextView: ViewMode) => void;
  handleNavigate: (direction: "next" | "prev") => void;
  handleMonthSelect: (date: Date, isCurrentMonth: boolean) => void;
  toggleTheme: () => void;
  canToggleTheme: boolean;
};

type UseWasteCalendarOptions = {
  initialView?: ViewMode;
  forcedTheme?: ThemeMode | null;
};

export function useWasteCalendarController(
  data: WasteDataset,
  options?: UseWasteCalendarOptions,
): WasteCalendarController {
  const config = useWasteCalendarConfig();
  const forcedTheme = options?.forcedTheme ?? null;
  const [view, setView] = useState<ViewMode>(options?.initialView ?? "month");
  const [preferredTheme, setPreferredTheme] = useState<ThemeMode>("light");
  const theme = forcedTheme ?? preferredTheme;
  // The prerender and the first client render must agree even months after a build.
  const initialDate = () => new Date(data.year, 0, 1);
  const [today, setToday] = useState<Date>(initialDate);
  const [selectedDate, setSelectedDate] = useState<Date>(initialDate);
  const [cursorDate, setCursorDate] = useState<Date>(initialDate);
  const [hasExplicitSelection, setHasExplicitSelection] = useState(false);

  const categoryIndex = useMemo(
    () => new Map(data.categories.map((category) => [category.id, category])),
    [data.categories],
  );

  const eventsByDate = useMemo(() => {
    return new Map(
      data.events.map((event) => {
        const categories = event.categories
          .map((categoryId) => categoryIndex.get(categoryId))
          .filter((category): category is WasteCategory => Boolean(category));

        return [event.date, categories];
      }),
    );
  }, [categoryIndex, data.events]);

  const sortedEventDates = useMemo(
    () => data.events.map((event) => event.date).sort((left, right) => left.localeCompare(right)),
    [data.events],
  );

  const resolveCategoryColorByTheme = useCallback<ResolveCategoryColor>(
    (category) => resolveCategoryColor(category, theme, config.darkCategoryColors),
    [config.darkCategoryColors, theme],
  );

  useEffect(() => {
    if (forcedTheme) return;
    const stored = readStoredTheme(config.themeStorageKey);
    const preferred = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    queueMicrotask(() => setPreferredTheme(stored ?? preferred));
  }, [config.themeStorageKey, forcedTheme]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const restoredDate = readStoredDate(config.selectedDateStorageKey, config.selectedDateMaxAgeHours);

    const localToday = startOfDay(new Date());
    const calendarDay = new Date(Math.min(
      new Date(data.year, 11, 31).getTime(),
      Math.max(new Date(data.year, 0, 1).getTime(), localToday.getTime()),
    ));
    const saved = restoredDate?.getFullYear() === data.year ? restoredDate : null;

    queueMicrotask(() => {
      setToday(localToday);
      setSelectedDate(saved ?? calendarDay);
      setCursorDate(saved ?? calendarDay);
      setHasExplicitSelection(Boolean(saved));
    });
  }, [config.selectedDateMaxAgeHours, config.selectedDateStorageKey, data.year]);

  const heroData = useMemo(() => {
    return buildHeroData({
      selectedDate,
      today,
      hasExplicitSelection,
      eventsByDate,
      sortedEventDates,
      priorityCategoryIds: config.heroPriorityCategoryIds,
      homePickupCategoryIds: config.homePickupCategoryIds,
    });
  }, [
    config.heroPriorityCategoryIds,
    config.homePickupCategoryIds,
    eventsByDate,
    hasExplicitSelection,
    selectedDate,
    sortedEventDates,
    today,
  ]);

  const monthCells = useMemo(() => {
    const monthStart = startOfMonth(cursorDate);
    const monthEnd = endOfMonth(cursorDate);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const cells: DaySummary[] = [];
    let pointer = gridStart;

    while (pointer <= gridEnd) {
      const isoDate = toIsoDate(pointer);
      cells.push({
        date: pointer,
        isoDate,
        categories: eventsByDate.get(isoDate) ?? [],
        isToday: isSameDay(pointer, today),
        isCurrentMonth: isSameMonth(pointer, monthStart),
      });

      pointer = addDays(pointer, 1);
    }

    return cells;
  }, [cursorDate, eventsByDate, today]);

  const weekCells = useMemo(() => {
    const weekStart = startOfWeek(cursorDate, { weekStartsOn: 1 });

    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(weekStart, index);
      const isoDate = toIsoDate(date);

      return {
        date,
        isoDate,
        categories: eventsByDate.get(isoDate) ?? [],
        isToday: isSameDay(date, today),
        isCurrentMonth: true,
      } satisfies DaySummary;
    });
  }, [cursorDate, eventsByDate, today]);

  const dayCell = useMemo(() => {
    const isoDate = toIsoDate(cursorDate);

    return {
      date: cursorDate,
      isoDate,
      categories: eventsByDate.get(isoDate) ?? [],
      isToday: isSameDay(cursorDate, today),
      isCurrentMonth: true,
    } satisfies DaySummary;
  }, [cursorDate, eventsByDate, today]);

  const selectedMonthCell = useMemo(() => {
    const isoDate = toIsoDate(selectedDate);

    return {
      date: selectedDate,
      isoDate,
      categories: eventsByDate.get(isoDate) ?? [],
    };
  }, [eventsByDate, selectedDate]);

  const handleViewChange = useCallback((nextView: ViewMode) => {
    setView(nextView);
    setCursorDate(startOfDay(selectedDate));
  }, [selectedDate]);

  const handleNavigate = useCallback((direction: "next" | "prev") => {
    const nextDate = nextCursorDate(view, cursorDate, direction);
    setCursorDate(nextDate);

    if (view !== "month") {
      const normalizedDate = startOfDay(nextDate);
      setSelectedDate(normalizedDate);
      setHasExplicitSelection(true);
      writeStoredDate(config.selectedDateStorageKey, normalizedDate);
    }
  }, [config.selectedDateStorageKey, cursorDate, view]);

  const handleMonthSelect = useCallback((date: Date, isCurrentMonth: boolean) => {
    setSelectedDate(date);
    setHasExplicitSelection(true);
    writeStoredDate(config.selectedDateStorageKey, date);

    if (!isCurrentMonth) {
      setCursorDate(date);
    }
  }, [config.selectedDateStorageKey]);

  const toggleTheme = useCallback(() => {
    if (forcedTheme) {
      return;
    }

    const nextTheme = theme === "light" ? "dark" : "light";
    setPreferredTheme(nextTheme);
    window.localStorage.setItem(config.themeStorageKey, nextTheme);
  }, [config.themeStorageKey, forcedTheme, theme]);

  return {
    view,
    theme,
    cursorDate,
    heroData,
    monthCells,
    weekCells,
    dayCell,
    selectedMonthCell,
    resolveCategoryColorByTheme,
    handleViewChange,
    handleNavigate,
    handleMonthSelect,
    toggleTheme,
    canToggleTheme: !forcedTheme,
  };
}
