import { getClient, isConfigured, CV_TYPES, h, safeUrl, projectUrl, postUrl, fmtPeriod, fmtDate, readMinutes, sortProjects, sortCv } from "./db.js";
import { setupChrome, hideMissingNav, reveal, initials, renderSidebar, initDrawer, cleanHashNav, maintenanceGate } from "./site.js";
import { readLayout } from "./layout.js";

const app = document.getElementById("app");
initDrawer();

async function load() {
  const sb = await getClient();
  const [p, pr, cv, ph, po] = await Promise.all([
    sb.from("profile").select("*").eq("id", 1).maybeSingle(),
    sb.from("projects").select("*").eq("hidden", false).order("created_at", { ascending: false }),
    sb.from("cv_items").select("*").order("created_at", { ascending: false }),
    // Tabel foto boleh belum ada: kalau error, bagian Photography saja yang disembunyikan.
    sb.from("photos").select("*").order("sort", { ascending: true }).order("created_at", { ascending: false }),
    // Sama untuk blog: tabel belum ada → bagian Blog disembunyikan saja.
    sb.from("posts").select("*").eq("hidden", false).order("published_on", { ascending: false }).order("created_at", { ascending: false }),
  ]);
  const err = p.error || pr.error || cv.error;
  if (err) throw err;
  // Urutan otomatis: tahun / periode terbaru di atas.
  return { profile: p.data || {}, projects: sortProjects(pr.data || []), cv: sortCv(cv.data || []), photos: ph.error ? [] : (ph.data || []), posts: po.error ? [] : (po.data || []), demo: !isConfigured };
}

// "2027 | Jakarta, Indonesia"
const yearPlace = p => [p.year, p.location].filter(Boolean).join(" | ");

// ---------- Kartu project ----------
function card(p) {
  const img = safeUrl(p.image_url);
  return h("a", { class: "card reveal", href: projectUrl(p) },
    h("div", { class: "media" },
      img
        ? h("img", { src: img, alt: "", loading: "lazy", decoding: "async" })
        : h("div", { class: "placeholder", "aria-hidden": "true" }, initials(p.title))),
    safeUrl(p.pdf_url) ? h("span", { class: "badge" }, "PDF") : null,
    h("div", { class: "caption" },
      yearPlace(p) ? h("p", { class: "year" }, yearPlace(p)) : null,
      h("div", { class: "cap-row" },
        projectIcon(p),
        h("div", { class: "cap-text" },
          h("h3", {}, p.title),
          p.subtitle ? h("p", { class: "st" }, p.subtitle) : null,
          p.role ? h("p", { class: "role" }, "Role: " + p.role) : null))));
}

// Kotak ikon kecil di samping judul: gambar ikon kalau ada, kalau tidak inisial.
function projectIcon(p) {
  const src = safeUrl(p.icon_url);
  return h("span", { class: "p-icon", "aria-hidden": "true" },
    src ? h("img", { src, alt: "", loading: "lazy", decoding: "async" }) : initials(p.title));
}

// Dua bagian terpisah: Design dan Research. Masing-masing punya filter sendiri.
const isResearch = p => p.kind === "research";

function projectSection(id, title, list, emptyText) {
  const norm = t => t.trim().toLowerCase();
  const tags = [...new Set(list.flatMap(p => (p.tags || []).map(norm)))];
  const count = h("span", { class: "count" });
  const grid = h("div", { class: "grid" }, list.map(p => {
    const c = card(p);
    c.dataset.tags = (p.tags || []).map(norm).join("|");
    return c;
  }));
  const filters = h("div", { class: "filters", role: "group", "aria-label": `Filter ${title}` },
    (tags.length ? ["all", ...tags] : []).map(t =>
      h("button", { type: "button", "data-t": t, onclick: () => showTag(t) }, t)));

  function showTag(t) {
    filters.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.t === t)));
    let n = 0;
    grid.querySelectorAll(".card").forEach(c => {
      const show = t === "all" || c.dataset.tags.split("|").includes(t);
      c.hidden = !show;
      if (show) { n++; c.classList.add("in"); }
    });
    count.textContent = `${n} project`;
  }
  showTag("all");

  return h("section", { class: "work", id, "aria-labelledby": id + "-title" },
    h("h2", { class: "sec-title reveal", id: id + "-title" }, title, h("sup", {}, String(list.length))),
    h("div", { class: "toolbar" }, filters, count),
    list.length ? grid : h("p", { class: "sub empty-note" }, emptyText));
}

