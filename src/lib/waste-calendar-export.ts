import type { WasteDataset } from "./waste-types";

const encoder = new TextEncoder();
const source = "https://www.obeclipa.cz/obec/odpady-/";

function selectPickups(dataset: WasteDataset, selectedCategoryIds: readonly string[]) {
  const selected = new Set(selectedCategoryIds);
  const categories = new Map(
    dataset.categories.filter(({ id }) => selected.has(id)).map((category) => [category.id, category]),
  );

  return dataset.events.flatMap(({ date, categories: ids }) =>
    [...new Set(ids)].flatMap((id) => {
      const category = categories.get(id);
      return category ? [{ date, category }] : [];
    }),
  );
}

export function countWasteCalendarEvents(dataset: WasteDataset, selectedCategoryIds: readonly string[]): number {
  return selectPickups(dataset, selectedCategoryIds).length;
}

function escapeText(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replaceAll(",", "\\,")
    .replaceAll(";", "\\;");
}

function foldLine(line: string): string {
  let folded = "";
  let bytes = 0;

  for (const character of line) {
    const length = encoder.encode(character).length;
    if (bytes + length > 75) {
      folded += "\r\n ";
      bytes = 1;
    }
    folded += character;
    bytes += length;
  }

  return folded;
}

export function createWasteCalendarIcs(dataset: WasteDataset, selectedCategoryIds: readonly string[]): string {
  const pickups = selectPickups(dataset, selectedCategoryIds);
  if (pickups.length === 0) return "";

  const stamp = new Date(dataset.generatedAt).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Svoz odpadu Lipa//Rozpis svozu//CS",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeText(`Svoz odpadu ${dataset.municipality} ${dataset.year}`)}`,
  ];

  for (const { date, category } of pickups) {
    const start = date.replaceAll("-", "");
    const nextDay = new Date(`${date}T00:00:00Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    const end = nextDay.toISOString().slice(0, 10).replaceAll("-", "");
    const name = category.id === "komunalni-odpad" ? "Směsný komunální odpad" : category.name;

    lines.push(
      "BEGIN:VEVENT",
      `UID:lipa-${dataset.year}-${category.id}-${start}@obeclipa.cz`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${escapeText(`Svoz: ${name}`)}`,
      "CLASS:PRIVATE",
      "TRANSP:TRANSPARENT",
      "LOCATION:Lípa u Zlína",
      `DESCRIPTION:${escapeText(`Zdroj: ${source}`)}`,
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
