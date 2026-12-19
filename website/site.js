import { h, safeUrl } from "./db.js";

// Bagian yang sama di semua halaman: sidebar, menu HP, footer, animasi.

// Ikon garis (gaya Lucide). Isinya konstanta, bukan data dari user.
const ICONS = {
  cv: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8M16 17H8M10 9H8"/>',
  linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  instagram: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
  whatsapp: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
};

function icon(name, cls) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("fill", "none");
  s.setAttribute("stroke", "currentColor");
  s.setAttribute("stroke-width", "1.75");
  s.setAttribute("stroke-linecap", "round");
  s.setAttribute("stroke-linejoin", "round");
  s.setAttribute("aria-hidden", "true");
  if (cls) s.setAttribute("class", cls);
  s.innerHTML = ICONS[name] || ICONS.link;
  return s;
}

function pickIcon(label, url) {
  const t = `${label} ${url}`.toLowerCase();
  for (const k of ["linkedin", "instagram", "github", "whatsapp"]) if (t.includes(k)) return k;
  if (t.includes("wa.me")) return "whatsapp";
  if (t.startsWith("mailto:") || t.includes("mailto:")) return "mail";
  return "link";
}

// LinkedIn, Instagram, dan GitHub tidak ditampilkan di website (sudah ada di tempat lain).
export const isHiddenSocial = (label, url) => ["linkedin", "instagram", "github"].includes(pickIcon(label, url));

// Urutan link: CV, link pertama, Email, lalu sisanya (seperti web Farhan).
export function profileLinks(p) {
  const items = [];
  const cv = safeUrl(p.cv_url);
  if (cv) items.push({ label: "CV", url: cv, icon: "cv" });
  const links = (p.links || [])
    .map(l => ({ label: l.label || l.url, url: safeUrl(l.url) }))
    .filter(l => l.url && !isHiddenSocial(l.label, l.url))
    .map(l => ({ ...l, icon: pickIcon(l.label, l.url) }));
  if (p.email) links.splice(1, 0, { label: "Email", url: "mailto:" + p.email, icon: "mail" });
  return [...items, ...links];
}

const SECTIONS = [["design", "Design", "grid"], ["research", "Research", "book"], ["photography", "Photography", "camera"], ["cv", "Experience", "briefcase"]];

export function renderSidebar(p, { base = "" } = {}) {
  const body = document.getElementById("side-body");
  if (!body) return;
  const links = profileLinks(p);
  body.replaceChildren(
    ...links.map(l => h("a", {
      class: "side-link", href: l.url,
      target: l.url.startsWith("mailto:") ? null : "_blank", rel: "noopener",
    }, icon(l.icon), h("span", {}, l.label), icon("ext", "ext"))),
    links.length ? h("div", { class: "side-sep", role: "separator" }) : null,
    ...SECTIONS.map(([id, label, ic]) =>
      h("a", { class: "side-link sec", href: base + "#" + id, "data-sec": id }, icon(ic), h("span", {}, label))),
    p.email ? h("div", { class: "side-contact" },
      h("p", { class: "side-contact-label" }, "Contact"),
      h("p", { class: "side-contact-big" }, "Hire me pls :)"),
      h("a", { href: "mailto:" + p.email }, p.email)) : null);
}

export function setupChrome(name) {
  document.querySelectorAll(".js-brand").forEach(b => { if (name) b.textContent = name; });
  const copy = document.getElementById("copy");
  if (copy) copy.textContent = `© ${new Date().getFullYear()} ${name || ""}`;
  const host = document.getElementById("host");
  if (host) host.textContent = location.hostname;
}

// Sembunyikan menu bagian yang tidak ada (mis. CV masih kosong).
export function hideMissingNav() {
  document.querySelectorAll(".side-link[data-sec]").forEach(a => {
    a.hidden = !document.getElementById(a.dataset.sec);
  });
}

// "#…" di alamat (mis. /#top, /#research) langsung dihapus begitu halaman dibuka,
// sebelum data selesai dimuat. Bagian yang dituju tetap dibuka setelahnya.
const cleanUrl = () => history.replaceState(null, "", location.pathname + location.search);
const initialHash = decodeURIComponent(location.hash.slice(1));
if (location.hash) cleanUrl();

// Nama lama bagian → nama baru.
const ALIAS = { work: "design", top: "" };

