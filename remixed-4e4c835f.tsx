import { useState, useEffect, useCallback, useRef } from "react";

const STORAGE_KEY = "gp-sessions-v5";
const LB_KEY = "gp-lb-v5";
const PLAYERS_KEY = "gp-players-v5";
const DEVICE_KEY = "gp-device-id-v1";

async function loadSessions() { try { const r = await window.storage.get(STORAGE_KEY, true); return r ? JSON.parse(r.value) : []; } catch { return []; } }
async function saveSessions(d) { try { await window.storage.set(STORAGE_KEY, JSON.stringify(d), true); } catch {} }
async function loadLB() { try { const r = await window.storage.get(LB_KEY, true); return r ? JSON.parse(r.value) : []; } catch { return []; } }
async function saveLB(d) { try { await window.storage.set(LB_KEY, JSON.stringify(d), true); } catch {} }
async function loadPlayers() { try { const r = await window.storage.get(PLAYERS_KEY, true); return r ? JSON.parse(r.value) : []; } catch { return []; } }
async function savePlayers(d) { try { await window.storage.set(PLAYERS_KEY, JSON.stringify(d), true); } catch {} }

const uid = () => Math.random().toString(36).slice(2, 9);
const deviceUid = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
const getDeviceId = () => {
  try {
    let id = window.localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = deviceUid();
      window.localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return deviceUid();
  }
};
const nowISO = () => {
  const d = new Date();
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }) + " IST";
};
const showTimestamp = (value) => {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST";
};

function buildLBFromSessions(sessions) {
  const best = new Map();
  sessions.forEach(s => {
    const key = `${s.device_id || s.player}:${s.game}`;
    const existing = best.get(key);
    if (!existing || s.score > existing.best_score) {
      best.set(key, {
        device_id: s.device_id,
        player: s.player,
        gender: s.gender,
        game: s.game,
        best_score: s.score,
        last_played: s.timestamp
      });
    }
  });
  return [...best.values()];
}

