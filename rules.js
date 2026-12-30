// All follow-up timing lives here. No page code, so it can be tested with Node.
(function (root) {
  const DAY = 86400000;
  const WAIT_AFTER_APPLY = 10; // days before a follow-up is reasonable
  const WAIT_AFTER_CLOSE = 5;  // extra days once the posting closes
  const WAIT_AFTER_NUDGE = 10; // days of silence before we suggest moving on

  const toDay = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / DAY);
  const toIso = (n) => new Date(n * DAY).toISOString().slice(0, 10);
  const daysBetween = (a, b) => toDay(b) - toDay(a);
  const addDays = (iso, n) => toIso(toDay(iso) + n);

  // The one date a student needs: when a follow-up starts to make sense.
  function followUpDate(job) {
    const a = addDays(job.applied, WAIT_AFTER_APPLY);
    const b = addDays(job.closes, WAIT_AFTER_CLOSE);
    const base = a > b ? a : b;
    return job.snoozedUntil && job.snoozedUntil > base ? job.snoozedUntil : base;
  }

  // Returns wait | ready | sent | quiet for a job in the "applied" stage.
  function advise(job, today) {
    if (job.followedUp) {
      const since = daysBetween(job.followedUp, today);
      return since >= WAIT_AFTER_NUDGE
        ? { state: "quiet", since }
        : { state: "sent", since, next: addDays(job.followedUp, WAIT_AFTER_NUDGE) };
    }
    const date = followUpDate(job);
    if (today >= date) return { state: "ready", date };
    const snoozed = job.snoozedUntil === date;
    const reason = snoozed ? "snoozed"
      : date === addDays(job.applied, WAIT_AFTER_APPLY) ? "recent" : "open";
    return { state: "wait", date, reason, left: daysBetween(today, date) };
  }

  const api = { advise, followUpDate, addDays, daysBetween, WAIT_AFTER_APPLY, WAIT_AFTER_CLOSE, WAIT_AFTER_NUDGE };
  if (typeof module !== "undefined") module.exports = api; else root.Rules = api;
})(typeof self !== "undefined" ? self : this);
