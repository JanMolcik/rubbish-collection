import { useState } from "react";
import { useWasteCalendarConfig } from "@/components/WasteCalendarConfigProvider";
import { countWasteCalendarEvents, createWasteCalendarIcs } from "@/lib/waste-calendar-export";
import type { WasteDataset } from "@/lib/waste-types";
import styles from "@/components/WasteCalendar.module.css";

export function CalendarExport({ data }: { data: WasteDataset }) {
  const { heroPriorityCategoryIds } = useWasteCalendarConfig();
  const [selected, setSelected] = useState<string[]>(heroPriorityCategoryIds);
  const count = countWasteCalendarEvents(data, selected);
  const eventLabel = count === 1 ? "událost" : count >= 2 && count <= 4 ? "události" : "událostí";

  function download() {
    const calendar = createWasteCalendarIcs(data, selected);
    if (!calendar) return;
    const url = URL.createObjectURL(new Blob([calendar], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `svoz-odpadu-lipa-${data.year}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section id="export-svozu" className={styles.exportPanel} aria-labelledby="export-title">
      <h2 id="export-title">Do mého kalendáře</h2>
      <p>Vyberte druhy odpadu, jejichž svoz chcete mít ve svém kalendáři.</p>
      <fieldset className={styles.choices}>
        <legend className={styles.srOnly}>Druhy odpadu k exportu</legend>
        <div className={styles.presets}>
          <button type="button" onClick={() => setSelected(heroPriorityCategoryIds)}>Domácnost</button>
          <button type="button" onClick={() => setSelected(data.categories.map(({ id }) => id))}>Vybrat vše</button>
        </div>
        {data.categories.map(({ id, color, name }) => (
          <label key={id} className={styles.choice}>
            <input type="checkbox" checked={selected.includes(id)} onChange={(event) => {
              const checked = event.target.checked;
              setSelected((previous) => checked ? [...previous, id] : previous.filter((value) => value !== id));
            }} />
            <span>{name}</span>
            <i style={{ backgroundColor: color }} aria-hidden />
          </label>
        ))}
      </fieldset>
      <p className={styles.exportCount} role="status">{count ? `${count} ${eventLabel} za rok ${data.year}` : "Vyberte alespoň jeden druh odpadu."}</p>
      <button className={styles.download} type="button" disabled={!count} onClick={download}>Stáhnout kalendář (.ics) <span aria-hidden>↓</span></button>
      <details className={styles.importHelp}>
        <summary>Jak soubor použít?</summary>
        <p>V Google Kalendáři na počítači otevřete Nastavení → Import a export. Vyberte stažený soubor a cílový kalendář. V Apple Kalendáři nebo Outlooku otevřete soubor .ics a potvrďte import.</p>
      </details>
      <a className={styles.sourceLink} href="https://www.obeclipa.cz/obec/odpady-/">Harmonogram obce Lípa <span aria-hidden>↗</span></a>
    </section>
  );
}