// Link ke bagian di halaman yang sama (#design, #cv, …) cukup menggulir ke
// sana, tanpa menambah "#…" ke alamat. Alamat tetap https://mikhellonkwa.site/
export function cleanHashNav() {
  const smooth = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  const clean = cleanUrl;
  const go = (id, behavior) => {
    id = ALIAS[id] ?? id;
    const el = id && document.getElementById(id);
    if (!el) return false;
    el.scrollIntoView({ behavior, block: "start" });
    return true;
  };

  document.addEventListener("click", e => {
    const a = e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.classList.contains("skip")) return;
    const u = new URL(a.getAttribute("href"), location.href);
    if (u.origin !== location.origin || u.pathname !== location.pathname) return;
    if (!u.hash || u.hash === "#" || u.hash === "#top") {
      e.preventDefault();
      scrollTo({ top: 0, behavior: smooth() });
      clean();
      return;
    }
    if (go(decodeURIComponent(u.hash.slice(1)), smooth())) { e.preventDefault(); clean(); }
  });

  // Datang dari halaman lain lewat /#research, /#cv, dll.
  if (initialHash) requestAnimationFrame(() => go(initialHash, "auto"));
}

// ---------- Efek kursor "milk trail" ----------
// Layar dibagi jadi grid 40 kotak. Kotak yang dilewati kursor menyala lalu
// memudar dalam 0,5 detik. Filter SVG "gooey" melebur kotak-kotak itu jadi
// gumpalan seperti cairan. mix-blend-mode: difference membuatnya putih di atas
// latar hitam dan membalik warna di atas foto, jadi teks tetap terbaca.
// Otomatis mati di layar sentuh dan untuk pengunjung yang memilih "reduce motion".
export function initCursorTrail({ enabled = true } = {}) {
  if (!enabled || document.getElementById("cursor-trail")) return;
  if (matchMedia("(pointer: coarse)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const GRID = 40, LIFE = 500, BRUSH = 1.15, STEPS = 5; // BRUSH dalam satuan kotak
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  svg.innerHTML = '<filter id="trail-goo"><feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b"/>' +
    '<feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10"/></filter>';
  const cv = document.createElement("canvas");
  cv.id = "cursor-trail";
  cv.setAttribute("aria-hidden", "true");
  document.body.append(svg, cv);
  const ctx = cv.getContext("2d");

  let cell = 1, cols = 1, rows = 1, dpr = 1;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
    cell = Math.max(innerWidth, innerHeight) / GRID;
    cols = Math.ceil(innerWidth / cell);
    rows = Math.ceil(innerHeight / cell);
  };
  resize();
  addEventListener("resize", resize);

  const born = new Map(); // "x,y" → waktu (makin baru = makin terang)
  const stamp = (x, y, now) => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      for (let gy = cy - 1; gy <= cy + 1; gy++) {
        if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
        const d = Math.hypot((gx + .5) * cell - x, (gy + .5) * cell - y) / cell;
        if (d > BRUSH) continue;
        const t = now - (d / BRUSH) * LIFE * .55; // pinggir kuas lebih redup
        const k = gx + "," + gy;
        if (!(born.get(k) > t)) born.set(k, t);
      }
    }
  };

  let last = null, running = false;
  const frame = () => {
    const now = performance.now();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = "#f2f2f2";
    for (const [k, t] of born) {
      const a = 1 - (now - t) / LIFE;
      if (a <= 0) { born.delete(k); continue; }
      const [gx, gy] = k.split(",");
      ctx.globalAlpha = a;
      ctx.fillRect(gx * cell, gy * cell, cell + .5, cell + .5);
    }
    ctx.globalAlpha = 1;
    if (born.size) requestAnimationFrame(frame); else running = false;
  };

  addEventListener("pointermove", e => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    const now = performance.now(), x = e.clientX, y = e.clientY;
    if (last) {
      // isi titik-titik di antara dua posisi supaya gerakan cepat tetap jadi garis
      const n = Math.max(1, Math.ceil(Math.hypot(x - last.x, y - last.y) / (cell / STEPS)));
      for (let i = 1; i <= n; i++) stamp(last.x + (x - last.x) * i / n, last.y + (y - last.y) * i / n, now);
    } else stamp(x, y, now);
    last = { x, y };
    if (!running) { running = true; requestAnimationFrame(frame); }
  }, { passive: true });
  document.addEventListener("pointerleave", () => { last = null; });
  addEventListener("blur", () => { last = null; });
}

