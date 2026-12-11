import { useEffect, useState } from "react";
import { format } from "date-fns";
import { cs } from "date-fns/locale";
import styles from "@/components/WasteCalendar.module.css";
import type { HeroPickupData, HeroData, ResolveCategoryColor } from "@/components/wasteCalendarTypes";
import { categoryLabel, daysLabel } from "@/components/wasteCalendarUtils";

function PickupBadges({
  pickup,
  resolveCategoryColor,
}: {
  pickup: HeroPickupData;
  resolveCategoryColor: ResolveCategoryColor;
}) {
  return (
    <div className={styles.heroTypesRow}>
      {[...pickup.homePickup, ...pickup.stationPickup].map((category) => {
        const color = resolveCategoryColor(category);

        return (
          <span key={category.id} className={styles.heroBadge}>
            <span className={styles.heroBadgeDot} style={{ backgroundColor: color }} />
            {categoryLabel(category)}
          </span>
        );
      })}
    </div>
  );
}

function relativeDateLabel(daysUntil: number): string {
  if (daysUntil === 0) {
    return "dnes";
  }

  if (daysUntil === 1) {
    return "zítra";
  }

  if (daysUntil === -1) {
    return "včera";
  }

  if (daysUntil < 0) {
    return `před ${Math.abs(daysUntil)} dny`;
  }

  return `za ${daysUntil} ${daysLabel(daysUntil)}`;
}

export function HeroSection({
  heroData,
  resolveCategoryColor,
}: {
  heroData: HeroData | null;
  resolveCategoryColor: ResolveCategoryColor;
}) {
  const [showDecemberNotice, setShowDecemberNotice] = useState(false);
  useEffect(() => {
    const start = Date.parse("2026-12-01T00:00:00+01:00");
    const end = Date.parse("2027-01-01T00:00:00+01:00");
    let timer: number;
    function refresh() {
      const now = Date.now();
      setShowDecemberNotice(now >= start && now < end);
      if (now < end) {
        const nextBoundary = now < start ? start : end;
        timer = window.setTimeout(refresh, Math.min(nextBoundary - now, 2_147_483_647));
      }
    }
    refresh();
    return () => window.clearTimeout(timer);
  }, []);

  const pickup = heroData?.pickup ?? null;
  const selectedPickupCategories = pickup
    ? [...pickup.homePickup, ...pickup.stationPickup].map(categoryLabel).join(", ")
    : "";
  const selectionAnnouncement =
    heroData?.mode === "selected"
      ? pickup
        ? `${format(heroData.displayDate, "d. MMMM yyyy", { locale: cs })}: svoz ${selectedPickupCategories}.`
        : `${format(heroData.displayDate, "d. MMMM yyyy", { locale: cs })}: bez svozu.${
            heroData.nextPickup
              ? ` Další svoz ${format(heroData.nextPickup.date, "d. MMMM", { locale: cs })}.`
              : ""
          }`
      : "";

  return (
    <>
      {showDecemberNotice && (
        <aside className={styles.decemberNotice} aria-labelledby="december-pickups">
          <h2 id="december-pickups">Svoz v prosinci 2026</h2>
          <p>Ve čtvrtek <strong>17. prosince</strong> se svážejí plasty, v pondělí <strong>21. prosince</strong> směsný komunální odpad a v pátek <strong>25. prosince</strong> papír (modré pytle).</p>
          <a href="https://www.obeclipa.cz/evt_file.php?file=5590#page=2">Lipský zpravodaj – termíny svozu (PDF, strana 2)</a>
        </aside>
      )}
      <section className={styles.hero} aria-labelledby="pickup-summary-heading">
        <span className={styles.srOnly} role="status" aria-live="polite" aria-atomic="true">
          {selectionAnnouncement}
        </span>
        <h2 id="pickup-summary-heading" className={styles.heroLabel}>
          {heroData?.mode === "selected" ? "Vybraný den" : showDecemberNotice ? "Nejbližší svoz podle rozpisu 2027" : "Nejbližší svoz"}
        </h2>

        {heroData ? (
          <>
            <div className={styles.heroBody}>
              <div>
                <p className={styles.heroLead}>{format(heroData.displayDate, "EEEE d. MMMM", { locale: cs })}</p>
              </div>

              {pickup && pickup.daysUntil >= 0 && (
                <div className={styles.heroCount} aria-label={`Svoz ${relativeDateLabel(pickup.daysUntil)}`}>
                  <p className={styles.heroNum}>{pickup.daysUntil}</p>
                  <p className={styles.heroUnit}>{daysLabel(pickup.daysUntil)}</p>
                </div>
              )}
            </div>

            {pickup && (
              <div className={styles.heroTypes}>
                <PickupBadges pickup={pickup} resolveCategoryColor={resolveCategoryColor} />
              </div>
            )}

            {!pickup && heroData.nextPickup && (
              <div className={styles.heroNextPickup}>
                <p className={styles.heroTypesLabel}>Další svoz</p>
                <p className={styles.heroNextDate}>
                  {format(heroData.nextPickup.date, "EEEE d. MMMM", { locale: cs })} ·{" "}
                  {relativeDateLabel(heroData.nextPickup.daysUntil)}
                </p>
                <PickupBadges pickup={heroData.nextPickup} resolveCategoryColor={resolveCategoryColor} />
              </div>
            )}

            {!pickup && !heroData.nextPickup && (
              <p className={styles.heroNoNext}>Po vybraném dni už není v kalendáři další svoz.</p>
            )}
          </>
        ) : (
          <p className={styles.heroEmpty}>V tomto ročním harmonogramu už není žádný další svoz.</p>
        )}
      </section>
    </>
  );
}
