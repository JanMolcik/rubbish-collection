import assert from "node:assert/strict";
import test from "node:test";
import { countWasteCalendarEvents, createWasteCalendarIcs } from "../src/lib/waste-calendar-export";
import { wasteCalendarConfig } from "../src/lib/waste-calendar-config";
import { getFullWasteDataset } from "../src/lib/waste-data";

const dataset = getFullWasteDataset();

test("exports only selected categories, once per date, with stable all-day events", () => {
  const selection = ["sklo", "sklo", "unknown"];
  const content = createWasteCalendarIcs(dataset, selection);
  const uids = [...content.matchAll(/^UID:(.+)\r$/gm)].map(([, uid]) => uid);

  assert.ok(content.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(content.endsWith("END:VCALENDAR\r\n"));
  assert.ok(uids.length > 0);
  assert.equal(uids.length, countWasteCalendarEvents(dataset, selection));
  assert.equal(new Set(uids).size, uids.length);
  assert.ok(uids.every((uid) => uid.startsWith("lipa-2027-sklo-")));
  assert.match(content, /UID:lipa-2027-sklo-20270114@obeclipa\.cz\r\nDTSTAMP:20261208T141000Z\r\nDTSTART;VALUE=DATE:20270114\r\nDTEND;VALUE=DATE:20270115\r\n/);
  assert.equal(content.match(/^CLASS:PRIVATE\r$/gm)?.length, uids.length);
  assert.equal(content.match(/^TRANSP:TRANSPARENT\r$/gm)?.length, uids.length);
  assert.equal(createWasteCalendarIcs(dataset, []), "");
  assert.equal(createWasteCalendarIcs(dataset, ["unknown"]), "");
});

test("counts 47 household pickups and 99 pickups across the full dataset", () => {
  assert.equal(countWasteCalendarEvents(dataset, wasteCalendarConfig.heroPriorityCategoryIds), 47);
  assert.equal(countWasteCalendarEvents(dataset, dataset.categories.map(({ id }) => id)), 99);
});

test("folds UTF-8 lines, escapes text and ends a December 31 event on January 1", () => {
  const name = 'Č, k; \\n\n' + "ř".repeat(70);
  const content = createWasteCalendarIcs({
    ...dataset,
    categories: [{ id: "long", name, color: "#000000" }],
    events: [{ date: "2027-12-31", categories: ["long"] }],
  }, ["long"]);
  const unfolded = content.replaceAll("\r\n ", "");

  assert.ok(content.split("\r\n").every((line) => Buffer.byteLength(line, "utf8") <= 75));
  assert.ok(unfolded.includes("SUMMARY:Svoz: Č\\, k\\; \\\\n\\n" + "ř".repeat(70)));
  assert.ok(unfolded.includes("DTEND;VALUE=DATE:20280101"));
});
