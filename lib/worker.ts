import { transaction, enqueue } from "./store";
import { deliver } from "./notify";
import { exportSheet } from "./export";
async function tick() {
  const jobs = await transaction((db) => {
    const now = Date.now();
    for (const l of db.leads) {
      if (!l.payment && !l.reminded && now - l.date >= 600000) {
        l.reminded = true;
        enqueue(l, "reminder");
      }
    }
    return db.leads
      .flatMap((l) =>
        l.jobs
          .filter((j) => j.due <= now && j.attempts < 4)
          .map((j) => ({ l, j })),
      )
      .slice(0, 12)
      .map(({ l, j }) => {
        j.attempts++;
        j.due = now + 120000 * j.attempts;
        return { l, j, index: l.jobs.indexOf(j) };
      });
  });
  await Promise.all(
    jobs.map(async ({ l, j }) => {
      try {
        if (
          (j.owner || j.channel !== "wa" || l.consent) &&
          !(
            j.kind === "reminder" &&
            (await transaction(
              (db) => db.leads.find((x) => x.id === l.id)?.payment,
            ))
          )
        )
          await deliver(l, j);
        await transaction((db) => {
          const current = db.leads.find((x) => x.id === l.id)!;
          const index = current.jobs.findIndex(
            (x) => JSON.stringify(x) === JSON.stringify(j),
          );
          if (index >= 0) current.jobs.splice(index, 1);
        });
      } catch {
        console.warn("Delivery failed", j.kind, j.channel, j.attempts);
      }
    }),
  );
}
export function start() {
  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      await Promise.all([
        tick().catch(() => console.error("Queue unavailable")),
        exportSheet().catch(() => console.error("Excel export failed")),
      ]);
    } finally {
      busy = false;
    }
  }, 5000).unref();
}
