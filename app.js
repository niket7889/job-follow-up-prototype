const KEY = "fernway-followups-v1";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const nice = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");

// Only what the student changed is stored; the made-up jobs stay in data.js.
const fresh = () => ({ today: DEMO_TODAY, edits: {} });
let state = fresh();
try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* storage blocked: keep going in memory */ }
let tab = "applied", onlyReady = false, selected = "alder", tone = "short", sending = false, error = "", loading = true;
const drafts = {};
let failNext = new URLSearchParams(location.search).has("fail"); // ?fail shows the error state once

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* same */ } };
const jobs = () => JOBS.map((j) => ({ ...j, ...state.edits[j.id] }));
const find = (id) => jobs().find((j) => j.id === id);
const edit = (id, change) => { state.edits[id] = { ...state.edits[id], ...change }; save(); };
const readyJobs = () => jobs().filter((j) => j.stage === "applied" && Rules.advise(j, state.today).state === "ready");

function draftFor(j) {
  const hi = "Hi " + (j.contact ? j.contact.name.split(" ")[0] : j.company + " hiring team") + ",";
  const on = nice(j.applied);
  const body = tone === "short"
    ? `I applied for the ${j.role} role on ${on} and wanted to check whether you need anything else from me.\n\nI'm still very interested. Is there a rough timeline for next steps?`
    : `I applied for the ${j.role} role on ${on}. It stood out to me because ${j.hook}.\n\nI'm a ${STUDENT.major} student at ${STUDENT.school} and I'd be glad to share a project or answer questions. Do you have a rough timeline for next steps?`;
  return `${hi}\n\n${body}\n\nThank you,\n${STUDENT.name}`;
}

function chip(j) {
  if (j.stage === "saved") return ["", "Saved", "Closes " + nice(j.closes)];
  if (j.stage === "interviewing") return ["good", "Interviewing", j.note || "They replied"];
  if (j.stage === "closed") return ["", "Moved on", "Applied " + nice(j.applied)];
  const a = Rules.advise(j, state.today);
  if (a.state === "ready") return ["ready", "Follow up now", plural(Rules.daysBetween(j.applied, state.today), "day") + " since you applied"];
  if (a.state === "sent") return ["sent", "Followed up", "Sent " + nice(j.followedUp)];
  if (a.state === "quiet") return ["", "Still quiet", plural(a.since, "day") + " since your follow-up"];
  return ["", "Give it time", "Follow up from " + nice(a.date)];
}

function renderList() {
  const ready = readyJobs().length;
  $("banner").innerHTML = loading ? "" : ready
    ? `<div class="banner"><p><b>${plural(ready, "application")} ${ready === 1 ? "is" : "are"} worth a follow-up today.</b><br>A short message is reasonable now.</p><button class="btn" id="showReady">${onlyReady ? "Show all" : "Show " + (ready === 1 ? "it" : "them")}</button></div>`
    : `<div class="banner calm"><p><b>Nothing to chase today.</b><br>You'll see a prompt here when a follow-up makes sense.</p></div>`;
  const names = { saved: "Saved", applied: "Applied", interviewing: "Interviewing", closed: "Moved on" };
  $("tabs").innerHTML = Object.entries(names).map(([k, n]) =>
    `<button data-tab="${k}" aria-pressed="${k === tab}">${n} (${jobs().filter((j) => j.stage === k).length})</button>`).join("");
  if (loading) { $("list").innerHTML = '<div class="skeleton"></div>'.repeat(4); return; }
  const order = { ready: 0, quiet: 1, wait: 2, sent: 3 };
  let shown = jobs().filter((j) => j.stage === tab);
  if (tab === "applied") {
    if (onlyReady) shown = readyJobs();
    shown.sort((a, b) => order[Rules.advise(a, state.today).state] - order[Rules.advise(b, state.today).state]);
  }
  $("list").innerHTML = shown.map((j) => {
    const [cls, text, sub] = chip(j);
    return `<button class="row" data-job="${j.id}" aria-pressed="${j.id === selected}">
      <span class="logo" style="background:${j.color}" aria-hidden="true">${j.company[0]}</span>
      <span><b>${esc(j.role)}</b><span>${esc(j.company)}</span><span class="muted">${esc(j.place)}, ${esc(j.pay)}</span></span>
      <span class="side"><span class="chip ${cls}">${text}</span><span class="muted">${esc(sub)}</span></span></button>`;
  }).join("") || `<div class="empty"><b>${onlyReady ? "You're caught up on follow-ups." : "No jobs here yet."}</b><br><button class="btn" id="showAll">See applied jobs</button></div>`;
}