// ---------- Photography: feed 1:1 + lightbox ----------
// Info foto: judul, deskripsi (kolom "caption"), kamera + lensa, dan setting.
function photoMeta(x) {
  return {
    title: (x.title || "").trim(),
    desc: (x.caption || "").trim(),
    gear: [x.camera, x.lens].map(v => (v || "").trim()).filter(Boolean).join(" · "),
    settings: (x.settings || "").trim(),
  };
}

function metaNodes(m) {
  return [
    m.title ? h("strong", { class: "pi-title" }, m.title) : null,
    m.desc ? h("span", { class: "pi-desc" }, m.desc) : null,
    m.gear ? h("span", { class: "pi-gear" }, m.gear) : null,
    m.settings ? h("span", { class: "pi-gear" }, m.settings) : null,
  ].filter(Boolean);
}

function photoSection(photos, title) {
  const list = photos.filter(x => safeUrl(x.image_url));
  if (!list.length) return null;
  let cur = 0, opener = null;
  const img = h("img", { alt: "" });
  const info = h("div", { class: "lb-info" });
  const count = h("span", { class: "lb-count" });
  const btn = (cls, label, text, fn) => h("button", { type: "button", class: "lb-btn " + cls, "aria-label": label, onclick: e => { e.stopPropagation(); fn(); } }, text);
  const lb = h("div", { class: "lightbox", role: "dialog", "aria-modal": "true", "aria-label": "Photo viewer", hidden: true, onclick: () => close() },
    btn("lb-close", "Close", "✕", () => close()),
    btn("lb-prev", "Previous photo", "‹", () => go(-1)),
    btn("lb-next", "Next photo", "›", () => go(1)),
    h("figure", { onclick: e => e.stopPropagation() }, img, h("figcaption", {}, info, count)));
  const show = i => {
    cur = (i + list.length) % list.length;
    const x = list[cur], m = photoMeta(x);
    img.src = safeUrl(x.image_url);
    img.alt = m.title || m.desc || `Photo ${cur + 1}`;
    info.replaceChildren(...metaNodes(m));
    count.textContent = `${cur + 1} / ${list.length}`;
  };
  const go = d => show(cur + d);
  function onKey(e) {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "ArrowRight") go(1);
  }
  function open(i, from) {
    opener = from; show(i);
    lb.hidden = false; document.body.classList.add("lb-open");
    document.addEventListener("keydown", onKey);
    lb.querySelector(".lb-close").focus();
  }
  function close() {
    lb.hidden = true; document.body.classList.remove("lb-open");
    document.removeEventListener("keydown", onKey);
    opener?.focus();
  }
  const grid = h("div", { class: "photo-grid" }, list.map((x, i) => {
    const m = photoMeta(x), nodes = metaNodes(m);
    return h("button", { type: "button", class: "photo reveal", "aria-label": m.title ? `Open photo: ${m.title}` : `Open photo ${i + 1}`, onclick: e => open(i, e.currentTarget) },
      h("img", { src: safeUrl(x.image_url), alt: m.title || m.desc || "", loading: "lazy", decoding: "async" }),
      nodes.length ? h("span", { class: "photo-info" }, nodes) : null);
  }));
  return h("section", { class: "work", id: "photography", "aria-labelledby": "photography-title" },
    h("h2", { class: "sec-title reveal", id: "photography-title" }, title, h("sup", {}, String(list.length))),
    grid, lb);
}

// ---------- Blog: daftar tulisan ----------
function blogSection(posts, title) {
  return h("section", { class: "work", id: "blog", "aria-labelledby": "blog-title" },
    h("h2", { class: "sec-title reveal", id: "blog-title" }, title, h("sup", {}, String(posts.length))),
    h("div", { class: "post-list" }, posts.map(p => h("a", { class: "post-row reveal", href: postUrl(p) },
      h("span", { class: "period" }, fmtDate(p.published_on)),
      h("div", {},
        h("p", { class: "t" }, p.title),
        p.excerpt ? h("p", { class: "d" }, p.excerpt) : null,
        h("p", { class: "post-meta" }, [...(p.tags || []).slice(0, 3), `${readMinutes(p.blocks)} min read`].join(" · ")))))));
}

// ---------- Blok about / cv / kontak ----------
const block = (id, title, ...content) =>
  h("section", { class: "block", id }, h("h2", { class: "reveal" }, title), h("div", { class: "reveal" }, content));

const periodOf = r => fmtPeriod(r.start_ym, r.end_ym) || r.period || "";