function makeCSV(sessions) {
  if (!sessions.length) return "";
  const keys = [...new Set(sessions.flatMap(s => Object.keys(s)))];
  const esc = v => { if (v == null) return ""; const s = Array.isArray(v) ? v.join("|") : String(v); return (s.includes(",") || s.includes('"') || s.includes("\n")) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [keys.join(","), ...sessions.map(s => keys.map(k => esc(s[k])).join(","))].join("\n");
}

// ── REACTION ──────────────────────────────────────────────────────────────────
function ReactionGame({ onFinish }) {
  const [phase, setPhase] = useState("idle");
  const [times, setTimes] = useState([]);
  const [startMs, setStartMs] = useState(null);
  const timer = useRef(null);
  const ROUNDS = 5;
  const go = useCallback(() => { setPhase("wait"); timer.current = setTimeout(() => { setStartMs(Date.now()); setPhase("go"); }, 1500 + Math.random() * 3000); }, []);
  const click = () => {
    if (phase === "idle") { go(); return; }
    if (phase === "wait") { clearTimeout(timer.current); setPhase("idle"); return; }
    if (phase === "go") {
      const rt = Date.now() - startMs, nt = [...times, rt]; setTimes(nt);
      if (nt.length >= ROUNDS) { setPhase("result"); const avg = Math.round(nt.reduce((a, b) => a + b, 0) / nt.length); onFinish({ score: Math.max(0, 1000 - avg), meta: { avg_ms: avg, best_ms: Math.min(...nt), rounds: nt.length } }); }
      else setPhase("idle");
    }
  };
  return (
    <div style={{ textAlign: "center" }}>
      <p style={{ color: "#a0aec0", marginBottom: 12 }}>Round {Math.min(times.length + 1, ROUNDS)}/{ROUNDS} — Click when GREEN</p>
      <div onClick={click} style={{ width: 220, height: 220, borderRadius: 16, margin: "0 auto 16px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 700, background: phase === "go" ? "#22c55e" : phase === "wait" ? "#ef4444" : "#2d3748", color: "#fff", boxShadow: phase === "go" ? "0 0 40px #22c55e88" : "none", transition: "background 0.1s" }}>
        {phase === "idle" && (times.length === 0 ? "Tap to Start" : "Next Round")}{phase === "wait" && "Wait…"}{phase === "go" && "CLICK!"}{phase === "result" && "Done!"}
      </div>
      <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap" }}>
        {times.map((t, i) => <span key={i} style={{ background: "#2d3748", padding: "3px 9px", borderRadius: 20, color: "#68d391", fontSize: 11 }}>#{i + 1}: {t}ms</span>)}
      </div>
    </div>
  );
}

// ── MEMORY ────────────────────────────────────────────────────────────────────
function MemoryGame({ onFinish }) {
  const EM = ["🎮", "🚀", "🎯", "🔥", "⚡", "💎", "🌈", "🎪"];
  const mk = () => { const p = [...EM, ...EM].map((e, i) => ({ id: i, e, f: false, m: false })); for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return p; };
  const [cards, setCards] = useState(mk), [sel, setSel] = useState([]), [moves, setMoves] = useState(0), [matches, setMatches] = useState(0), [t0] = useState(Date.now());
  const flip = (id) => {
    if (sel.length === 2) return; const c = cards.find(x => x.id === id); if (!c || c.f || c.m) return;
    const nc = cards.map(x => x.id === id ? { ...x, f: true } : x); setCards(nc); const ns = [...sel, id]; setSel(ns);
    if (ns.length === 2) {
      setMoves(m => m + 1); const [a, b] = ns.map(s => nc.find(x => x.id === s));
      if (a.e === b.e) { const mc = nc.map(x => ns.includes(x.id) ? { ...x, m: true } : x); setCards(mc); setSel([]); const nm = matches + 1; setMatches(nm); if (nm === EM.length) { const el = Date.now() - t0; onFinish({ score: Math.max(0, 1000 - (moves + 1) * 20 - Math.round(el / 100)), meta: { moves: moves + 1, time_ms: el, pairs: EM.length } }); } }
      else { setTimeout(() => { setCards(p => p.map(x => ns.includes(x.id) ? { ...x, f: false } : x)); setSel([]); }, 800); }
    }
  };
  return (
    <div style={{ textAlign: "center" }}>
      <p style={{ color: "#a0aec0", marginBottom: 12 }}>Moves: {moves} | Matched: {matches}/{EM.length}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8, maxWidth: 272, margin: "0 auto" }}>
        {cards.map(c => <div key={c.id} onClick={() => flip(c.id)} style={{ height: 56, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, cursor: "pointer", background: c.m ? "#22543d" : c.f ? "#2b6cb0" : "#2d3748", border: `2px solid ${c.m ? "#48bb78" : "#4a5568"}` }}>{(c.f || c.m) ? c.e : "?"}</div>)}
      </div>
    </div>
  );
}

// ── MATH ──────────────────────────────────────────────────────────────────────
function MathGame({ onFinish }) {
  const TOTAL = 10;
  const gen = () => { const ops = ["+", "-", "×"], op = ops[Math.floor(Math.random() * 3)]; let a, b, ans; if (op === "+") { a = Math.floor(Math.random() * 50) + 1; b = Math.floor(Math.random() * 50) + 1; ans = a + b; } else if (op === "-") { a = Math.floor(Math.random() * 50) + 20; b = Math.floor(Math.random() * 20) + 1; ans = a - b; } else { a = Math.floor(Math.random() * 12) + 1; b = Math.floor(Math.random() * 12) + 1; ans = a * b; } const ch = new Set([ans]); while (ch.size < 4) ch.add(ans + Math.floor(Math.random() * 20) - 10); return { a, b, op, ans, ch: [...ch].sort(() => Math.random() - 0.5) }; };
  const [q, setQ] = useState(gen), [num, setNum] = useState(0), [correct, setCorrect] = useState(0), [fb, setFb] = useState(null), [t0] = useState(Date.now());
  const ans = (c) => { if (fb) return; const ok = c === q.ans; setFb(ok ? "✅" : `❌ ${q.ans}`); const nc = correct + (ok ? 1 : 0); if (ok) setCorrect(nc); setTimeout(() => { setFb(null); const nx = num + 1; setNum(nx); if (nx >= TOTAL) onFinish({ score: nc * 10, meta: { correct: nc, wrong: TOTAL - nc, time_ms: Date.now() - t0, total: TOTAL } }); else setQ(gen()); }, 600); };
  return (
    <div style={{ textAlign: "center" }}>
      <p style={{ color: "#a0aec0", marginBottom: 12 }}>Q {num + 1}/{TOTAL} | ✅ {correct}</p>
      <div style={{ fontSize: 38, fontWeight: 800, color: "#f6e05e", marginBottom: 18, minHeight: 50 }}>{fb || `${q.a} ${q.op} ${q.b} = ?`}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, maxWidth: 250, margin: "0 auto" }}>
        {q.ch.map((c, i) => <button key={i} onClick={() => ans(c)} style={{ padding: "13px 0", borderRadius: 10, border: "2px solid #4a5568", cursor: "pointer", background: "#2d3748", color: "#e2e8f0", fontSize: 20, fontWeight: 700, fontFamily: "inherit" }}>{c}</button>)}
      </div>
    </div>
  );
}

// ── WORD ──────────────────────────────────────────────────────────────────────
function WordGame({ onFinish }) {
  const ALL = ["python", "data", "science", "pandas", "numpy", "matrix", "vector", "array", "model", "graph", "apple", "brain", "cloud", "dream", "earth", "flame", "grace", "heart", "index", "joker"];
  const TOTAL = 5;
  const sc = w => { const a = w.split(""); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.join(""); };
  const nw = () => { const w = ALL[Math.floor(Math.random() * ALL.length)]; return { word: w, sc: sc(w) }; };
  const [cur, setCur] = useState(nw), [inp, setInp] = useState(""), [correct, setCorrect] = useState(0), [num, setNum] = useState(0), [fb, setFb] = useState(null), [t0] = useState(Date.now());
  const sub = () => { if (fb) return; const ok = inp.trim().toLowerCase() === cur.word; setFb(ok ? `✅ "${cur.word}"` : `❌ "${cur.word}"`); const nc = correct + (ok ? 1 : 0); if (ok) setCorrect(nc); setInp(""); setTimeout(() => { setFb(null); const nx = num + 1; setNum(nx); if (nx >= TOTAL) onFinish({ score: nc * 20, meta: { correct: nc, wrong: TOTAL - nc, time_ms: Date.now() - t0, total: TOTAL } }); else setCur(nw()); }, 900); };
  return (
    <div style={{ textAlign: "center" }}>
      <p style={{ color: "#a0aec0", marginBottom: 12 }}>Word {num + 1}/{TOTAL} | ✅ {correct}</p>
      <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: 8, color: "#f6e05e", marginBottom: 8, minHeight: 44 }}>{fb || cur.sc.toUpperCase()}</div>
      <p style={{ color: "#718096", fontSize: 12, marginBottom: 12 }}>Unscramble the letters</p>
      <input value={inp} onChange={e => setInp(e.target.value)} onKeyDown={e => e.key === "Enter" && sub()} placeholder="Type answer…" autoFocus style={{ background: "#2d3748", border: "2px solid #4a5568", borderRadius: 10, padding: "10px 14px", color: "#e2e8f0", fontSize: 17, outline: "none", width: 210, marginBottom: 12, fontFamily: "inherit" }} />
      <br />
      <button onClick={sub} style={{ background: "#805ad5", border: "none", borderRadius: 10, padding: "10px 26px", color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer", fontFamily: "inherit" }}>Submit</button>
    </div>
  );
}

const GAMES = [
  { id: "reaction", name: "Reaction Time", emoji: "⚡", desc: "Click when screen turns green", color: "#22c55e", Component: ReactionGame },
  { id: "memory", name: "Memory Match", emoji: "🧠", desc: "Match all emoji pairs", color: "#3b82f6", Component: MemoryGame },
  { id: "math", name: "Math Blitz", emoji: "🔢", desc: "Solve 10 math questions", color: "#f59e0b", Component: MathGame },
  { id: "word", name: "Word Scramble", emoji: "📝", desc: "Unscramble 5 words", color: "#a855f7", Component: WordGame },
];

// ── CSV WINDOW ─────────────────────────────────────────────────────────────────
function CsvWindow({ sessions, onClose, onDeleteSession, onClearSessions }) {
  const csv = makeCSV(sessions);
  const [copied, setCopied] = useState(false);
  const rows = csv ? csv.split("\n") : [];
  const keys = rows[0] ? rows[0].split(",").map(h => h.replace(/"/g, "")) : [];

  if (!sessions.length) return (
    <div style={overlay}>
      <div style={win}>
        <WinBar title="📋 Export Data" onClose={onClose} />
        <div style={{ padding: 24, textAlign: "center", color: "#718096" }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>🎮</div>
          <p>No sessions yet — play some games first!</p>
        </div>
      </div>
    </div>
  );

  return (
    <div style={overlay}>
      <div style={{ ...win, maxWidth: 620, maxHeight: "80vh" }}>
        <WinBar title={`📋 CSV Data  (${sessions.length} rows)`} onClose={onClose} />
        <div style={{ padding: "12px 16px", background: "#0d1117", borderBottom: "1px solid #2d3748", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <p style={{ color: "#a0aec0", fontSize: 11, margin: 0 }}>{sessions.length} rows ready to export</p>
          <button onClick={() => {
            const ta = document.createElement("textarea");
            ta.value = csv; ta.style.position = "fixed"; ta.style.opacity = "0";
            document.body.appendChild(ta); ta.focus(); ta.select();
            try { document.execCommand("copy"); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch(e) {}
            document.body.removeChild(ta);
          }} style={{ background: copied ? "#276749" : "#2b6cb0", border: `1px solid ${copied ? "#22543d" : "#2c5282"}`, borderRadius: 8, padding: "8px 18px", color: copied ? "#9ae6b4" : "#90cdf4", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}>
            {copied ? "✅ Copied!" : "📋 Copy CSV"}
          </button>
          <button onClick={() => {
            if (window.confirm("Delete all CSV rows? This cannot be undone.")) onClearSessions();
          }} style={{ background: "#742a2a", border: "1px solid #9b2c2c", borderRadius: 8, padding: "8px 20px", color: "#fed7d7", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
            Delete All Rows
          </button>
        </div>
        <div style={{ overflowY: "auto", flex: 1 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11, fontFamily: "monospace" }}>
            <thead>
              <tr>
                {keys.map((h, i) => (
                  <th key={i} style={{ background: "#1a202c", color: "#f6e05e", padding: "6px 10px", textAlign: "left", borderBottom: "1px solid #2d3748", whiteSpace: "nowrap", position: "sticky", top: 0 }}>{h}</th>
                ))}
                <th style={{ background: "#1a202c", color: "#fc8181", padding: "6px 10px", textAlign: "left", borderBottom: "1px solid #2d3748", whiteSpace: "nowrap", position: "sticky", top: 0 }}>action</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((session, ri) => (
                <tr key={ri} style={{ background: ri % 2 === 0 ? "#0d1117" : "#111827" }}>
                  {keys.map((key, ci) => (
                    <td key={ci} style={{ padding: "5px 10px", color: "#a0aec0", borderBottom: "1px solid #1a202c", whiteSpace: "nowrap" }}>{Array.isArray(session[key]) ? session[key].join("|") : String(session[key] ?? "")}</td>
                  ))}
                  <td style={{ padding: "5px 10px", borderBottom: "1px solid #1a202c", whiteSpace: "nowrap" }}>
                    <button onClick={() => onDeleteSession(session.id)} style={{ background: "#742a2a", border: "1px solid #9b2c2c", borderRadius: 6, padding: "4px 8px", color: "#fed7d7", fontWeight: 700, fontSize: 11, cursor: "pointer", fontFamily: "inherit" }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ padding: "10px 16px", borderTop: "1px solid #2d3748", background: "#0d1117", display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
          <button onClick={() => {
            const blob = new Blob([csv], { type: "text/csv" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url; a.download = "game_sessions.csv"; a.click();
            URL.revokeObjectURL(url);
          }} style={{ background: "#276749", border: "1px solid #22543d", borderRadius: 8, padding: "8px 20px", color: "#9ae6b4", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
            ⬇ Download CSV
          </button>
        </div>
      </div>
    </div>
  );
}

function WinBar({ title, onClose }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 16px", background: "#1a202c", borderBottom: "1px solid #2d3748", borderRadius: "14px 14px 0 0" }}>
      <span style={{ color: "#e2e8f0", fontWeight: 700, fontSize: 14 }}>{title}</span>
      <button onClick={onClose} style={{ background: "#ef4444", border: "none", borderRadius: 6, width: 24, height: 24, color: "#fff", cursor: "pointer", fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
    </div>
  );
}

const overlay = { position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 };
const win = { background: "#171923", border: "1px solid #2d3748", borderRadius: 14, width: "100%", display: "flex", flexDirection: "column", boxShadow: "0 20px 60px rgba(0,0,0,0.8)", maxHeight: "85vh" };
const kbd = { background: "#2d3748", padding: "1px 6px", borderRadius: 4, border: "1px solid #4a5568", color: "#e2e8f0", fontSize: 11 };

// ── MAIN ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen] = useState("login");
  const [deviceId, setDeviceId] = useState("");
  const [player, setPlayer] = useState("");
  const [gender, setGender] = useState("male");
  const [nameInput, setNameInput] = useState("");
  const [genderInput, setGenderInput] = useState("male");
  const [selGame, setSelGame] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [lb, setLb] = useState([]);
  const [players, setPlayers] = useState([]); // {name, gender, joined}
  const [lastResult, setLastResult] = useState(null);
  const [tab, setTab] = useState("sessions");
  const [showCsv, setShowCsv] = useState(false);

  useEffect(() => {
    setDeviceId(getDeviceId());
    const load = async () => {
      setSessions(await loadSessions());
      setLb(await loadLB());
      setPlayers(await loadPlayers());
    };
    load();
    const iv = setInterval(load, 4000);
    return () => clearInterval(iv);
  }, []);

  const login = async () => {
    const n = nameInput.trim();
    if (!n) return;
    setPlayer(n);
    setGender(genderInput);
    // Register player in shared store
    const existing = await loadPlayers();
    const did = deviceId || getDeviceId();
    const alreadyIn = existing.find(p => p.device_id === did);
    if (!alreadyIn) {
      const updated = [...existing, { device_id: did, name: n, gender: genderInput, joined: nowISO(), last_seen: nowISO() }];
      await savePlayers(updated);
      setPlayers(updated);
    } else if (alreadyIn.name !== n || alreadyIn.gender !== genderInput) {
      const updated = existing.map(p => p.device_id === did ? { ...p, name: n, gender: genderInput, last_seen: nowISO() } : p);
      await savePlayers(updated);
      setPlayers(updated);
    } else {
      const updated = existing.map(p => p.device_id === did ? { ...p, last_seen: nowISO() } : p);
      await savePlayers(updated);
      setPlayers(updated);
    }
    setScreen("lobby");
  };

  const logout = () => {
    setPlayer("");
    setGender("male");
    setNameInput("");
    setGenderInput("male");
    setSelGame(null);
    setLastResult(null);
    setShowCsv(false);
    setScreen("login");
  };

  const finish = async ({ score, meta }) => {
    const did = deviceId || getDeviceId();
    const s = { id: uid(), device_id: did, player, gender, game: selGame.id, score, timestamp: nowISO(), ...meta };
    const ns = [...sessions, s]; setSessions(ns); await saveSessions(ns);
    const nl = [...lb], idx = nl.findIndex(e => e.device_id === did && e.game === selGame.id);
    const entry = { device_id: did, player, gender, game: selGame.id, best_score: score, last_played: nowISO() };
    if (idx < 0 || score > nl[idx].best_score) { if (idx >= 0) nl[idx] = entry; else nl.push(entry); await saveLB(nl); setLb(nl); }
    setLastResult(s); setScreen("result");
  };

  const replaceSessions = async (nextSessions) => {
    const nextLb = buildLBFromSessions(nextSessions);
    setSessions(nextSessions);
    setLb(nextLb);
    await saveSessions(nextSessions);
    await saveLB(nextLb);
  };

  const deleteSession = async (id) => {
    await replaceSessions(sessions.filter(s => s.id !== id));
  };

  const clearSessions = async () => {
    await replaceSessions([]);
  };

  // ── LOGIN ────────────────────────────────────────────────────────────────
  if (screen === "login") return (
    <div style={S.page}>
      <div style={S.card}>
        <div style={{ fontSize: 50, textAlign: "center", marginBottom: 4 }}>🕹️</div>
        <h1 style={S.title}>ARCADE PORTAL</h1>
        <p style={{ color: "#718096", textAlign: "center", marginBottom: 24, fontSize: 13 }}>Mini-games · Leaderboard · Data export</p>

        <label style={S.label}>Your Name</label>
        <input value={nameInput} onChange={e => setNameInput(e.target.value)} onKeyDown={e => e.key === "Enter" && login()}
          placeholder="Enter player name…" style={S.input} autoFocus />

        <label style={S.label}>Gender</label>
        <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
          {[["male", "♂ Male", "#3b82f6"], ["female", "♀ Female", "#ec4899"]].map(([val, label, col]) => (
            <label key={val} style={{
              flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              padding: "10px 0", borderRadius: 10, cursor: "pointer",
              background: genderInput === val ? col + "22" : "#2d3748",
              border: `2px solid ${genderInput === val ? col : "#4a5568"}`,
              color: genderInput === val ? col : "#718096",
              fontWeight: genderInput === val ? 700 : 400,
              fontSize: 14, transition: "all 0.2s"
            }}>
              <input type="radio" name="gender" value={val} checked={genderInput === val}
                onChange={() => setGenderInput(val)} style={{ display: "none" }} />
              <span style={{ fontSize: 18 }}>{val === "male" ? "👨" : "👩"}</span>
              {label}
            </label>
          ))}
        </div>

        <button onClick={login} style={S.btn}>JOIN PORTAL →</button>
        <p style={{ color: "#4a5568", fontSize: 11, textAlign: "center", marginTop: 12 }}>
          {sessions.length} sessions · Active player appears after login
        </p>
      </div>
    </div>
  );

  // ── LOBBY ────────────────────────────────────────────────────────────────
  if (screen === "lobby") {
    const activePlayers = players.filter(p => p.device_id === deviceId && p.name === player);
    return (
    <div style={S.page}>
      {showCsv && <CsvWindow sessions={sessions} onClose={() => setShowCsv(false)} onDeleteSession={deleteSession} onClearSessions={clearSessions} />}
      <div style={{ ...S.card, maxWidth: 460 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 28 }}>{gender === "male" ? "👨" : "👩"}</span>
            <div>
              <h2 style={{ color: "#f6e05e", fontSize: 18, margin: 0 }}>{player}</h2>
              <p style={{ color: gender === "male" ? "#3b82f6" : "#ec4899", margin: 0, fontSize: 11, fontWeight: 700 }}>
                {gender === "male" ? "♂ Male" : "♀ Female"}
              </p>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={() => setScreen("leaderboard")} style={S.smallBtn}>🏆</button>
            <button onClick={() => setScreen("data")} style={S.smallBtn}>📊</button>
            <button onClick={logout} style={{ ...S.smallBtn, color: "#fc8181" }}>Logout</button>
          </div>
        </div>

        {/* Online Players */}
        <div style={{ background: "#0d1117", borderRadius: 12, padding: "10px 12px", marginBottom: 16, border: "1px solid #2d3748" }}>
          <p style={{ color: "#718096", fontSize: 11, margin: "0 0 8px", fontWeight: 700, letterSpacing: 1 }}>🟢 PLAYERS IN LOBBY</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {activePlayers.length === 0
              ? <span style={{ color: "#4a5568", fontSize: 12 }}>No players yet</span>
              : activePlayers.map((p, i) => (
                <div key={i} style={{
                  display: "flex", alignItems: "center", gap: 6,
                  background: p.name === player ? (p.gender === "male" ? "#1e3a5f" : "#4a1942") : "#1a202c",
                  border: `1px solid ${p.name === player ? (p.gender === "male" ? "#3b82f6" : "#ec4899") : "#2d3748"}`,
                  borderRadius: 20, padding: "4px 10px"
                }}>
                  <span style={{ fontSize: 16 }}>{p.gender === "male" ? "👨" : "👩"}</span>
                  <span style={{ fontSize: 12, color: p.name === player ? "#e2e8f0" : "#a0aec0", fontWeight: p.name === player ? 700 : 400 }}>
                    {p.name}{p.name === player ? " (you)" : ""}
                  </span>
                  <span style={{ fontSize: 10, color: p.gender === "male" ? "#3b82f6" : "#ec4899" }}>
                    {p.gender === "male" ? "♂" : "♀"}
                  </span>
                </div>
              ))}
          </div>
        </div>

        {/* Games Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
          {GAMES.map(g => (
            <div key={g.id} onClick={() => { setSelGame(g); setScreen("game"); }} style={{ background: `linear-gradient(135deg,#1a202c,${g.color}22)`, border: `2px solid ${g.color}55`, borderRadius: 14, padding: "14px 12px", cursor: "pointer", textAlign: "center" }}>
              <div style={{ fontSize: 26, marginBottom: 5 }}>{g.emoji}</div>
              <div style={{ color: g.color, fontWeight: 700, fontSize: 13 }}>{g.name}</div>
              <div style={{ color: "#718096", fontSize: 11, marginTop: 2 }}>{g.desc}</div>
            </div>
          ))}
        </div>

        <div style={{ padding: "8px 12px", background: "#0d1117", borderRadius: 10, border: "1px solid #2d3748" }}>
          <p style={{ color: "#718096", fontSize: 11, margin: 0 }}>Your games: {sessions.filter(s => s.player === player).length} · Total sessions: {sessions.length}</p>
        </div>
      </div>
    </div>
    );
  }

  // ── GAME ─────────────────────────────────────────────────────────────────
  if (screen === "game") {
    const G = selGame.Component;
    return (
      <div style={S.page}>
        <div style={S.card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <span style={{ color: "#e2e8f0", fontWeight: 700, fontSize: 16 }}>{selGame.emoji} {selGame.name}</span>
            <button onClick={() => setScreen("lobby")} style={{ ...S.smallBtn, color: "#fc8181" }}>✕ Quit</button>
          </div>
          <G onFinish={finish} />
        </div>
      </div>
    );
  }

  // ── RESULT ───────────────────────────────────────────────────────────────
  if (screen === "result") return (
    <div style={S.page}>
      <div style={S.card}>
        <div style={{ fontSize: 46, textAlign: "center" }}>🎉</div>
        <h2 style={{ color: "#f6e05e", textAlign: "center", margin: "8px 0 4px" }}>Game Over!</h2>
        <p style={{ color: "#718096", textAlign: "center", marginBottom: 16 }}>{selGame?.name} · {player}</p>
        <div style={{ background: "#1a202c", borderRadius: 12, padding: 16, marginBottom: 16 }}>
          <div style={{ textAlign: "center", marginBottom: 12 }}>
            <span style={{ fontSize: 44, fontWeight: 800, color: "#f6e05e" }}>{lastResult?.score}</span>
            <span style={{ color: "#718096", marginLeft: 6 }}>pts</span>
          </div>
          {lastResult && Object.entries(lastResult).filter(([k]) => !["id", "player", "gender", "game", "score", "timestamp"].includes(k)).map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", color: "#a0aec0", fontSize: 12, marginBottom: 3 }}>
              <span>{k.replace(/_/g, " ")}</span>
              <span style={{ color: "#e2e8f0" }}>{Array.isArray(v) ? v.join(", ") : String(v)}</span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={() => setScreen("game")} style={{ ...S.btn, flex: 1, background: "#2d3748" }}>▶ Again</button>
          <button onClick={() => setScreen("lobby")} style={{ ...S.btn, flex: 1 }}>🏠 Lobby</button>
        </div>
      </div>
    </div>
  );

  // ── LEADERBOARD ──────────────────────────────────────────────────────────
  if (screen === "leaderboard") return (
    <div style={S.page}>
      <div style={S.card}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16 }}>
          <h2 style={{ color: "#f6e05e", margin: 0 }}>🏆 Leaderboard</h2>
          <button onClick={() => setScreen("lobby")} style={S.smallBtn}>← Back</button>
        </div>
        {GAMES.map(g => {
          const top = lb.filter(e => e.game === g.id).sort((a, b) => b.best_score - a.best_score).slice(0, 5);
          return (
            <div key={g.id} style={{ marginBottom: 16 }}>
              <h3 style={{ color: g.color, marginBottom: 6, fontSize: 13 }}>{g.emoji} {g.name}</h3>
              {!top.length ? <p style={{ color: "#4a5568", fontSize: 12 }}>No scores yet</p> :
                top.map((e, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#1a202c", padding: "6px 12px", borderRadius: 8, marginBottom: 4 }}>
                    <span style={{ color: ["#f6e05e", "#a0aec0", "#c97b3a"][i] || "#718096", display: "flex", alignItems: "center", gap: 6 }}>
                      {["🥇", "🥈", "🥉"][i] || `#${i + 1}`}
                      <span style={{ fontSize: 14 }}>{e.gender === "male" ? "👨" : "👩"}</span>
                      {e.player}
                    </span>
                    <span style={{ color: "#e2e8f0", fontWeight: 700 }}>{e.best_score}</span>
                  </div>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );

  // ── DATA ──────────────────────────────────────────────────────────────────
  if (screen === "data") {
    const playerGroups = [...sessions.reduce((m, s) => {
      const key = s.device_id || `name:${s.player}`;
      if (!m.has(key)) m.set(key, []);
      m.get(key).push(s);
      return m;
    }, new Map()).entries()];
    return (
      <div style={S.page}>
        {showCsv && <CsvWindow sessions={sessions} onClose={() => setShowCsv(false)} onDeleteSession={deleteSession} onClearSessions={clearSessions} />}
        <div style={S.card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ color: "#f6e05e", margin: 0, fontSize: 17 }}>📊 Data</h2>
            <div style={{ display: "flex", gap: 6 }}>
              <button onClick={() => setShowCsv(true)} style={{ ...S.smallBtn, background: "#276749", borderColor: "#22543d", color: "#9ae6b4", fontWeight: 700 }}>📋 View CSV</button>
              <button onClick={() => setScreen("lobby")} style={S.smallBtn}>← Back</button>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
            {["sessions", "players", "analytics"].map(t => (
              <button key={t} onClick={() => setTab(t)} style={{ ...S.smallBtn, flex: 1, textTransform: "capitalize", background: tab === t ? "#553c9a" : "#2d3748", borderColor: tab === t ? "#805ad5" : "#4a5568", color: tab === t ? "#e2e8f0" : "#a0aec0" }}>{t}</button>
            ))}
          </div>
          {tab === "sessions" && (
            <div>
              <p style={{ color: "#718096", fontSize: 11, marginBottom: 8 }}>{sessions.length} total sessions</p>
              <div style={{ maxHeight: 300, overflowY: "auto" }}>
                {!sessions.length ? <p style={{ color: "#4a5568", textAlign: "center", marginTop: 20 }}>No sessions yet</p> :
                  [...sessions].reverse().slice(0, 50).map((s, i) => (
                    <div key={i} style={{ background: "#1a202c", borderRadius: 8, padding: "6px 10px", marginBottom: 4, fontSize: 11 }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "#a0aec0" }}>
                          {s.gender === "male" ? "👨" : "👩"} <b style={{ color: "#e2e8f0" }}>{s.player}</b> · {GAMES.find(g => g.id === s.game)?.emoji} {s.game}
                        </span>
                        <span style={{ color: "#f6e05e", fontWeight: 700 }}>{s.score}pts</span>
                      </div>
                      <div style={{ color: "#4a5568", marginTop: 1 }}>{showTimestamp(s.timestamp)}</div>
                    </div>
                  ))}
              </div>
            </div>
          )}
          {tab === "players" && (
            <div>
              {!playerGroups.length ? <p style={{ color: "#4a5568", textAlign: "center", marginTop: 20 }}>No players yet</p> :
                playerGroups.map(([id, ps]) => {
                  const p = ps[ps.length - 1]?.player || "Unknown";
                  const pg = ps[0]?.gender || "male";
                  return (
                    <div key={id} style={{ background: "#1a202c", borderRadius: 8, padding: "9px 12px", marginBottom: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3, alignItems: "center" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontSize: 16 }}>{pg === "male" ? "👨" : "👩"}</span>
                          <span style={{ color: "#e2e8f0", fontWeight: 700 }}>{p}</span>
                          <span style={{ color: pg === "male" ? "#3b82f6" : "#ec4899", fontSize: 10 }}>{pg === "male" ? "♂" : "♀"}</span>
                          {id === deviceId && <span style={{ color: "#805ad5", fontSize: 10 }}>(this device)</span>}
                        </span>
                        <span style={{ color: "#68d391", fontSize: 11 }}>{ps.length} games</span>
                      </div>
                      <div style={{ display: "flex", gap: 12, fontSize: 11, color: "#a0aec0" }}>
                        <span>Avg: <b style={{ color: "#f6e05e" }}>{Math.round(ps.reduce((a, b) => a + b.score, 0) / ps.length)}</b></span>
                        <span>Best: <b style={{ color: "#f6e05e" }}>{Math.max(...ps.map(s => s.score))}</b></span>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
          {tab === "analytics" && (
            <div>
              {GAMES.map(g => {
                const gs = sessions.filter(s => s.game === g.id);
                const avg = gs.length ? Math.round(gs.reduce((a, b) => a + b.score, 0) / gs.length) : 0;
                const pct = sessions.length ? (gs.length / sessions.length * 100).toFixed(0) : 0;
                return (
                  <div key={g.id} style={{ marginBottom: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 3 }}>
                      <span style={{ color: "#e2e8f0" }}>{g.emoji} {g.name}</span>
                      <span style={{ color: "#a0aec0" }}>{gs.length} plays · avg {avg}pts</span>
                    </div>
                    <div style={{ background: "#2d3748", borderRadius: 6, height: 7 }}>
                      <div style={{ height: "100%", borderRadius: 6, background: g.color, width: `${pct}%`, transition: "width 0.5s" }} />
                    </div>
                  </div>
                );
              })}
              <div style={{ marginTop: 14, background: "#0d1117", borderRadius: 8, padding: "10px 12px", border: "1px solid #2d3748" }}>
                <p style={{ color: "#805ad5", fontSize: 11, fontWeight: 700, margin: "0 0 6px" }}>🐍 pandas EDA:</p>
                <pre style={{ color: "#68d391", fontSize: 10, margin: 0, lineHeight: 1.7 }}>{`import pandas as pd
df = pd.read_csv("game_sessions.csv")
print(df.groupby(["game","gender"])["score"].mean())
print(df.groupby("player")["score"].describe())`}</pre>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
}

const S = {
  page: { minHeight: "100vh", background: "linear-gradient(135deg,#0d1117 0%,#1a1f2e 50%,#0d1117 100%)", display: "flex", alignItems: "flex-start", justifyContent: "center", fontFamily: "'Courier New',monospace", padding: "24px 16px" },
  card: { background: "#171923", border: "1px solid #2d3748", borderRadius: 20, padding: "26px 20px", width: "100%", maxWidth: 420, boxShadow: "0 0 60px #805ad522" },
  title: { textAlign: "center", color: "#f6e05e", fontSize: 25, fontWeight: 800, letterSpacing: 4, margin: "0 0 4px" },
  label: { display: "block", color: "#a0aec0", fontSize: 11, fontWeight: 700, letterSpacing: 1, marginBottom: 6, textTransform: "uppercase" },
  input: { width: "100%", background: "#2d3748", border: "2px solid #4a5568", borderRadius: 10, padding: "12px 14px", color: "#e2e8f0", fontSize: 16, outline: "none", marginBottom: 16, boxSizing: "border-box", fontFamily: "inherit" },
  btn: { width: "100%", background: "#553c9a", border: "none", borderRadius: 10, padding: "12px 0", color: "#fff", fontWeight: 800, fontSize: 14, cursor: "pointer", letterSpacing: 1, fontFamily: "inherit" },
  smallBtn: { background: "#2d3748", border: "1px solid #4a5568", borderRadius: 8, padding: "6px 11px", color: "#a0aec0", fontSize: 12, cursor: "pointer", fontFamily: "inherit" },
};