function advice(j, a) {
  if (a.state === "ready") return ["Why now", `You applied ${plural(Rules.daysBetween(j.applied, state.today), "day")} ago and the posting closed on ${nice(j.closes)}, so the team has had time to look.`];
  if (a.state === "sent") return ["Your follow-up is in", `One message is enough. If it's still quiet on ${nice(a.next)}, we'll suggest what to do next.`];
  if (a.state === "quiet") return ["Still no reply", `It has been ${plural(a.since, "day")} since your follow-up. You can keep it open, but it makes sense to put your energy elsewhere.`];
  if (a.reason === "open") return ["Hold off for now", `This posting is open until ${nice(j.closes)}. Teams often wait for it to close, so ${nice(a.date)} is a better day to write.`];
  if (a.reason === "snoozed") return ["Reminder set", `We'll bring this back on ${nice(a.date)}.`];
  return ["Hold off for now", `You applied ${plural(Rules.daysBetween(j.applied, state.today), "day")} ago. Give them until ${nice(a.date)}.`];
}

function renderPanel() {
  const j = !loading && find(selected);
  if (!j) { $("panel").innerHTML = `<p class="muted">${loading ? "Loading your jobs…" : "Pick a job to see where it stands."}</p>`; return; }
  const a = j.stage === "applied" ? Rules.advise(j, state.today) : null;
  const steps = [];
  if (j.applied) steps.push([j.applied, "You applied"]);
  steps.push([j.closes, j.closes < state.today ? "Posting closed" : "Posting closes"]);
  if (j.followedUp) steps.push([j.followedUp, "You followed up"]);
  if (a && a.state === "wait") steps.push([a.date, "Good day to follow up", 1]);
  if (a && a.state === "sent") steps.push([a.next, "Decide whether to move on", 1]);
  steps.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));

  let html = `<button class="back" id="back">Back to my jobs</button>
    <div class="head"><span class="logo" style="background:${j.color}" aria-hidden="true">${j.company[0]}</span><div><h2>${esc(j.role)}</h2><p class="muted">${esc(j.company)}, ${esc(j.place)}</p></div></div>`;
  if (a) { const [t, p] = advice(j, a); html += `<div class="why ${a.state === "ready" ? "" : "calm"}"><h3>${t}</h3><p>${p}</p></div>`; }
  else if (j.stage === "interviewing") html += `<div class="why calm"><h3>They replied</h3><p>${esc(j.note || "Nice work. This one has moved to Interviewing.")}</p></div>`;
  else if (j.stage === "closed") html += `<div class="why calm"><h3>You moved on</h3><p>You can bring it back if they get in touch.</p></div>`;
  else html += `<div class="why calm"><h3>Not applied yet</h3><p>Follow-up timing starts once you apply.</p></div>`;
  html += `<div class="box"><h3>Timeline</h3><ol>${steps.map(([d, t, n]) => `<li class="${n ? "next" : ""}"><span>${nice(d)}</span>${t}</li>`).join("")}</ol></div>`;

  if (a && a.state === "ready") {
    html += `<div class="box"><h3>${j.contact ? `Message ${esc(j.contact.name)}` : "Message the hiring team"}</h3>
      <p class="muted">${j.contact ? esc(j.contact.title) : "No recruiter is listed, so this goes to the team inbox. Your career center may know a person to ask."}</p>
      <div class="tones actions" role="group" aria-label="Draft style"><button data-tone="short" aria-pressed="${tone === "short"}">Short</button><button data-tone="detail" aria-pressed="${tone === "detail"}">More personal</button></div>
      <textarea id="msg" aria-label="Your message" ${sending ? "disabled" : ""}>${esc(drafts[j.id + tone] ?? draftFor(j))}</textarea>
      ${error ? `<p class="error" role="alert">${error}</p>` : ""}
      <div class="actions"><button class="btn main" id="send" ${sending ? "disabled" : ""}>${sending ? "Sending…" : "Send follow-up"}</button><button class="btn" id="snooze" ${sending ? "disabled" : ""}>Remind me in 3 days</button></div></div>`;
  }
  if (a) html += `<div class="box actions"><button class="btn" id="heard">They replied</button><button class="btn" id="move">Move on</button></div>`;
  if (j.stage === "closed") html += `<div class="actions"><button class="btn" id="reopen">Bring it back</button></div>`;
  $("panel").innerHTML = html;
}