// Entri dengan nama perusahaan/institusi yang sama dikelompokkan (jenjang karir).
// Urutan kelompok mengikuti entri terbarunya; di dalam kelompok, jabatan terbaru di atas.
function groupByCompany(items) {
  const map = new Map();
  for (const r of items) {
    const key = (r.title || "").trim().toLowerCase();
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(r);
  }
  return [...map.values()];
}

const cvRow = r => h("div", { class: "cv-row" },
  h("span", { class: "period" }, periodOf(r)),
  h("div", {},
    h("p", { class: "t" }, r.title),
    r.org ? h("p", { class: "o" }, r.org) : null,
    r.description ? h("p", { class: "d" }, r.description) : null));

// Satu perusahaan, beberapa jabatan (mis. Junior → Intermediate → Senior).
function careerRow(roles) {
  const starts = roles.map(r => r.start_ym).filter(Boolean).sort();
  const open = roles.some(r => r.end_ym === "present");
  const ends = roles.map(r => r.end_ym).filter(v => v && v !== "present").sort();
  const total = fmtPeriod(starts[0], open ? "present" : ends[ends.length - 1]);
  return h("div", { class: "cv-row" },
    h("span", { class: "period" }, total),
    h("div", {},
      h("p", { class: "t" }, roles[0].title),
      h("ol", { class: "career" }, roles.map(r => h("li", {},
        h("p", { class: "o career-role" }, r.org || "—"),
        h("p", { class: "period career-period" }, periodOf(r)),
        r.description ? h("p", { class: "d" }, r.description) : null)))));
}

function cvBlock(cv, skills, title) {
  const EN = { pengalaman: "Experience", pendidikan: "Education", organisasi: "Organizations", sertifikat: "Certificates & Awards" };
  const groups = CV_TYPES
    .map(([type, label]) => [EN[type] || label, cv.filter(c => c.type === type)])
    .filter(([, items]) => items.length)
    .map(([label, items]) => h("div", { class: "cv-group" },
      h("h3", {}, label),
      groupByCompany(items).map(g => g.length === 1 ? cvRow(g[0]) : careerRow(g))));
  if (skills?.length) {
    groups.push(h("div", { class: "cv-group" }, h("h3", {}, "Skill"),
      h("div", { class: "chips" }, skills.map(s => h("span", { class: "chip" }, s)))));
  }
  return groups.length ? block("cv", title, groups) : null;
}

function render({ profile: p, projects, cv, photos, posts, demo }) {
  document.title = p.name || "Portofolio";
  setupChrome(p.name);
  renderSidebar(p);

  // Urutan, judul, tampil/sembunyi, dan jumlah kolom mengikuti pengaturan di admin (Layout).
  const build = {
    design: t => projectSection("design", t, projects.filter(x => !isResearch(x)), "No design projects yet."),
    research: t => projects.some(isResearch) ? projectSection("research", t, projects.filter(isResearch), "") : null,
    photography: t => photos.length ? photoSection(photos, t) : null,
    blog: t => posts.length ? blogSection(posts, t) : null,
    cv: t => cvBlock(cv, p.skills, t),
  };
  app.replaceChildren(...[
    demo ? h("div", { class: "notice" }, "Demo mode: data is only stored in this browser.") : null,
    ...readLayout(p.layout).filter(x => !x.hidden).map(x => {
      const el = build[x.id](x.title);
      if (el && x.cols) { el.classList.add("has-cols", "cols-" + x.cols); }
      return el;
    }),
  ].filter(Boolean));

  hideMissingNav();
  reveal();
}

// Preview di admin (tab Layout): susunan yang belum disimpan dikirim lewat pesan.
const isPreview = window.parent !== window && new URLSearchParams(location.search).has("preview");

load()
  .then(async data => {
    if (await maintenanceGate(await getClient(), data.profile)) return;
    render(data);
    if (isPreview) {
      document.documentElement.classList.add("preview");
      window.addEventListener("message", e => {
        if (e.origin !== location.origin || e.data?.type !== "layout") return;
        data.profile.layout = e.data.layout;
        render(data);
      });
      window.parent.postMessage({ type: "preview-ready" }, location.origin);
    } else {
      // Menu di halaman ini menggulir ke bagiannya tanpa menambah #… ke alamat.
      cleanHashNav();
    }
  })
  .catch(e => {
  app.replaceChildren(h("p", { class: "sub", style: "padding:96px 0" }, "Failed to load: " + (e.message || e)));
});
