import { useState, useEffect, useRef } from "react";

const SCREENS = {
  LOGIN: "login",
  HOME: "home",
  // Booking flow
  SITE_MAP: "site_map",
  SITE_DETAIL: "site_detail",
  SLOT_PICKER: "slot_picker",
  BOOKING_CONFIRM: "booking_confirm",
  // Session flow
  SESSION_DETAIL: "session_detail",
  CHARGING_ACTIVE: "charging_active",
};

const SITES = [
  { id: 1, name: "Riverside Business Park", distance: "0.4 mi", chargers: 8, available: 5, postcode: "EC1A 2BP", address: "12 Riverside Way, London" },
  { id: 2, name: "Central Retail Hub", distance: "1.1 mi", chargers: 12, available: 2, postcode: "SE1 7PB", address: "45 High Street, London" },
  { id: 3, name: "North Depot Gateway", distance: "2.3 mi", chargers: 6, available: 6, postcode: "N7 8LQ", address: "Unit 3, Depot Road, London" },
];

const BOOKED_SESSIONS = [
  { id: "CS-0042", site: "Riverside Business Park", date: "Today", time: "14:00 – 14:30", reg: "EV23 XYZ", status: "upcoming" },
  { id: "CS-0039", site: "Central Retail Hub", date: "Yesterday", time: "09:00 – 09:30", reg: "EV23 XYZ", status: "completed" },
];

// Deterministic slot availability per day offset (seeded so it looks realistic)
const getSlotsForDay = (dayOffset) => {
  const base = [
    { start: "07:00", end: "07:30" }, { start: "07:30", end: "08:00" },
    { start: "08:00", end: "08:30" }, { start: "08:30", end: "09:00" },
    { start: "09:00", end: "09:30" }, { start: "09:30", end: "10:00" },
    { start: "10:00", end: "10:30" }, { start: "10:30", end: "11:00" },
    { start: "11:00", end: "11:30" }, { start: "11:30", end: "12:00" },
    { start: "12:00", end: "12:30" }, { start: "12:30", end: "13:00" },
    { start: "13:00", end: "13:30" }, { start: "13:30", end: "14:00" },
    { start: "14:00", end: "14:30" }, { start: "14:30", end: "15:00" },
    { start: "15:00", end: "15:30" }, { start: "15:30", end: "16:00" },
  ];
  // Pseudo-random but deterministic availability per day
  const seed = [
    [1,0,1,1,1,0,1,1,1,0,1,0,1,1,1,0,1,1],
    [1,1,0,1,1,1,0,1,0,1,1,1,1,0,1,1,0,1],
    [0,1,1,1,0,1,1,0,1,1,0,1,1,1,0,1,1,1],
    [1,1,1,0,1,0,1,1,1,1,0,0,1,1,1,0,1,0],
    [1,0,1,1,1,1,0,1,1,0,1,1,0,1,1,1,0,1],
    [0,1,1,0,1,1,1,0,1,1,1,0,1,0,1,1,1,1],
    [1,1,0,1,0,1,1,1,0,1,0,1,1,1,1,0,1,1],
  ];
  const pattern = seed[Math.min(dayOffset, 6)];
  return base.map((s, i) => ({
    id: i + 1,
    time: s.start + " – " + s.end,
    available: pattern[i] === 1,
  }));
};

const getDayLabel = (offset) => {
  if (offset === 0) return "Today";
  if (offset === 1) return "Tomorrow";
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
};

const getDayShort = (offset) => {
  if (offset === 0) return "Today";
  if (offset === 1) return "Tomorrow";
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
};

// ─── Flow annotation config ───────────────────────────────────────────────────
const FLOW_LABELS = {
  [SCREENS.LOGIN]: { flow: null, step: "Entry Point" },
  [SCREENS.HOME]: { flow: null, step: "Home Dashboard" },
  [SCREENS.SITE_MAP]: { flow: "BOOKING FLOW", step: "1 of 4 — Browse Sites" },
  [SCREENS.SITE_DETAIL]: { flow: "BOOKING FLOW", step: "2 of 4 — Site Detail" },
  [SCREENS.SLOT_PICKER]: { flow: "BOOKING FLOW", step: "3 of 4 — Pick Slot & Register" },
  [SCREENS.BOOKING_CONFIRM]: { flow: "BOOKING FLOW", step: "4 of 4 — Confirmation" },
  [SCREENS.SESSION_DETAIL]: { flow: "SESSION FLOW", step: "1 of 2 — Pre-Session" },
  [SCREENS.CHARGING_ACTIVE]: { flow: "SESSION FLOW", step: "2 of 2 — Active Charge" },
};

// ─── Shared components ─────────────────────────────────────────────────────────
const PhoneFrame = ({ children, screen }) => {
  const label = FLOW_LABELS[screen];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
      {label.flow && (
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{
            background: label.flow.startsWith("BOOKING") ? "#00e5a0" : "#00b4ff",
            color: "#0a0f1a", fontSize: 10, fontWeight: 700, padding: "2px 8px",
            borderRadius: 20, letterSpacing: 1, fontFamily: "monospace"
          }}>{label.flow}</span>
          <span style={{ color: "#6b7a99", fontSize: 11, fontFamily: "monospace" }}>{label.step}</span>
        </div>
      )}
      {!label.flow && (
        <span style={{ color: "#6b7a99", fontSize: 11, fontFamily: "monospace" }}>{label.step}</span>
      )}
      <div style={{
        width: 375, background: "#0d1221",
        borderRadius: 40, border: "2px solid #1e2a45",
        overflow: "hidden", position: "relative",
        boxShadow: "0 32px 80px rgba(0,0,0,0.6), 0 0 0 1px #0a0f1a",
        minHeight: 720,
      }}>
        {/* Status bar */}
        <div style={{
          height: 44, background: "#080d18", display: "flex",
          alignItems: "center", justifyContent: "space-between",
          padding: "0 24px", borderBottom: "1px solid #1a2035"
        }}>
          <span style={{ color: "#c8d8f0", fontSize: 13, fontWeight: 600, fontFamily: "'DM Sans', sans-serif" }}>9:41</span>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {[3, 4, 5].map(h => <div key={h} style={{ width: 4, height: h, background: "#c8d8f0", borderRadius: 1 }} />)}
            <div style={{ width: 16, height: 10, border: "1.5px solid #c8d8f0", borderRadius: 3, marginLeft: 4, position: "relative" }}>
              <div style={{ position: "absolute", left: 2, top: 2, right: 2, bottom: 2, background: "#00e5a0", borderRadius: 1 }} />
            </div>
          </div>
        </div>
        <div style={{ overflowY: "auto", maxHeight: 676 }}>{children}</div>
      </div>
    </div>
  );
};

