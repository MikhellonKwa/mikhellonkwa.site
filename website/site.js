import { h, safeUrl } from "./db.js";
import { icon, pickIcon, hasIcon } from "./icons.js";

// Bagian yang sama di semua halaman: sidebar, menu HP, footer, animasi.

// Urutan link: CV, link pertama, Email, lalu sisanya (seperti web Farhan).
export function profileLinks(p) {
  const items = [];
  const cv = safeUrl(p.cv_url);
  if (cv) items.push({ label: "CV", url: cv, icon: "cv" });
  const links = (p.links || [])
    .map(l => ({ label: l.label || l.url, url: safeUrl(l.url), hidden: !!l.hidden, pick: hasIcon(l.icon) ? l.icon : "" }))
    .filter(l => l.url && !l.hidden)
    .map(l => ({ ...l, icon: l.pick || pickIcon(l.label, l.url) }));
  if (p.email) links.splice(1, 0, { label: "Email", url: "mailto:" + p.email, icon: "mail" });
  return [...items, ...links];
}

const SECTIONS = [["design", "Design", "grid"], ["research", "Research", "book"], ["photography", "Photography", "camera"], ["blog", "Blog", "pen"], ["cv", "Experience", "briefcase"]];

// ---------- Logo dari admin ----------
// Kosong → logo bawaan (logo-mark.png). Alamatnya diingat di browser supaya
// logo lama tidak sempat berkedip saat halaman dibuka lagi.
export function applyLogo(url) {
  const root = document.documentElement;
  const u = /^https?:\/\//i.test(url || "") ? url.replace(/"/g, "%22") : "";
  try { u ? localStorage.setItem("logo", u) : localStorage.removeItem("logo"); } catch {}
  if (!u) { root.style.removeProperty("--logo"); delete root.dataset.logo; return; }
  root.style.setProperty("--logo", `url("${u}")`);
  root.dataset.logo = "color";
  document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach(l => {
    l.removeAttribute("type"); l.removeAttribute("sizes"); l.href = u;
  });
  // Gambar garis hitam dengan latar transparan dibalik di mode gelap (seperti logo bawaan);
  // foto atau logo berwarna ditampilkan apa adanya.
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    try {
      const n = 64, c = document.createElement("canvas");
      c.width = c.height = n;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0, n, n);
      const d = g.getImageData(0, 0, n, n).data;
      let count = 0, light = 0, colored = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        count++;
        light += (d[i] + d[i + 1] + d[i + 2]) / 3;
        if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 30) colored++;
      }
      const transparentCorner = d[3] < 128 && d[(n - 1) * 4 + 3] < 128;
      if (count && transparentCorner && colored / count < 0.05 && light / count < 128) root.dataset.logo = "mono";
    } catch {}
  };
  img.src = u;
}
try { applyLogo(localStorage.getItem("logo")); } catch {}

export function renderSidebar(p, { base = "" } = {}) {
  // Kolom belum ada di database → jangan sentuh logo.
  if ("logo_url" in p) applyLogo(p.logo_url);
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
  if ("logo_url" in profile) applyLogo(profile.logo_url);
  document.title = "Under maintenance" + (profile.name ? " — " + profile.name : "");
  document.body.className = "maint";
  document.body.replaceChildren(h("main", { class: "maint-page" },
    h("div", { class: "maint-logo", role: "img", "aria-label": profile.name || "Logo" }),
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