function render() { $("today").textContent = nice(state.today); renderList(); renderPanel(); }
let toastTimer;
function toast(t) { $("toast").textContent = t; $("toast").classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => $("toast").classList.remove("show"), 3200); }

// Stands in for a server: waits briefly, and fails once when the page is opened with ?fail
const fakeSend = () => new Promise((ok, no) => setTimeout(() => { if (failNext) { failNext = false; no(new Error()); } else ok(); }, 700));

async function send(id) {
  if (!$("msg").value.trim()) { error = "Write a message before sending."; return render(); }
  sending = true; error = ""; render();
  try { await fakeSend(); edit(id, { followedUp: state.today }); toast("Follow-up sent (demo only, nothing left this page)"); }
  catch { error = "That didn't send. Your message is still here, so try again."; }
  sending = false; render();
}

document.addEventListener("input", (e) => { if (e.target.id === "msg") drafts[selected + tone] = e.target.value; });
document.addEventListener("click", (e) => {
  const b = e.target.closest("button,a"); if (!b) return;
  if (b.dataset.stub) { e.preventDefault(); return toast(b.dataset.stub + " isn't part of this prototype"); }
  if (sending) return;
  const id = selected;
  if (b.dataset.tab) { tab = b.dataset.tab; onlyReady = false; }
  else if (b.dataset.job) { selected = b.dataset.job; error = ""; document.body.classList.add("detail"); if (innerWidth <= 860) scrollTo(0, 0); }
  else if (b.dataset.tone) tone = b.dataset.tone;
  else switch (b.id) {
    case "showReady": tab = "applied"; onlyReady = !onlyReady; break;
    case "showAll": tab = "applied"; onlyReady = false; break;
    case "navJobs": case "back": document.body.classList.remove("detail"); break;
    case "send": return void send(id);
    case "snooze": edit(id, { snoozedUntil: Rules.addDays(state.today, 3) }); toast("We'll remind you in 3 days"); break;
    case "heard": edit(id, { stage: "interviewing" }); tab = "interviewing"; onlyReady = false; toast("Moved to Interviewing"); break;
    case "move": edit(id, { stage: "closed" }); tab = "closed"; onlyReady = false; toast("Moved on. You can bring it back any time"); break;
    case "reopen": edit(id, { stage: "applied" }); tab = "applied"; break;
    case "skip": state.today = Rules.addDays(state.today, 3); save(); break;
    case "reset": state = fresh(); for (const k in drafts) delete drafts[k]; tab = "applied"; onlyReady = false; selected = "alder"; tone = "short"; error = ""; document.body.classList.remove("detail"); save(); break;
    default: return;
  }
  render();
});
$("avatar").textContent = STUDENT.initials;
render();
setTimeout(() => { loading = false; render(); }, 450);