// ---------- Mode maintenance ----------
// Kalau dinyalakan di admin, pengunjung hanya melihat halaman "under maintenance".
// Admin yang sedang login tetap melihat website (dengan pita pemberitahuan).
export async function maintenanceGate(sb, profile) {
  if (!profile?.maintenance) return false;
  const { data } = await sb.auth.getSession();
  if (data?.session) {
    const { data: isAdmin } = await sb.rpc("is_admin");
    if (isAdmin) {
      document.body.prepend(h("div", { class: "maint-bar", role: "status" },
        "Maintenance mode is on. Visitors see the maintenance page; you see the site because you are signed in as admin. ",
        h("a", { href: "/admin/" }, "Turn it off in admin →")));
      return false;
    }
  }
  const email = profile.email;
  document.title = "Under maintenance" + (profile.name ? " — " + profile.name : "");
  document.body.className = "maint";
  document.body.replaceChildren(h("main", { class: "maint-page" },
    h("p", { class: "maint-name" }, profile.name || ""),
    h("h1", {}, "Under maintenance"),
    h("p", { class: "maint-msg" }, profile.maintenance_message || "This site is being updated. Please check back soon."),
    email ? h("a", { class: "pill", href: "mailto:" + email }, email) : null));
  return true;
}

// Menu sidebar di HP (buka/tutup).
export function initDrawer() {
  const btn = document.getElementById("menuBtn");
  const overlay = document.getElementById("overlay");
  const sidebar = document.getElementById("sidebar");
  const set = open => {
    document.body.classList.toggle("nav-open", open);
    btn?.setAttribute("aria-expanded", String(open));
    if (open) sidebar?.querySelector("a")?.focus();
  };
  btn?.addEventListener("click", () => set(!document.body.classList.contains("nav-open")));
  overlay?.addEventListener("click", () => set(false));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.body.classList.contains("nav-open")) { set(false); btn?.focus(); }
  });
  sidebar?.addEventListener("click", e => { if (e.target.closest("a")) set(false); });
}

export function reveal() {
  const els = document.querySelectorAll(".reveal:not(.in)");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
    els.forEach(e => e.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    });
  }, { rootMargin: "0px 0px -6% 0px" });
  els.forEach(e => io.observe(e));
}

export const initials = t =>
  (t || "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();

export const paragraphs = text =>
  (text || "").split(/\n\s*\n/).map(t => t.trim()).filter(Boolean);

// ---------- Tema terang / gelap ----------
// Default gelap. Pilihan pengunjung disimpan di localStorage("theme"); skrip
// kecil di <head> sudah memasangnya sebelum halaman tampil, jadi tidak berkedip.
const THEME_KEY = "theme";
const isLight = () => document.documentElement.dataset.theme === "light";

function applyTheme(light) {
  if (light) document.documentElement.dataset.theme = "light";
  else delete document.documentElement.dataset.theme;
  try { localStorage.setItem(THEME_KEY, light ? "light" : "dark"); } catch {}
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = light ? "#ffffff" : "#000000";
  syncThemeButtons();
}

function syncThemeButtons() {
  const light = isLight();
  const label = light ? "Dark mode" : "Light mode";
  document.querySelectorAll(".js-theme").forEach(b => {
    b.setAttribute("aria-label", "Switch to " + label.toLowerCase());
    b.setAttribute("aria-pressed", String(light));
    const ic = icon(light ? "moon" : "sun");
    const text = b.querySelector("span");
    b.replaceChildren(ic, ...(text ? [h("span", {}, label)] : []));
  });
}

function initThemeToggle() {
  const sidebar = document.getElementById("sidebar");
  if (!sidebar && !document.getElementById("menuBtn")) return;
  const toggle = () => applyTheme(!isLight());
  if (sidebar && !sidebar.querySelector(".js-theme")) {
    const btn = h("button", { type: "button", class: "side-link sec js-theme" }, h("span", {}, ""));
    btn.addEventListener("click", toggle);
    sidebar.append(h("div", { class: "side-foot" }, btn));
  }
  const menuBtn = document.getElementById("menuBtn");
  if (menuBtn && !menuBtn.parentElement.classList.contains("topbar-actions")) {
    const btn = h("button", { type: "button", class: "menu-btn js-theme" });
    btn.addEventListener("click", toggle);
    const wrap = h("div", { class: "topbar-actions" });
    menuBtn.replaceWith(wrap);
    wrap.append(btn, menuBtn);
  }
  syncThemeButtons();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && isLight()) meta.content = "#ffffff";
}
initThemeToggle();