const TopBar = ({ title, onBack, accent = "#00e5a0" }) => (
  <div style={{
    padding: "16px 20px", display: "flex", alignItems: "center", gap: 12,
    background: "#0d1221", borderBottom: "1px solid #1a2035", position: "sticky", top: 0, zIndex: 10
  }}>
    {onBack && (
      <button onClick={onBack} style={{
        background: "none", border: "none", color: accent, cursor: "pointer",
        fontSize: 20, lineHeight: 1, padding: 0, display: "flex", alignItems: "center"
      }}>←</button>
    )}
    <span style={{ color: "#e8f0ff", fontSize: 16, fontWeight: 700, fontFamily: "'DM Sans', sans-serif", flex: 1 }}>{title}</span>
    <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#1a2540", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <span style={{ fontSize: 14 }}>👤</span>
    </div>
  </div>
);

const Btn = ({ children, onClick, variant = "primary", style: s = {} }) => {
  const styles = {
    primary: { background: "#00e5a0", color: "#060c18", fontWeight: 700 },
    secondary: { background: "#1a2540", color: "#e8f0ff", border: "1px solid #2a3a5a", fontWeight: 600 },
    blue: { background: "#00b4ff", color: "#060c18", fontWeight: 700 },
    danger: { background: "#ff4466", color: "#fff", fontWeight: 700 },
    ghost: { background: "transparent", color: "#00e5a0", border: "1px solid #00e5a0", fontWeight: 600 },
  };
  return (
    <button onClick={onClick} style={{
      width: "100%", padding: "14px 20px", borderRadius: 14, border: "none",
      fontSize: 15, cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
      ...styles[variant], ...s
    }}>{children}</button>
  );
};

const Tag = ({ children, color = "#00e5a0" }) => (
  <span style={{
    fontSize: 11, fontWeight: 700, color, background: color + "18",
    border: `1px solid ${color}33`, borderRadius: 6, padding: "2px 8px",
    fontFamily: "monospace", letterSpacing: 0.5
  }}>{children}</span>
);

// ─── Fake Map SVG ──────────────────────────────────────────────────────────────
const FakeMap = ({ height = 200, pin = null }) => (
  <div style={{ height, background: "#0e1a2e", position: "relative", overflow: "hidden" }}>
    {/* Grid roads */}
    {[40, 90, 140, 190, 240].map(y => (
      <div key={y} style={{ position: "absolute", top: y, left: 0, right: 0, height: 2, background: "#1a2a45" }} />
    ))}
    {[50, 120, 200, 280, 340].map(x => (
      <div key={x} style={{ position: "absolute", left: x, top: 0, bottom: 0, width: 2, background: "#1a2a45" }} />
    ))}
    {/* Road highlights */}
    <div style={{ position: "absolute", top: 90, left: 0, right: 0, height: 4, background: "#213050" }} />
    <div style={{ position: "absolute", left: 120, top: 0, bottom: 0, width: 4, background: "#213050" }} />
    {/* Blocks */}
    {[[10, 10, 100, 70], [130, 10, 60, 70], [210, 10, 80, 70], [300, 10, 65, 70],
      [10, 100, 90, 80], [130, 100, 60, 80], [210, 100, 60, 80], [290, 100, 75, 80],
      [10, 200, 100, 80], [130, 200, 70, 80], [220, 200, 50, 80], [290, 200, 75, 80]
    ].map(([x, y, w, h], i) => (
      <div key={i} style={{ position: "absolute", left: x, top: y, width: w, height: h, background: "#131f35", borderRadius: 4 }} />
    ))}
    {/* Pins */}
    {SITES.map((s, i) => {
      const positions = [[80, 60], [220, 110], [300, 200]];
      const [px, py] = positions[i];
      const isSelected = pin === s.id;
      return (
        <div key={s.id} style={{
          position: "absolute", left: px, top: py,
          transform: "translate(-50%, -50%)"
        }}>
          <div style={{
            width: isSelected ? 36 : 28, height: isSelected ? 36 : 28,
            borderRadius: "50%",
            background: isSelected ? "#00e5a0" : "#1a3a60",
            border: `2px solid ${isSelected ? "#00ffbb" : "#00b4ff"}`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: isSelected ? 16 : 12, boxShadow: isSelected ? "0 0 20px #00e5a060" : "none",
            transition: "all 0.2s"
          }}>⚡</div>
        </div>
      );
    })}
    {/* Map label */}
    <div style={{ position: "absolute", bottom: 8, right: 8, background: "#0d1221cc", borderRadius: 6, padding: "3px 8px" }}>
      <span style={{ color: "#6b7a99", fontSize: 10, fontFamily: "monospace" }}>WIREFRAME MAP</span>
    </div>
  </div>
);

