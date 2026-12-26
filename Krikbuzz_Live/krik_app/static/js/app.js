const $ = id => document.getElementById(id);
const DEMO = location.protocol === "file:";   // preview mode without a backend
const MATCH = "demo", API = `/api/matches/${MATCH}`;
let lastSeq = 0, innings = 1, balls = [], retry = 1000, picked = null;
let token = localStorage.getItem("token"), user = JSON.parse(localStorage.getItem("user") || "null");

async function api(url, body) {
  if (DEMO) throw new Error("Preview mode: connect your backend to use this.");
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(
    res.status === 422 && url.endsWith("/chat") ? "Message blocked by moderation." :
    res.status === 429 ? "Too fast. Wait a few seconds." :
    res.status === 401 ? "Please log in first." : data.error || data.detail || `Request failed (${res.status})`);
  return data;
}

// Text is always set with textContent, so chat cannot inject HTML.
function addItem(list, text, top) {
  list.querySelector(".empty")?.remove();
  const li = document.createElement("li");
  li.textContent = text;
  top ? list.prepend(li) : list.append(li);
  return li;
}

/* Assumed ball shape; rename to match your server:
   {type:"ball", seq, innings, over (1-based), ball, runs (total incl. extras),
    wicket:boolean, extra:"wide"|"noball"|null, batter, bowler, commentary} */
const legal = b => !["wide", "noball"].includes(b.extra);

function addBall(b) {
  if (b.seq <= lastSeq) return;               // ignore duplicates on replay
  lastSeq = b.seq;
  if (b.innings !== innings) { innings = b.innings; balls = []; picked = null; }
  balls.push(b);
  const li = addItem($("feed"), "", true);
  li.id = `b${b.seq}`;
  setLine(li, b);
  render();
}
function setLine(li, b, text = b.commentary) {
  li.textContent = `${b.over}.${b.ball}  ${b.bowler} to ${b.batter}: ${b.wicket ? "WICKET" : b.runs + " run(s)"}${b.extra ? " (" + b.extra + ")" : ""}. ${text || ""}`;
}
function render() {
  const b = balls.at(-1);
  const runs = balls.reduce((s, x) => s + x.runs, 0);
  const n = balls.filter(legal).length;
  $("score").textContent = `${runs}/${balls.filter(x => x.wicket).length}`;
  $("meta").textContent = `Innings ${innings} | ${Math.floor(n / 6)}.${n % 6} overs | Run rate ${n ? (runs * 6 / n).toFixed(2) : "0.00"}`;
  $("balls").replaceChildren(...balls.filter(x => x.over === b.over).map(x => {
    const el = document.createElement("b");
    el.textContent = x.wicket ? "W" : x.extra === "wide" ? "Wd" : x.extra === "noball" ? "Nb" : x.runs;
    el.className = x.wicket ? "out" : x.runs === 6 ? "six" : x.runs === 4 ? "four" : "";
    return el;
  }));
  updatePicks();
}
const nextOver = () => (balls.at(-1)?.over || 0) + 1;
function updatePicks() {
  const over = nextOver(), done = picked === `${innings}.${over}`;
  $("predTitle").textContent = `Predict over ${over}`;
  document.querySelectorAll("#picks button").forEach(btn => {
    btn.disabled = done;
    if (!done) btn.setAttribute("aria-pressed", "false");
  });
}

async function catchUp() {
  const { balls: missed } = await api(`${API}/balls?since=${lastSeq}`);
  missed.forEach(addBall);
}
function connect() {
  const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws?matchId=${MATCH}&since=${lastSeq}`);
  ws.onopen = () => { retry = 1000; $("conn").textContent = "● Live"; };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.type === "ball") addBall(m);
    // "commentary" and "chat" message types are assumptions for your server.
    if (m.type === "commentary") { const b = balls.find(x => x.seq === m.ballSeq); if (b) setLine($(`b${b.seq}`), b, m.text); }
    if (m.type === "chat") addItem($("messages"), `${m.name}: ${m.text}`);
  };
  ws.onclose = () => {
    $("conn").textContent = "Reconnecting…";
    setTimeout(connect, retry);
    retry = Math.min(retry * 2, 10000);
  };
}

function route() {
  const view = document.querySelector(`[data-view="${location.hash.slice(1)}"]`) ? location.hash.slice(1) : "match";
  document.querySelectorAll("[data-view]").forEach(s => s.hidden = s.dataset.view !== view);
  document.querySelectorAll("nav a").forEach(a => a.hash === `#${view}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  $("title").textContent = document.querySelector(`nav a[href="#${view}"] span`).textContent;
  if (view === "predict") loadBoard();
}
async function loadBoard() {
  try {
    const data = await api(`${API}/leaderboard`);
    const rows = data.leaderboard || data;
    if (!rows.length) return;
    $("board").replaceChildren();
    rows.forEach((r, i) => addItem($("board"), `${i + 1}. ${r.name}: ${r.points} pts`));
  } catch (e) { $("board").textContent = e.message; }
}
function showUser() {
  $("who").textContent = user ? `Logged in as ${user.name} (${user.role || "fan"})` : "You are not logged in.";
  $("simulate").hidden = user?.role !== "admin";   // the server must also enforce this
}

$("picks").onclick = async e => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const over = nextOver();
  try {
    await api(`${API}/predictions`, { innings, over, bucket: btn.dataset.b });
    picked = `${innings}.${over}`;
    updatePicks();
    btn.setAttribute("aria-pressed", "true");
    $("predMsg").textContent = `Saved ${btn.dataset.b} for over ${over}.`;
  } catch (err) { $("predMsg").textContent = err.message; }
};
function onSubmit(id, out, run) {
  $(id).onsubmit = async e => {
    e.preventDefault();
    const form = e.target, button = e.submitter || form.querySelector("button");
    button.disabled = true;
    $(out).textContent = "Please wait…";
    try { await run(Object.fromEntries(new FormData(form)), form, button); }
    catch (err) { $(out).textContent = err.message; }
    button.disabled = false;
  };
}
onSubmit("chatForm", "chatMsg", async (d, form) => { await api(`${API}/chat`, d); form.reset(); $("chatMsg").textContent = ""; });
onSubmit("askForm", "answer", async d => { $("answer").textContent = (await api(`${API}/ask`, d)).answer; });
onSubmit("authForm", "who", async (d, form, button) => {
  ({ token, user } = await api(`/api/auth/${button.value}`, d));
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
  showUser();
});
$("logout").onclick = () => { localStorage.clear(); token = user = null; showUser(); };
$("simulate").onclick = () => api(`${API}/simulate`, {}).catch(e => { $("error").textContent = e.message; $("error").hidden = false; });

window.onhashchange = route;
route(); showUser();

if (DEMO) {
  $("conn").textContent = "● Preview with sample balls";
  let seq = 0, n = 0;
  setInterval(() => {
    const runs = [0, 1, 1, 2, 4, 6][Math.floor(Math.random() * 6)];
    addBall({ seq: ++seq, innings: 1, over: Math.floor(n / 6) + 1, ball: n % 6 + 1, runs, batter: "A. Rao", bowler: "L. Grant" });
    n = (n + 1) % 120;
    if (!n) balls = [];
  }, 3000);
} else {
  catchUp().catch(e => { $("error").textContent = e.message; $("error").hidden = false; }).finally(connect);
}
