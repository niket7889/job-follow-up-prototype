const t = require("node:test"), a = require("node:assert"), R = require("./rules.js");
const job = { applied: "2027-02-01", closes: "2027-02-03" };
t("waits 10 days after applying", () => {
  a.equal(R.advise(job, "2027-02-10").state, "wait");
  a.equal(R.advise(job, "2027-02-11").state, "ready");
});
t("an open posting pushes the date to 5 days after it closes", () => {
  const r = R.advise({ ...job, closes: "2027-02-20" }, "2027-02-15");
  a.deepEqual([r.state, r.reason, r.date], ["wait", "open", "2027-02-25"]);
});
t("snooze moves the date and says so", () => {
  const r = R.advise({ ...job, snoozedUntil: "2027-02-14" }, "2027-02-12");
  a.deepEqual([r.state, r.reason, r.left], ["wait", "snoozed", 2]);
});
t("after a follow-up: sent, then quiet", () => {
  a.equal(R.advise({ ...job, followedUp: "2027-02-12" }, "2027-02-21").state, "sent");
  a.equal(R.advise({ ...job, followedUp: "2027-02-12" }, "2027-02-22").state, "quiet");
});