// ─── SCREEN: Login ─────────────────────────────────────────────────────────────
const LoginScreen = ({ navigate }) => (
  <PhoneFrame screen={SCREENS.LOGIN}>
    <div style={{ minHeight: 676, background: "#080d18", display: "flex", flexDirection: "column" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: 32 }}>
        <div style={{ marginBottom: 40 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{ width: 40, height: 40, background: "#00e5a0", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>⚡</div>
            <div>
              <div style={{ color: "#e8f0ff", fontSize: 20, fontWeight: 800, fontFamily: "'DM Sans', sans-serif", letterSpacing: -0.5 }}>DepotCharge</div>
              <div style={{ color: "#00e5a0", fontSize: 11, fontFamily: "monospace", letterSpacing: 2 }}>DRIVER PORTAL</div>
            </div>
          </div>
          <p style={{ color: "#6b7a99", fontSize: 14, fontFamily: "'DM Sans', sans-serif", margin: 0, marginTop: 20 }}>Sign in with your mobile number or email address associated with your account.</p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label style={{ color: "#8899bb", fontSize: 12, fontFamily: "monospace", letterSpacing: 1, display: "block", marginBottom: 8 }}>MOBILE / EMAIL</label>
            <div style={{ background: "#111927", border: "1px solid #1e2e4a", borderRadius: 12, padding: "14px 16px", color: "#4a5a7a", fontSize: 14, fontFamily: "'DM Sans', sans-serif" }}>
              Enter mobile or email…
            </div>
          </div>
          <div>
            <label style={{ color: "#8899bb", fontSize: 12, fontFamily: "monospace", letterSpacing: 1, display: "block", marginBottom: 8 }}>PASSWORD</label>
            <div style={{ background: "#111927", border: "1px solid #1e2e4a", borderRadius: 12, padding: "14px 16px", color: "#4a5a7a", fontSize: 14, fontFamily: "'DM Sans', sans-serif" }}>
              ••••••••
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <span style={{ color: "#00b4ff", fontSize: 13, fontFamily: "'DM Sans', sans-serif" }}>Forgot password?</span>
          </div>
          <Btn onClick={() => navigate(SCREENS.HOME)}>Sign In</Btn>
        </div>
      </div>
      <div style={{ padding: "16px 32px", borderTop: "1px solid #1a2035", textAlign: "center" }}>
        <span style={{ color: "#6b7a99", fontSize: 12, fontFamily: "'DM Sans', sans-serif" }}>Access is by invitation only. Contact your fleet manager for credentials.</span>
      </div>
    </div>
  </PhoneFrame>
);

// ─── SCREEN: Home ──────────────────────────────────────────────────────────────
const HomeScreen = ({ navigate }) => (
  <PhoneFrame screen={SCREENS.HOME}>
    <TopBar title="My Sessions" />
    <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ background: "linear-gradient(135deg, #0d2a1e 0%, #0a1f38 100%)", borderRadius: 16, padding: 20, border: "1px solid #1a3a2a" }}>
        <div style={{ color: "#6b7a99", fontSize: 11, fontFamily: "monospace", letterSpacing: 1, marginBottom: 4 }}>WELCOME BACK</div>
        <div style={{ color: "#e8f0ff", fontSize: 18, fontWeight: 700, fontFamily: "'DM Sans', sans-serif", marginBottom: 2 }}>James Thornton</div>
        <div style={{ color: "#00e5a0", fontSize: 13, fontFamily: "monospace" }}>EV23 XYZ · Fleet Account</div>
      </div>

      <Btn onClick={() => navigate(SCREENS.SITE_MAP)} variant="primary">+ Book New Charging Session</Btn>

      <div>
        <div style={{ color: "#8899bb", fontSize: 11, fontFamily: "monospace", letterSpacing: 1, marginBottom: 12 }}>YOUR SESSIONS</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {BOOKED_SESSIONS.map(s => (
            <div key={s.id} onClick={() => s.status === "upcoming" && navigate(SCREENS.SESSION_DETAIL)}
              style={{
                background: "#0d1628", border: `1px solid ${s.status === "upcoming" ? "#00e5a033" : "#1e2a40"}`,
                borderRadius: 14, padding: 16, cursor: s.status === "upcoming" ? "pointer" : "default",
                transition: "border-color 0.2s"
              }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                <div style={{ color: "#e8f0ff", fontSize: 14, fontWeight: 600, fontFamily: "'DM Sans', sans-serif" }}>{s.site}</div>
                <Tag color={s.status === "upcoming" ? "#00e5a0" : "#6b7a99"}>{s.status.toUpperCase()}</Tag>
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <span style={{ color: "#6b7a99", fontSize: 12, fontFamily: "'DM Sans', sans-serif" }}>📅 {s.date}</span>
                <span style={{ color: "#6b7a99", fontSize: 12, fontFamily: "'DM Sans', sans-serif" }}>🕐 {s.time}</span>
                <span style={{ color: "#6b7a99", fontSize: 12, fontFamily: "'DM Sans', sans-serif" }}>🚗 {s.reg}</span>
              </div>
              {s.status === "upcoming" && (
                <div style={{ marginTop: 10, color: "#00b4ff", fontSize: 12, fontFamily: "monospace" }}>TAP TO START SESSION →</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  </PhoneFrame>
);

// ─── SCREEN: Site Map / List ───────────────────────────────────────────────────
const SiteMapScreen = ({ navigate }) => {
  const [view, setView] = useState("list");
  return (
    <PhoneFrame screen={SCREENS.SITE_MAP}>
      <TopBar title="Find a Charging Site" onBack={() => navigate(SCREENS.HOME)} />
      <div style={{ padding: "12px 20px", background: "#0a1020", borderBottom: "1px solid #1a2035" }}>
        <div style={{ background: "#111927", border: "1px solid #1e2e4a", borderRadius: 12, padding: "12px 16px", color: "#4a5a7a", fontSize: 14, fontFamily: "'DM Sans', sans-serif" }}>
          🔍 Search by postcode or site name…
        </div>
      </div>
      <div style={{ display: "flex", padding: "10px 20px", gap: 8, background: "#0a1020", borderBottom: "1px solid #1a2035" }}>
        {["list", "map"].map(v => (
          <button key={v} onClick={() => setView(v)} style={{
            flex: 1, padding: "8px", borderRadius: 10, border: "none", cursor: "pointer",
            background: view === v ? "#00e5a0" : "#1a2540", color: view === v ? "#060c18" : "#8899bb",
            fontWeight: 700, fontSize: 13, fontFamily: "'DM Sans', sans-serif", textTransform: "capitalize"
          }}>{v === "list" ? "📋 List" : "🗺 Map"}</button>
        ))}
      </div>
      {view === "map" ? (
        <div>
          <FakeMap height={280} />
          <div style={{ padding: "12px 20px", display: "flex", flexDirection: "column", gap: 8 }}>
            {SITES.map(s => (
              <div key={s.id} onClick={() => navigate(SCREENS.SITE_DETAIL)}
                style={{ background: "#0d1628", border: "1px solid #1e2a40", borderRadius: 12, padding: "12px 16px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ color: "#e8f0ff", fontSize: 14, fontWeight: 600, fontFamily: "'DM Sans', sans-serif" }}>{s.name}</div>
                  <div style={{ color: "#6b7a99", fontSize: 12, fontFamily: "'DM Sans', sans-serif" }}>{s.distance} away</div>
                </div>
                <Tag color={s.available > 3 ? "#00e5a0" : "#ffaa00"}>{s.available} free</Tag>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ padding: "12px 20px", display: "flex", flexDirection: "column", gap: 10 }}>
          {SITES.map(s => (
            <div key={s.id} onClick={() => navigate(SCREENS.SITE_DETAIL)}
              style={{ background: "#0d1628", border: "1px solid #1e2a40", borderRadius: 14, padding: 16, cursor: "pointer" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                <div style={{ color: "#e8f0ff", fontSize: 15, fontWeight: 600, fontFamily: "'DM Sans', sans-serif", flex: 1 }}>{s.name}</div>
                <Tag color={s.available > 3 ? "#00e5a0" : "#ffaa00"}>{s.available}/{s.chargers} free</Tag>
              </div>
              <div style={{ color: "#6b7a99", fontSize: 12, fontFamily: "'DM Sans', sans-serif", marginBottom: 8 }}>📍 {s.address}</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#8899bb", fontSize: 12, fontFamily: "monospace" }}>📏 {s.distance}</span>
                <span style={{ color: "#00b4ff", fontSize: 12, fontFamily: "monospace" }}>VIEW SITE →</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </PhoneFrame>
  );
};

// ─── SCREEN: Site Detail ───────────────────────────────────────────────────────
const SiteDetailScreen = ({ navigate }) => {
  const site = SITES[0];
  return (
    <PhoneFrame screen={SCREENS.SITE_DETAIL}>
      <TopBar title={site.name} onBack={() => navigate(SCREENS.SITE_MAP)} />
      <FakeMap height={180} pin={site.id} />
      <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Tag color="#00e5a0">⚡ {site.available} CHARGERS FREE</Tag>
          <Tag color="#00b4ff">🕐 30-MIN SLOTS</Tag>
          <Tag color="#8899bb">24/7 ACCESS</Tag>
        </div>
        <div style={{ background: "#0d1628", borderRadius: 14, padding: 16, border: "1px solid #1e2a40" }}>
          <div style={{ color: "#8899bb", fontSize: 11, fontFamily: "monospace", letterSpacing: 1, marginBottom: 10 }}>SITE INFORMATION</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {[
              ["📍 Address", site.address],
              ["📮 Postcode", site.postcode],
              ["⚡ Charger Type", "Type 2 AC · 7kW"],
              ["🚗 Bays", `${site.chargers} total`],
              ["🔐 Access", "Fleet PIN via app"],
            ].map(([k, v]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#6b7a99", fontSize: 13, fontFamily: "'DM Sans', sans-serif" }}>{k}</span>
                <span style={{ color: "#c8d8f0", fontSize: 13, fontFamily: "'DM Sans', sans-serif", fontWeight: 600 }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ background: "#0a1f0f", borderRadius: 12, padding: "10px 14px", border: "1px solid #1a3a1e" }}>
          <span style={{ color: "#00e5a0", fontSize: 13, fontFamily: "'DM Sans', sans-serif" }}>✅ This site accepts fleet bookings. Slots shown below are for today.</span>
        </div>
        <Btn onClick={() => navigate(SCREENS.SLOT_PICKER)}>View Available Slots</Btn>
      </div>
    </PhoneFrame>
  );
};

// ─── SCREEN: Slot Picker ───────────────────────────────────────────────────────
const RegKeyboard = ({ reg, setReg, onConfirm, onBack, selectedSlot }) => {
  const rows = [
    ["Q","W","E","R","T","Y","U","I","O","P"],
    ["A","S","D","F","G","H","J","K","L"],
    ["Z","X","C","V","B","N","M"],
    ["1","2","3","4","5","6","7","8","9","0"],
  ];
  const press = (k) => setReg(r => (r + k).slice(0, 8));
  const del = () => setReg(r => r.slice(0, -1));
  const keyStyle = () => ({
    height: 38, minWidth: 24, flex: 1,
    background: "#111c30",
    border: "1px solid #1e2d45",
    borderRadius: 7, color: "#e8f0ff",
    fontFamily: "monospace", fontWeight: 700, fontSize: 14,
    cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
  });
  const displayReg = reg.length > 4 ? reg.slice(0,4) + " " + reg.slice(4) : reg;

  return (
    <div style={{
      position: "absolute", inset: 0, background: "#080d18",
      display: "flex", flexDirection: "column", zIndex: 20
    }}>
      <div style={{ padding: "20px 20px 14px", borderBottom: "1px solid #1a2035" }}>
        <div style={{ color: "#6b7a99", fontSize: 11, fontFamily: "monospace", letterSpacing: 1, marginBottom: 2 }}>SELECTED SLOT</div>
        <div style={{ color: "#00e5a0", fontSize: 16, fontWeight: 700, fontFamily: "'DM Sans', sans-serif" }}>{selectedSlot && selectedSlot.time}</div>
        <div style={{ color: "#4a5a7a", fontSize: 12, fontFamily: "'DM Sans', sans-serif" }}>Riverside Business Park · {selectedSlot && selectedSlot.dayLabel || "Today"}</div>
      </div>

      <div style={{ padding: "18px 20px 12px" }}>
        <div style={{ color: "#8899bb", fontSize: 11, fontFamily: "monospace", letterSpacing: 1, marginBottom: 10 }}>ENTER VEHICLE REGISTRATION</div>
        <div style={{
          background: "#f5c518", borderRadius: 10, padding: "12px 20px",
          display: "flex", alignItems: "center", justifyContent: "center",
          border: "3px solid #d4a800", position: "relative", gap: 10
        }}>
          <div style={{ width: 6, height: 36, background: "#003399", borderRadius: 3 }} />
          <div style={{ color: "#111", fontSize: 28, fontWeight: 900, fontFamily: "monospace", letterSpacing: 6, flex: 1, textAlign: "center", minWidth: 160 }}>
            {displayReg || <span style={{ color: "#88700050", letterSpacing: 4 }}>LG59 RTD</span>}
          </div>
          {reg.length > 0 && (
            <div style={{ color: "#88700088", fontSize: 11, position: "absolute", bottom: 4, right: 12, fontFamily: "monospace" }}>{reg.length}/8</div>
          )}
        </div>
      </div>

      <div style={{ flex: 1, padding: "0 10px", display: "flex", flexDirection: "column", gap: 5 }}>
        {rows.map((row, ri) => (
          <div key={ri} style={{ display: "flex", gap: 4, justifyContent: "center" }}>
            {row.map(k => (
              <button key={k} onMouseDown={() => press(k)} style={keyStyle()}>
                {k}
              </button>
            ))}
          </div>
        ))}
        <div style={{ display: "flex", gap: 4, marginTop: 2 }}>
          <button onMouseDown={del} style={{
            height: 38, flex: 1, background: "#1a1020", border: "1px solid #3a1a2a",
            borderRadius: 7, color: "#ff6688", fontFamily: "monospace", fontWeight: 700,
            fontSize: 14, cursor: "pointer"
          }}>⌫ DEL</button>
          <button onMouseDown={() => setReg("")} style={{
            height: 38, flex: 0.6, background: "#101018", border: "1px solid #2a2a3a",
            borderRadius: 7, color: "#4a5a7a", fontFamily: "monospace", fontWeight: 700,
            fontSize: 11, cursor: "pointer"
          }}>CLR</button>
        </div>
      </div>

      <div style={{ padding: "12px 20px 20px", display: "flex", flexDirection: "column", gap: 10, borderTop: "1px solid #1a2035" }}>
        <Btn onClick={onConfirm} variant="primary" style={{ opacity: reg.length >= 2 ? 1 : 0.4, pointerEvents: reg.length >= 2 ? "auto" : "none" }}>
          Confirm Booking
        </Btn>
        <Btn onClick={onBack} variant="secondary">← Back to Slots</Btn>
      </div>
    </div>
  );
};

const SlotPickerScreen = ({ navigate }) => {
  const [dayOffset, setDayOffset] = useState(0);
  const [rangeStart, setRangeStart] = useState(null); // slot index (0-based)
  const [rangeEnd, setRangeEnd] = useState(null);
  const [reg, setReg] = useState("");
  const [showReg, setShowReg] = useState(false);
  const MAX_DAYS = 6;

  const slots = getSlotsForDay(dayOffset);
  const freeCount = slots.filter(s => s.available).length;

  // Normalise so lo <= hi
  const lo = rangeStart !== null && rangeEnd !== null ? Math.min(rangeStart, rangeEnd) : rangeStart;
  const hi = rangeStart !== null && rangeEnd !== null ? Math.max(rangeStart, rangeEnd) : rangeStart;
  const isInRange = (idx) => lo !== null && idx >= lo && idx <= hi;

  const changeDay = (dir) => {
    const next = dayOffset + dir;
    if (next < 0 || next > MAX_DAYS) return;
    setDayOffset(next);
    setRangeStart(null);
    setRangeEnd(null);
    setShowReg(false);
  };

  const jumpDay = (i) => {
    setDayOffset(i);
    setRangeStart(null);
    setRangeEnd(null);
    setShowReg(false);
  };

  const handleSlotTap = (slot, idx) => {
    if (!slot.available) return;

    if (rangeStart === null) {
      // Nothing selected yet — start fresh
      setRangeStart(idx);
      setRangeEnd(idx);
      return;
    }

    // Check if tapped slot is adjacent to current range
    const adjLow  = lo - 1;
    const adjHigh = hi + 1;

    // Tapping the start or end of the range — unselect that slot
    if (idx === lo && idx === hi) {
      // Only one slot selected — deselect completely
      setRangeStart(null);
      setRangeEnd(null);
      return;
    }
    if (idx === lo) {
      setRangeStart(lo + 1);
      return;
    }
    if (idx === hi) {
      setRangeEnd(hi - 1);
      return;
    }

    if (idx === adjLow || idx === adjHigh) {
      // Check all slots in the extended range are available
      const newLo = Math.min(lo, idx);
      const newHi = Math.max(hi, idx);
      const allAvail = slots.slice(newLo, newHi + 1).every(s => s.available);
      if (allAvail) {
        setRangeStart(newLo);
        setRangeEnd(newHi);
        return;
      }
    }

    if (idx > lo && idx < hi) {
      // Tapping inside (not at ends) — shrink from nearest end
      if (idx - lo <= hi - idx) {
        setRangeStart(idx);
      } else {
        setRangeEnd(idx);
      }
      return;
    }

    // Non-adjacent or blocked gap — reset to just this slot
    setRangeStart(idx);
    setRangeEnd(idx);
  };

  const selectedCount = lo !== null && hi !== null ? hi - lo + 1 : 0;
  const totalMins = selectedCount * 30;
  const firstSlot = lo !== null ? slots[lo] : null;
  const lastSlot  = hi !== null ? slots[hi] : null;
  const rangeLabel = firstSlot && lastSlot
    ? firstSlot.time.split(" – ")[0] + " – " + lastSlot.time.split(" – ")[1]
    : null;

  const canProceed = selectedCount > 0;

  return (
    <PhoneFrame screen={SCREENS.SLOT_PICKER}>
      <div style={{ position: "relative", minHeight: 676 }}>
        <TopBar title="Pick a Slot" onBack={() => navigate(SCREENS.SITE_DETAIL)} />

        {/* Site label */}
        <div style={{ padding: "10px 20px 0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ color: "#8899bb", fontSize: 11, fontFamily: "monospace", letterSpacing: 1 }}>RIVERSIDE BUSINESS PARK</div>
          <span style={{
            fontSize: 11, fontWeight: 700,
            color: freeCount > 4 ? "#00e5a0" : freeCount > 1 ? "#ffaa00" : "#ff4466",
            background: (freeCount > 4 ? "#00e5a0" : freeCount > 1 ? "#ffaa00" : "#ff4466") + "18",
            border: "1px solid " + (freeCount > 4 ? "#00e5a033" : freeCount > 1 ? "#ffaa0033" : "#ff446633"),
            borderRadius: 6, padding: "2px 8px", fontFamily: "monospace"
          }}>{freeCount} free</span>
        </div>

        {/* Day navigation bar */}
        <div style={{ margin: "10px 20px", background: "#0a1020", border: "1px solid #1a2540", borderRadius: 14, overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <button onClick={() => changeDay(-1)} disabled={dayOffset === 0} style={{
              width: 44, height: 56, background: "none", border: "none",
              color: dayOffset === 0 ? "#1e2a40" : "#00e5a0", fontSize: 20,
              cursor: dayOffset === 0 ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              borderRight: "1px solid #1a2540", flexShrink: 0
            }}>‹</button>
            <div style={{ flex: 1, textAlign: "center", padding: "8px 12px" }}>
              <div style={{ color: "#e8f0ff", fontSize: 15, fontWeight: 700, fontFamily: "'DM Sans', sans-serif" }}>
                {getDayLabel(dayOffset)}
              </div>
              <div style={{ color: "#4a5a7a", fontSize: 11, fontFamily: "monospace" }}>
                {dayOffset === 0 ? "30-min slots from now" : "30-min slots all day"}
              </div>
            </div>
            <button onClick={() => changeDay(1)} disabled={dayOffset === MAX_DAYS} style={{
              width: 44, height: 56, background: "none", border: "none",
              color: dayOffset === MAX_DAYS ? "#1e2a40" : "#00e5a0", fontSize: 20,
              cursor: dayOffset === MAX_DAYS ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              borderLeft: "1px solid #1a2540", flexShrink: 0
            }}>›</button>
          </div>
          <div style={{ display: "flex", gap: 4, justifyContent: "center", padding: "6px 16px 10px" }}>
            {Array.from({ length: MAX_DAYS + 1 }, (_, i) => (
              <button key={i} onClick={() => jumpDay(i)} style={{
                height: 4, flex: 1, borderRadius: 2, border: "none", cursor: "pointer",
                background: i === dayOffset ? "#00e5a0" : "#1a2540", transition: "background 0.2s"
              }} />
            ))}
          </div>
        </div>

        {/* Selection summary banner */}
        {canProceed && (
          <div style={{
            margin: "0 20px 10px",
            background: "#0a2018", border: "1px solid #00e5a033",
            borderRadius: 12, padding: "10px 14px",
            display: "flex", alignItems: "center", justifyContent: "space-between"
          }}>
            <div>
              <div style={{ color: "#00e5a0", fontSize: 13, fontWeight: 700, fontFamily: "'DM Sans', sans-serif" }}>
                {rangeLabel}
              </div>
              <div style={{ color: "#4a8a68", fontSize: 11, fontFamily: "monospace" }}>
                {selectedCount} slot{selectedCount > 1 ? "s" : ""} · {totalMins} min
              </div>
            </div>
            <button onClick={() => { setRangeStart(null); setRangeEnd(null); }} style={{
              background: "none", border: "none", color: "#3a6a50", fontSize: 18,
              cursor: "pointer", lineHeight: 1, padding: 0
            }}>✕</button>
          </div>
        )}

        {/* Hint */}
        {!canProceed && (
          <div style={{ margin: "0 20px 10px" }}>
            <div style={{ color: "#3a4a6a", fontSize: 11, fontFamily: "monospace", textAlign: "center" }}>
              TAP A SLOT TO SELECT · TAP ADJACENT SLOTS TO EXTEND
            </div>
          </div>
        )}

        {/* Slot grid */}
        <div style={{ padding: "0 20px 14px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {slots.map((slot, idx) => {
              const inRange = isInRange(idx);
              const isStart = idx === lo;
              const isEnd = idx === hi;
              const isOnly = isStart && isEnd && selectedCount === 1;
              return (
                <div key={slot.id} onClick={() => handleSlotTap(slot, idx)}
                  style={{
                    padding: "12px 10px", textAlign: "center",
                    cursor: slot.available ? "pointer" : "not-allowed",
                    background: inRange ? "#00e5a0" : slot.available ? "#0d1628" : "#0a0f1a",
                    borderRadius: isOnly ? 12 : isStart ? "12px 12px 4px 4px" : isEnd ? "4px 4px 12px 12px" : inRange ? 4 : 12,
                    border: "1px solid " + (inRange ? "#00ffbb" : slot.available ? "#1e2a40" : "#111827"),
                    transition: "all 0.15s",
                    boxShadow: inRange ? "0 0 0 1px #00e5a044" : "none",
                    position: "relative"
                  }}>
                  {inRange && !isOnly && (
                    <div style={{
                      position: "absolute",
                      top: isStart ? "auto" : 0, bottom: isEnd ? "auto" : 0,
                      left: 0, right: 0, height: 8,
                      background: "#00e5a0",
                      [isStart ? "bottom" : "top"]: -5,
                      zIndex: 1
                    }} />
                  )}
                  <div style={{
                    fontSize: 13, fontWeight: 600, fontFamily: "'DM Sans', sans-serif",
                    color: inRange ? "#060c18" : slot.available ? "#e8f0ff" : "#2a3a55"
                  }}>{slot.time}</div>
                  <div style={{ fontSize: 10, fontFamily: "monospace", marginTop: 2,
                    color: inRange ? "#0a2018" : slot.available ? "#00e5a0" : "#2a3a55" }}>
                    {!slot.available ? "BOOKED" : inRange ? (isStart && isEnd ? "SELECTED" : isStart ? "START" : isEnd ? "END" : "SELECTED") : "AVAILABLE"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Proceed footer */}
        {canProceed && (
          <div style={{ padding: "0 20px 20px" }}>
            <Btn onClick={() => setShowReg(true)} variant="primary">
              Enter Registration & Confirm →
            </Btn>
          </div>
        )}

        {showReg && (
          <RegKeyboard
            reg={reg}
            setReg={setReg}
            selectedSlot={{ time: rangeLabel, dayLabel: getDayLabel(dayOffset) }}
            onConfirm={() => navigate(SCREENS.BOOKING_CONFIRM)}
            onBack={() => setShowReg(false)}
          />
        )}
      </div>
    </PhoneFrame>
  );
};

// ─── SCREEN: Booking Confirmation ─────────────────────────────────────────────
const BookingConfirmScreen = ({ navigate }) => (
  <PhoneFrame screen={SCREENS.BOOKING_CONFIRM}>
    <div style={{ padding: "40px 24px 24px", display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ width: 72, height: 72, background: "#0a2018", border: "2px solid #00e5a0", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 36, margin: "0 auto 16px" }}>✅</div>
        <div style={{ color: "#00e5a0", fontSize: 13, fontFamily: "monospace", letterSpacing: 2, marginBottom: 6 }}>BOOKING CONFIRMED</div>
        <div style={{ color: "#e8f0ff", fontSize: 22, fontWeight: 800, fontFamily: "'DM Sans', sans-serif" }}>You're all set!</div>
      </div>

      <div style={{ background: "#0d1628", borderRadius: 16, padding: 18, border: "1px solid #1e2a40" }}>
        <div style={{ color: "#8899bb", fontSize: 11, fontFamily: "monospace", letterSpacing: 1, marginBottom: 12 }}>BOOKING REFERENCE</div>
        <div style={{ color: "#00e5a0", fontSize: 24, fontWeight: 800, fontFamily: "monospace", letterSpacing: 4, marginBottom: 14 }}>CS-0043</div>
        {[
          ["Site", "Riverside Business Park"],
          ["Date", "Today"],
          ["Slot", "14:00 – 14:30"],
          ["Vehicle", "EV23 XYZ"],
        ].map(([k, v]) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ color: "#6b7a99", fontSize: 13, fontFamily: "'DM Sans', sans-serif" }}>{k}</span>
            <span style={{ color: "#c8d8f0", fontSize: 13, fontWeight: 600, fontFamily: "'DM Sans', sans-serif" }}>{v}</span>
          </div>
        ))}
      </div>

      <div style={{ background: "#0a1a2a", borderRadius: 14, padding: 16, border: "1px solid #1a2a40" }}>
        <div style={{ color: "#00b4ff", fontSize: 12, fontFamily: "monospace", letterSpacing: 1, marginBottom: 10 }}>📍 SITE ACCESS INSTRUCTIONS</div>
        {[
          "Enter via the main barrier — use the app PIN shown on your booking screen.",
          "Proceed to Bay 3–6 (marked with green EV signage).",
          "Plug in and tap START on the app when ready to begin charging.",
          "Ensure you start within 5 minutes of your slot time.",
        ].map((t, i) => (
          <div key={i} style={{ display: "flex", gap: 10, marginBottom: 8 }}>
            <span style={{ color: "#00b4ff", fontFamily: "monospace", fontWeight: 700, minWidth: 18 }}>{i + 1}.</span>
            <span style={{ color: "#8899bb", fontSize: 13, fontFamily: "'DM Sans', sans-serif" }}>{t}</span>
          </div>
        ))}
      </div>

      <div style={{ background: "#1a1a0a", borderRadius: 12, padding: "12px 14px", border: "1px solid #3a3a1a" }}>
        <span style={{ color: "#ffcc00", fontSize: 13, fontFamily: "'DM Sans', sans-serif" }}>📱 A confirmation has been sent to your registered mobile number.</span>
      </div>

      <Btn onClick={() => navigate(SCREENS.HOME)} variant="secondary">Back to My Sessions</Btn>
    </div>
  </PhoneFrame>
);

// ─── SCREEN: Session Detail (Pre-Start) ───────────────────────────────────────
const SessionDetailScreen = ({ navigate }) => (
  <PhoneFrame screen={SCREENS.SESSION_DETAIL}>
    <TopBar title="Your Booking" onBack={() => navigate(SCREENS.HOME)} accent="#00b4ff" />
    <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ background: "linear-gradient(135deg, #0a1f30 0%, #0d1628 100%)", borderRadius: 16, padding: 20, border: "1px solid #1a3050" }}>
        <div style={{ color: "#00b4ff", fontSize: 11, fontFamily: "monospace", letterSpacing: 2, marginBottom: 6 }}>UPCOMING · REF CS-0042</div>
        <div style={{ color: "#e8f0ff", fontSize: 20, fontWeight: 700, fontFamily: "'DM Sans', sans-serif", marginBottom: 4 }}>Riverside Business Park</div>
        <div style={{ color: "#8899bb", fontSize: 13, fontFamily: "'DM Sans', sans-serif" }}>12 Riverside Way, London · EC1A 2BP</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {[
          ["🕐", "TIME", "14:00 – 14:30"],
          ["📅", "DATE", "Today"],
          ["🚗", "VEHICLE", "EV23 XYZ"],
          ["⚡", "BAY", "Bay 4"],
        ].map(([icon, label, val]) => (
          <div key={label} style={{ background: "#0d1628", borderRadius: 12, padding: "14px 12px", border: "1px solid #1e2a40" }}>
            <div style={{ fontSize: 18, marginBottom: 4 }}>{icon}</div>
            <div style={{ color: "#6b7a99", fontSize: 10, fontFamily: "monospace", letterSpacing: 1 }}>{label}</div>
            <div style={{ color: "#c8d8f0", fontSize: 14, fontWeight: 700, fontFamily: "'DM Sans', sans-serif" }}>{val}</div>
          </div>
        ))}
      </div>

      <FakeMap height={160} pin={1} />

      <div style={{ background: "#0a1a2a", borderRadius: 14, padding: 16, border: "1px solid #1a2a40" }}>
        <div style={{ color: "#00b4ff", fontSize: 12, fontFamily: "monospace", letterSpacing: 1, marginBottom: 10 }}>ACCESS INSTRUCTIONS</div>
        {["Enter via main barrier — app PIN: 7842", "Proceed to Bay 4 (green EV signage)", "Plug in before tapping Start Charge"].map((t, i) => (
          <div key={i} style={{ display: "flex", gap: 10, marginBottom: 6 }}>
            <span style={{ color: "#00b4ff", fontFamily: "monospace", fontWeight: 700, minWidth: 18 }}>{i + 1}.</span>
            <span style={{ color: "#8899bb", fontSize: 13, fontFamily: "'DM Sans', sans-serif" }}>{t}</span>
          </div>
        ))}
      </div>

      <Btn onClick={() => navigate(SCREENS.CHARGING_ACTIVE)} variant="blue">⚡ Start Charge</Btn>
      <Btn onClick={() => navigate(SCREENS.HOME)} variant="ghost">Cancel Booking</Btn>
    </div>
  </PhoneFrame>
);

// ─── SCREEN: Active Charging ───────────────────────────────────────────────────
const ChargingActiveScreen = ({ navigate }) => {
  const [seconds, setSeconds] = useState(0);
  const [kwh, setKwh] = useState(0);
  const ref = useRef();

  useEffect(() => {
    ref.current = setInterval(() => {
      setSeconds(s => s + 1);
      setKwh(k => +(k + 0.002).toFixed(3));
    }, 1000);
    return () => clearInterval(ref.current);
  }, []);

  const elapsed = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const remaining = Math.max(0, 1800 - seconds);
  const remStr = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
  const pct = Math.min(100, (seconds / 1800) * 100);

  return (
    <PhoneFrame screen={SCREENS.CHARGING_ACTIVE}>
      <div style={{ background: "#080d18", minHeight: 676 }}>
        <div style={{ padding: "20px 20px 0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ color: "#00b4ff", fontSize: 11, fontFamily: "monospace", letterSpacing: 2 }}>SESSION ACTIVE</div>
            <div style={{ color: "#e8f0ff", fontSize: 15, fontWeight: 700, fontFamily: "'DM Sans', sans-serif" }}>Riverside Business Park</div>
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#00e5a0", boxShadow: "0 0 8px #00e5a0", animation: "pulse 1s infinite" }} />
            <span style={{ color: "#00e5a0", fontSize: 12, fontFamily: "monospace" }}>LIVE</span>
          </div>
        </div>

        <div style={{ padding: "30px 20px", textAlign: "center" }}>
          <div style={{ position: "relative", width: 180, height: 180, margin: "0 auto 24px" }}>
            <svg width="180" height="180" style={{ transform: "rotate(-90deg)" }}>
              <circle cx="90" cy="90" r="80" fill="none" stroke="#1a2540" strokeWidth="10" />
              <circle cx="90" cy="90" r="80" fill="none" stroke="#00e5a0" strokeWidth="10"
                strokeDasharray={`${2 * Math.PI * 80}`}
                strokeDashoffset={`${2 * Math.PI * 80 * (1 - pct / 100)}`}
                strokeLinecap="round" style={{ transition: "stroke-dashoffset 1s linear" }} />
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
              <div style={{ color: "#00e5a0", fontSize: 36, fontWeight: 800, fontFamily: "monospace" }}>{elapsed}</div>
              <div style={{ color: "#6b7a99", fontSize: 11, fontFamily: "monospace" }}>ELAPSED</div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 24 }}>
            {[
              ["⏱", remStr, "REMAINING"],
              ["⚡", `${kwh.toFixed(2)}`, "kWh"],
              ["🚗", "Bay 4", "LOCATION"],
            ].map(([icon, val, label]) => (
              <div key={label} style={{ background: "#0d1628", borderRadius: 12, padding: "12px 8px", border: "1px solid #1e2a40" }}>
                <div style={{ fontSize: 18, marginBottom: 2 }}>{icon}</div>
                <div style={{ color: "#e8f0ff", fontSize: 15, fontWeight: 800, fontFamily: "monospace" }}>{val}</div>
                <div style={{ color: "#6b7a99", fontSize: 10, fontFamily: "monospace" }}>{label}</div>
              </div>
            ))}
          </div>

          <div style={{ background: "#0d1628", borderRadius: 14, padding: 14, border: "1px solid #1e2a40", marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span style={{ color: "#6b7a99", fontSize: 12, fontFamily: "monospace" }}>Slot time</span>
              <span style={{ color: "#c8d8f0", fontSize: 12, fontFamily: "monospace" }}>14:00 – 14:30</span>
            </div>
            <div style={{ height: 6, background: "#1a2540", borderRadius: 3, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${pct}%`, background: "linear-gradient(90deg, #00b4ff, #00e5a0)", borderRadius: 3, transition: "width 1s linear" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
              <span style={{ color: "#6b7a99", fontSize: 10, fontFamily: "monospace" }}>14:00</span>
              <span style={{ color: "#6b7a99", fontSize: 10, fontFamily: "monospace" }}>14:30</span>
            </div>
          </div>

          <Btn onClick={() => navigate(SCREENS.HOME)} variant="danger">⏹ Stop Charge / End Session</Btn>

          <p style={{ color: "#3a4a6a", fontSize: 12, fontFamily: "'DM Sans', sans-serif", marginTop: 12 }}>
            Do not leave the vehicle unattended beyond your booked slot time.
          </p>
        </div>
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>
    </PhoneFrame>
  );
};

// ─── Flow Diagram ──────────────────────────────────────────────────────────────
const FlowDiagram = ({ navigate }) => {
  const node = (label, screen, color = "#1a2540", accent = "#00e5a0") => (
    <div onClick={() => screen && navigate(screen)} style={{
      background: color, border: `1.5px solid ${accent}44`, borderRadius: 10,
      padding: "8px 14px", cursor: screen ? "pointer" : "default", textAlign: "center",
      minWidth: 110
    }}>
      <div style={{ color: accent, fontSize: 11, fontWeight: 700, fontFamily: "monospace" }}>{label}</div>
    </div>
  );
  const arrow = (label = "") => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", color: "#3a4a6a", fontSize: 10, fontFamily: "monospace", gap: 2 }}>
      {label && <span>{label}</span>}
      <span>↓</span>
    </div>
  );

  return (
    <div style={{ background: "#080d18", borderRadius: 16, padding: 24, border: "1px solid #1a2035", maxWidth: 600 }}>
      <div style={{ color: "#8899bb", fontSize: 11, fontFamily: "monospace", letterSpacing: 2, marginBottom: 16 }}>CUSTOMER JOURNEY FLOW · TAP TO NAVIGATE</div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
        {node("LOGIN", SCREENS.LOGIN)}
        {arrow()}
        {node("HOME DASHBOARD", SCREENS.HOME)}
        <div style={{ display: "flex", gap: 40, marginTop: 4 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
            <div style={{ color: "#3a4a6a", fontSize: 10, fontFamily: "monospace" }}>BOOK NEW</div>
            <span style={{ color: "#3a4a6a" }}>↓</span>
            {node("BROWSE SITES", SCREENS.SITE_MAP)}
            {arrow()}
            {node("SITE DETAIL", SCREENS.SITE_DETAIL)}
            {arrow()}
            {node("PICK SLOT + REG", SCREENS.SLOT_PICKER)}
            {arrow()}
            {node("CONFIRMATION", SCREENS.BOOKING_CONFIRM)}
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
            <div style={{ color: "#3a4a6a", fontSize: 10, fontFamily: "monospace" }}>BOOKED SESSION</div>
            <span style={{ color: "#3a4a6a" }}>↓</span>
            {node("PRE-SESSION", SCREENS.SESSION_DETAIL, "#0a1628", "#00b4ff")}
            {arrow("START")}
            {node("CHARGING LIVE", SCREENS.CHARGING_ACTIVE, "#0a1628", "#00b4ff")}
            {arrow("STOP")}
            {node("HOME", SCREENS.HOME, "#0a1628", "#8899bb")}
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Root App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen] = useState(SCREENS.LOGIN);

  const SCREENS_MAP = {
    [SCREENS.LOGIN]: LoginScreen,
    [SCREENS.HOME]: HomeScreen,
    [SCREENS.SITE_MAP]: SiteMapScreen,
    [SCREENS.SITE_DETAIL]: SiteDetailScreen,
    [SCREENS.SLOT_PICKER]: SlotPickerScreen,
    [SCREENS.BOOKING_CONFIRM]: BookingConfirmScreen,
    [SCREENS.SESSION_DETAIL]: SessionDetailScreen,
    [SCREENS.CHARGING_ACTIVE]: ChargingActiveScreen,
  };

  const Screen = SCREENS_MAP[screen];

  return (
    <div style={{
      minHeight: "100vh", background: "#040810",
      fontFamily: "'DM Sans', sans-serif",
      display: "flex", flexDirection: "column", alignItems: "center", padding: "32px 20px", gap: 40
    }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700;800&display=swap');`}</style>

      <div style={{ textAlign: "center" }}>
        <div style={{ color: "#00e5a0", fontSize: 11, fontFamily: "monospace", letterSpacing: 3, marginBottom: 6 }}>WIREFRAME PROTOTYPE</div>
        <div style={{ color: "#e8f0ff", fontSize: 28, fontWeight: 800, letterSpacing: -1 }}>DepotCharge Driver App</div>
        <div style={{ color: "#6b7a99", fontSize: 14, marginTop: 6 }}>Interactive wireframe — click through both customer journeys</div>
      </div>

      <FlowDiagram navigate={setScreen} />

      <Screen navigate={setScreen} />

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
        {Object.entries({
          "🔐 Login": SCREENS.LOGIN,
          "🏠 Home": SCREENS.HOME,
          "🗺 Sites": SCREENS.SITE_MAP,
          "📍 Site Detail": SCREENS.SITE_DETAIL,
          "⏰ Slot Picker": SCREENS.SLOT_PICKER,
          "✅ Confirmed": SCREENS.BOOKING_CONFIRM,
          "📋 Pre-Session": SCREENS.SESSION_DETAIL,
          "⚡ Charging": SCREENS.CHARGING_ACTIVE,
        }).map(([label, s]) => (
          <button key={s} onClick={() => setScreen(s)} style={{
            padding: "8px 14px", borderRadius: 10, border: "none", cursor: "pointer",
            background: screen === s ? "#00e5a0" : "#1a2540",
            color: screen === s ? "#060c18" : "#8899bb",
            fontWeight: 700, fontSize: 12, fontFamily: "monospace"
          }}>{label}</button>
        ))}
      </div>
    </div>
  );
}
