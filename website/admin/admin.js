import { readLayout } from "../layout.js";
import { icon, pickIcon, hasIcon, ICON_CHOICES } from "../icons.js";
import { getClient, isConfigured, CV_TYPES, BUCKET, h, slugify, projectUrl, postUrl, MONTHS, fmtPeriod, sortProjects, sortCv } from "../db.js";

const root = document.getElementById("admin");
const sb = await getClient();

// ---------- Form fields ----------
const YEARS = Array.from({ length: 2050 - 1980 + 1 }, (_, i) => String(2050 - i)); // 2050 → 1980

const PROFILE_FIELDS = [
  { k: "name", label: "Name", req: true },
  { k: "email", label: "Public email", type: "email" },
  { k: "skills", label: "Skills", type: "tags", hint: "Separate with commas." },
  { k: "links", label: "Links", type: "linklist", toggle: true, hint: "Shown in the sidebar. The icon is picked automatically from the address (LinkedIn, Instagram, GitHub, Facebook, X, YouTube, TikTok, Behance, Dribbble, Telegram, Figma, WhatsApp…). Untick “Show” to hide a link without deleting it." },
  { k: "cv_url", label: "CV file (PDF)", type: "file", accept: "application/pdf", folder: "cv", hint: "Shown as the “CV” link in the sidebar." },
  { k: "logo_url", label: "Logo", type: "file", accept: "image/png,image/jpeg,image/webp,image/svg+xml", folder: "logo", hint: "Shown in the sidebar, the phone top bar and the browser tab. A square PNG with a transparent background looks best. Empty the box and Save to go back to the default logo." },
];

const projectFields = research => [
  { k: "title", label: "Title", req: true },
  { k: "hidden", label: "Visibility", type: "visibility", hint: "Hidden projects stay saved here but don't appear on the website. You can switch this any time." },
  { k: "slug", label: "Page address", type: "slug", hint: "Leave empty to generate it from the title. Lowercase letters, numbers and - only." },
  { k: "subtitle", label: "Short subtitle", hint: "Shown under the title on the card." },
  { k: "year", label: "Year", type: "year", hint: "Projects are sorted automatically, newest year first." },
  { k: "location", label: "Location", hint: "City, Country (e.g. Jakarta, Indonesia). Shown as “2027 | Jakarta, Indonesia”." },
  { k: "role", label: "My role", hint: "Your role in this project (e.g. Research assistant, Lead designer). Shown on the card and the project page." },
  research ? { k: "pdf_url", label: "Paper (PDF)", type: "file", accept: "application/pdf", folder: "papers", hint: "Visitors can read a preview on the project page and download the PDF. Max 50 MB." } : null,
  { k: "description", label: "Description", type: "textarea", rows: 6, hint: "Intro text on the project page. Separate paragraphs with an empty line." },
  { k: "links", label: "Links", type: "linklist", hint: "Add as many as you like (e.g. Behance, Publication, Competition page). Each shows on the project page as “Label ↗”." },
  { k: "tags", label: "Categories / tags", type: "tags", hint: "Separate with commas. Also used as filters on the home page (e.g. residential, interior)." },
  { k: "image_url", label: "Cover image (card thumbnail)", type: "file", accept: "image/*", folder: "projects", hint: "Shown on the home page card. On the project page, the cover only appears when there are no content blocks." },
  { k: "icon_url", label: "Project icon (small square)", type: "file", accept: "image/*", folder: "projects", hint: "Small square logo or icon shown next to the title on the card. Square images (e.g. 200 × 200 px) work best. Leave empty to show the initials." },
  { k: "blocks", label: "Project page content", type: "blocks" },
].filter(Boolean);

const POST_FIELDS = [
  { k: "title", label: "Title", req: true },
  { k: "hidden", label: "Status", type: "visibility", labels: ["Published (visible on the website)", "Draft (only you can see it)"], hint: "Keep it as Draft while you are still writing. Switch to Published when it's ready." },
  { k: "published_on", label: "Date", type: "date", hint: "Posts are sorted automatically, newest date first." },
  { k: "slug", label: "Page address", type: "slug", base: "mikhellonkwa.site/blog/", hint: "Leave empty to generate it from the title. Lowercase letters, numbers and - only." },
  { k: "excerpt", label: "Short summary", type: "textarea", rows: 3, hint: "Shown under the title in the blog list and at the top of the post." },
  { k: "tags", label: "Tags", type: "tags", hint: "Separate with commas." },
  { k: "cover_url", label: "Cover image", type: "file", accept: "image/*", folder: "blog", hint: "Shown at the top of the post. Optional." },
  { k: "blocks", label: "Post content", type: "blocks", hint: "Write like a blog: add Text and Heading blocks, and drop in images, galleries, videos or before/after whenever you want. Reorder with ↑ ↓." },
];

const CV_FIELDS = [
  { k: "type", label: "Section", type: "select", options: CV_TYPES },
  { k: "title", label: "Company / Institution", req: true, hint: "e.g. ALIEN Design Consultant, Universitas Indonesia, IAI. Positions with exactly the same name are grouped as one career path on the website." },
  { k: "org", label: "Position / Major / Title", hint: "e.g. Junior Architect, Bachelor of Architecture. Promoted? Use “+ Promotion” on the entry to add the next position." },
  { k: "period", label: "Period", type: "period" },
  { k: "description", label: "Description", type: "textarea" },
];

// Tabs in the admin and what each one manages.
const LISTS = {
  design: { table: "projects", kind: "work", fields: projectFields(false), noun: "design project", sort: sortProjects },
  research: { table: "projects", kind: "research", fields: projectFields(true), noun: "research", sort: sortProjects },
  cv: { table: "cv_items", fields: CV_FIELDS, noun: "entry", sort: sortCv },
  blog: { table: "posts", fields: POST_FIELDS, noun: "post", defaults: { hidden: true, published_on: new Date().toISOString().slice(0, 10) },
    sort: list => [...list].sort((a, b) => (b.published_on || "").localeCompare(a.published_on || "") || (b.created_at || "").localeCompare(a.created_at || "")) },
};

const SUMMARY = {
  projects: r => [r.hidden ? "HIDDEN" : null, r.year, r.location, r.role, r.pdf_url ? "PDF" : null, (r.tags || []).join(", "), r.slug ? "/project/" + r.slug : null,
    Array.isArray(r.blocks) && r.blocks.length ? `${r.blocks.length} content block${r.blocks.length > 1 ? "s" : ""}` : null],
  posts: r => [r.hidden ? "DRAFT" : "PUBLISHED", r.published_on, (r.tags || []).join(", "), r.slug ? "/blog/" + r.slug : null,
    Array.isArray(r.blocks) && r.blocks.length ? `${r.blocks.length} content block${r.blocks.length > 1 ? "s" : ""}` : null],
  cv_items: r => [CV_TYPES.find(([k]) => k === r.type)?.[1], r.org, fmtPeriod(r.start_ym, r.end_ym) || r.period],
};

// ---------- Helpers ----------
async function upload(file, folder) {
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw error;
  return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

function errBox(error) {
  const msg = error.message || String(error);
  const hint = /relation|does not exist|schema cache|column/i.test(msg)
    ? " The database may be missing a column — run supabase-setup.sql again."
    : "";
  return h("div", { class: "notice" }, "Error: " + msg + hint);
}

// Supabase doesn't error when row-level security blocks an update/delete; it just changes 0 rows.
function mustChange(data) {
  if (!data || !data.length) throw new Error("Not allowed. Make sure you are signed in with the admin email.");
}

function parse(f, raw) {
  if (f.type === "tags") return raw.split(",").map(s => s.trim()).filter(Boolean);
  if (f.type === "number") return parseInt(raw, 10) || 0;
  if (f.type === "date") return raw || new Date().toISOString().slice(0, 10);
  if (f.type === "visibility") return raw === "hidden";
  return raw.trim();
}

const option = (value, label) => h("option", { value }, label);

// Month + year dropdowns. "present" and "" (no end date) are allowed for the end.
function periodField(f, row) {
  const monthSel = () => h("select", { "aria-label": "Month" }, option("", "Month"), MONTHS.map((m, i) => option(String(i + 1).padStart(2, "0"), m)));
  const sm = monthSel(), em = monthSel();
  const sy = h("select", { "aria-label": "Start year" }, option("", "Year"), YEARS.map(y => option(y, y)));
  const ey = h("select", { "aria-label": "End year" },
    option("present", "Present"), option("none", "No end date"), YEARS.map(y => option(y, y)));

  const [s1, s2] = (row.start_ym || "").split("-");
  sy.value = s1 || ""; sm.value = s2 || "";
  if (row.end_ym === "present" || (!row.end_ym && !row.start_ym)) ey.value = "present";
  else if (!row.end_ym) ey.value = "none";
  else { const [e1, e2] = row.end_ym.split("-"); ey.value = e1; em.value = e2 || ""; }

  const preview = h("small", { class: "slug-preview" });
  const value = () => {
    const start_ym = sy.value ? `${sy.value}-${sm.value || "01"}` : "";
    const end_ym = ey.value === "present" ? "present" : ey.value === "none" ? "" : `${ey.value}-${em.value || "01"}`;
    return { start_ym, end_ym, period: fmtPeriod(start_ym, end_ym) };
  };
  const sync = () => {
    em.disabled = ey.value === "present" || ey.value === "none";
    preview.textContent = value().period ? "Shown as: " + value().period : "";
  };
  [sm, sy, em, ey].forEach(s => s.addEventListener("change", sync));
  sync();

  return {
    node: h("div", { class: "field" }, h("span", {}, f.label),
      h("div", { class: "period-grid" },
        h("span", { class: "sub" }, "Start"), sm, sy,
        h("span", { class: "sub" }, "End"), em, ey),
      preview),
    get: () => {
      const v = value();
      if (!v.start_ym) throw new Error("Choose a start month and year.");
      if (v.end_ym && v.end_ym !== "present" && v.end_ym < v.start_ym) throw new Error("The end date is before the start date.");
      return v;
    },
    multi: true,
  };
}

// Several links, each with a label. Older projects with a single "url" are carried over.
const hostLabel = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
function linkListField(f, v, row) {
  let items = Array.isArray(v) ? clone(v) : [];
  if (!items.length && row.url) items = [{ label: "Open project", url: row.url }];
  const list = h("div", { class: "link-list" });
  const swap = (i, j) => { [items[i], items[j]] = [items[j], items[i]]; draw(); };
  const draw = () => list.replaceChildren(...(items.length ? items.map((it, i) => {
    const label = h("input", { type: "text", placeholder: "Label (e.g. Behance)", "aria-label": `Link ${i + 1} label` });
    label.value = it.label || "";
    label.addEventListener("input", () => { it.label = label.value; });
    const url = h("input", { type: "url", placeholder: "https://…", "aria-label": `Link ${i + 1} URL` });
    url.value = it.url || "";
    const ic = h("span", { class: "link-ic", "aria-hidden": "true" });
    const iconSel = f.toggle ? h("select", { "aria-label": `Link ${i + 1} icon`, title: "Icon: Auto picks it from the address" },
      option("", "Icon: auto"), ICON_CHOICES.map(([k, name]) => option(k, name))) : null;
    if (iconSel) { iconSel.value = hasIcon(it.icon) ? it.icon : ""; iconSel.addEventListener("change", () => { it.icon = iconSel.value; paintIcon(); }); }
    const paintIcon = () => ic.replaceChildren(icon(hasIcon(it.icon) ? it.icon : pickIcon(it.label, it.url)));
    label.addEventListener("input", paintIcon);
    url.addEventListener("input", () => { it.url = url.value; paintIcon(); });
    paintIcon();
    const show = f.toggle ? h("label", { class: "check link-show", title: "Untick to hide this link on the website" },
      h("input", { type: "checkbox", checked: !it.hidden, onchange: e => { it.hidden = !e.target.checked; } }), "Show") : null;
    return h("div", { class: "link-row" + (f.toggle ? " with-toggle" : "") }, ...(f.toggle ? [ic] : []), label, url, iconSel, show,
      iconBtn("↑", "Move up", () => swap(i, i - 1), i === 0),
      iconBtn("✕", "Remove link", () => { items.splice(i, 1); draw(); }));
  }) : [h("p", { class: "sub" }, "No links yet.")]));
  const add = h("button", {
    type: "button", class: "btn ghost sm",
    onclick: () => { items.push({ label: "", url: "" }); draw(); list.lastElementChild?.querySelector("input")?.focus(); },
  }, "+ Add link");
  draw();
  return {
    node: group(f.label, list, h("div", {}, add), f.hint ? h("small", {}, f.hint) : null),
    get: () => items
      .map(it => ({ label: (it.label || "").trim(), url: (it.url || "").trim(), hidden: !!it.hidden, icon: hasIcon(it.icon) ? it.icon : "" }))
      .filter(it => it.url)
      .map(it => {
        if (!/^(https?:\/\/|mailto:)/i.test(it.url)) throw new Error(`Link "${it.url}" must start with https://`);
        return { label: it.label || hostLabel(it.url), url: it.url, ...(f.toggle && it.hidden ? { hidden: true } : {}), ...(f.toggle && it.icon ? { icon: it.icon } : {}) };
      }),
  };
}

function field(f, v, row) {
  if (f.type === "blocks") return blockEditor(f, v);
  if (f.type === "period") return periodField(f, row);
  if (f.type === "linklist") return linkListField(f, v, row);
  let input;
  const extra = [];

  if (f.type === "slug") {
    input = h("input", { type: "text", placeholder: "generated from the title", spellcheck: "false" });
    input.value = v ?? "";
    const show = h("small", { class: "slug-preview" });
    const upd = () => { show.textContent = (f.base || "mikhellonkwa.site/project/") + (slugify(input.value) || "…"); };
    input.addEventListener("input", upd);
    upd();
    return {
      node: h("label", { class: "field" }, h("span", {}, f.label), input, show, h("small", {}, f.hint)),
      get: () => slugify(input.value),
    };
  }

  if (f.type === "textarea") {
    input = h("textarea", { rows: f.rows || 4 });
    input.value = v ?? "";
  } else if (f.type === "select") {
    input = h("select", {}, f.options.map(([val, label]) => option(val, label)));
    input.value = v ?? f.options[0][0];
  } else if (f.type === "visibility") {
    input = h("select", {}, option("shown", f.labels?.[0] || "Shown on website"), option("hidden", f.labels?.[1] || "Hidden"));
    input.value = v ? "hidden" : "shown";
  } else if (f.type === "year") {
    input = h("select", {}, option("", "—"), YEARS.map(y => option(y, y)));
    input.value = YEARS.includes(String(v)) ? String(v) : "";
  } else if (f.type === "tags") {
    input = h("input", { type: "text" });
    input.value = (v || []).join(", ");
  } else if (f.type === "file") {
    input = h("input", { type: "url", placeholder: "Upload a file below, or paste a URL" });
    input.value = v ?? "";
    const preview = h("div", { class: "preview" });
    const status = h("span", { class: "status" });
    const showPreview = () => {
      const u = input.value.trim();
      preview.replaceChildren(
        !u ? "" : f.accept.startsWith("image")
          ? h("img", { src: u, alt: "" })
          : h("a", { href: u, target: "_blank", rel: "noopener" }, "View file ↗"));
    };
    const fileIn = h("input", {
      type: "file", accept: f.accept,
      onchange: async () => {
        const file = fileIn.files[0];
        if (!file) return;
        if (file.size > 50 * 1024 * 1024) { status.textContent = "File is larger than 50 MB. Please make it smaller."; fileIn.value = ""; return; }
        status.textContent = "Uploading…";
        try {
          input.value = await upload(file, f.folder);
          status.textContent = "Uploaded ✓ (remember to click Save)";
          showPreview();
        } catch (e) {
          status.textContent = "Upload failed: " + e.message;
        }
      },
    });
    input.addEventListener("input", showPreview);
    showPreview();
    extra.push(fileIn, status, preview);
  } else {
    input = h("input", { type: f.type || "text" });
    input.value = v ?? "";
  }
  if (f.req) input.required = true;

  return {
    node: h("label", { class: "field" }, h("span", {}, f.label), input, extra, f.hint ? h("small", {}, f.hint) : null),
    get: () => parse(f, input.value),
    input,
  };
}

// ---------- Content block editor (project page) ----------
const BLOCK_TYPES = {
  heading: { label: "Heading", make: () => ({ type: "heading", text: "", level: 2, size: "small" }) },
  text: { label: "Text", make: () => ({ type: "text", text: "", size: "small" }) },
  image: { label: "Image", make: () => ({ type: "image", url: "", caption: "", size: "normal" }) },
  gallery: { label: "Gallery", make: () => ({ type: "gallery", images: [], columns: 2, size: "normal" }) },
  slider: { label: "Slider", make: () => ({ type: "slider", images: [], size: "normal" }) },
  beforeafter: { label: "Before / After", make: () => ({ type: "beforeafter", before: "", after: "", beforeLabel: "Before", afterLabel: "After", caption: "", size: "normal" }) },
  video: { label: "Video", make: () => ({ type: "video", url: "", caption: "", autoplay: false, size: "normal" }) },
};
const SIZES = [["small", "Width: small"], ["normal", "Width: medium"], ["full", "Width: full"]];
const clone = v => JSON.parse(JSON.stringify(v ?? null));

const iconBtn = (text, label, onclick, disabled) =>
  h("button", { type: "button", class: "btn ghost sm icon", "aria-label": label, title: label, onclick, disabled: !!disabled }, text);

// Labelled group (a div, since it can hold more than one input).
const group = (label, ...kids) => h("div", { class: "field" }, h("span", {}, label), kids);

function bindText(obj, key, { area = false, rows = 4, placeholder = "", label = "" } = {}) {
  const el = area ? h("textarea", { rows, placeholder, "aria-label": label }) : h("input", { type: "text", placeholder, "aria-label": label });
  el.value = obj[key] ?? "";
  el.addEventListener("input", () => { obj[key] = el.value; });
  return el;
}

// One file (image / video): upload or paste a URL.
function mediaInput(obj, key, { accept = "image/*", label = "Image", hint = "" } = {}) {
  const url = h("input", { type: "url", placeholder: "Upload a file, or paste a URL", "aria-label": label });
  url.value = obj[key] || "";
  const preview = h("div", { class: "preview" });
  const status = h("span", { class: "status" });
  const show = () => {
    const u = url.value.trim();
    obj[key] = u;
    const isEmbed = /youtu\.?be|vimeo\.com/.test(u);
    preview.replaceChildren(!u ? "" : accept.startsWith("image") ? h("img", { src: u, alt: "" })
      : !isEmbed ? h("video", { src: u, controls: true, preload: "metadata" })
      : h("a", { href: u, target: "_blank", rel: "noopener" }, "View video ↗"));
  };
  const file = h("input", {
    type: "file", accept, "aria-label": "Choose file: " + label,
    onchange: async () => {
      const f = file.files[0];
      if (!f) return;
      if (f.size > 50 * 1024 * 1024) { status.textContent = "File is larger than 50 MB. Make it smaller, or upload to YouTube and paste the link."; file.value = ""; return; }
      status.textContent = "Uploading…";
      try {
        url.value = await upload(f, accept.startsWith("video") ? "videos" : "projects");
        status.textContent = "Uploaded ✓";
        show();
      } catch (e) { status.textContent = "Upload failed: " + e.message; }
      file.value = "";
    },
  });
  url.addEventListener("input", show);
  show();
  return group(label, url, file, status, preview, hint ? h("small", {}, hint) : null);
}

// Several images (gallery / slider): bulk upload, reorder, captions.
function imagesInput(obj) {
  obj.images = Array.isArray(obj.images) ? obj.images : [];
  const list = h("div", { class: "img-list" });
  const status = h("span", { class: "status" });
  const swap = (i, j) => { [obj.images[i], obj.images[j]] = [obj.images[j], obj.images[i]]; draw(); };
  const draw = () => list.replaceChildren(...obj.images.map((im, i) => {
    const cap = h("input", { type: "text", placeholder: "Caption (optional)", "aria-label": `Caption for image ${i + 1}` });
    cap.value = im.caption || "";
    cap.addEventListener("input", () => { im.caption = cap.value; });
    return h("div", { class: "img-item" },
      h("img", { src: im.url, alt: `Image ${i + 1}` }),
      cap,
      h("div", { class: "img-tools" },
        iconBtn("←", "Move left", () => swap(i, i - 1), i === 0),
        iconBtn("→", "Move right", () => swap(i, i + 1), i === obj.images.length - 1),
        iconBtn("✕", "Remove image", () => { obj.images.splice(i, 1); draw(); })));
  }));
  const file = h("input", {
    type: "file", accept: "image/*", multiple: true, "aria-label": "Choose images (multiple allowed)",
    onchange: async () => {
      const files = [...file.files];
      for (const [n, f] of files.entries()) {
        status.textContent = `Uploading ${n + 1} of ${files.length}…`;
        try { obj.images.push({ url: await upload(f, "projects"), caption: "" }); draw(); }
        catch (e) { status.textContent = "Upload failed: " + e.message; file.value = ""; return; }
      }
      status.textContent = `${files.length} image${files.length > 1 ? "s" : ""} uploaded ✓`;
      file.value = "";
    },
  });
  draw();
  return group("Images (you can select several at once)", file, status, list);
}

function blockBody(b) {
  switch (b.type) {
    case "heading": {
      const lv = h("select", { "aria-label": "Heading size" }, option("2", "Large heading"), option("3", "Small heading"));
      lv.value = String(b.level || 2);
      lv.addEventListener("change", () => { b.level = +lv.value; });
      return h("div", { class: "blk-body" }, group("Heading", bindText(b, "text", { label: "Heading" })), group("Size", lv));
    }
    case "text":
      return h("div", { class: "blk-body" },
        group("Text", bindText(b, "text", { area: true, rows: 8, label: "Text", placeholder: "Separate paragraphs with an empty line" })),
        h("small", { class: "sub" }, "Blog formatting: **bold**, *italic*, [link text](https://…). Start lines with “- ” for a bullet list, “1. ” for a numbered list, or “> ” for a quote."));
    case "image":
      return h("div", { class: "blk-body" }, mediaInput(b, "url", { label: "Image" }), group("Caption", bindText(b, "caption", { label: "Caption" })));
    case "gallery": {
      const cols = h("select", { "aria-label": "Columns" }, [1, 2, 3].map(n => option(String(n), `${n} column${n > 1 ? "s" : ""}`)));
      cols.value = String(b.columns || 2);
      cols.addEventListener("change", () => { b.columns = +cols.value; });
      return h("div", { class: "blk-body" }, group("Layout", cols), imagesInput(b));
    }
    case "slider":
      return h("div", { class: "blk-body" }, imagesInput(b), h("small", { class: "sub" }, "Visitors can swipe, or use the ← → buttons."));
    case "beforeafter":
      return h("div", { class: "blk-body two" },
        mediaInput(b, "before", { label: "Before image (left)" }),
        mediaInput(b, "after", { label: "After image (right)" }),
        group("Left label", bindText(b, "beforeLabel", { label: "Left label" })),
        group("Right label", bindText(b, "afterLabel", { label: "Right label" })),
        h("div", { class: "span-2" }, group("Caption", bindText(b, "caption", { label: "Caption" }))),
        h("small", { class: "sub span-2" }, "Use two images with the same size and angle so the comparison lines up."));
    case "video": {
      const ap = h("input", { type: "checkbox" });
      ap.checked = !!b.autoplay;
      ap.addEventListener("change", () => { b.autoplay = ap.checked; });
      return h("div", { class: "blk-body" },
        mediaInput(b, "url", { accept: "video/*", label: "Video", hint: "Upload an MP4 (max 50 MB), or paste a YouTube / Vimeo link." }),
        group("Caption", bindText(b, "caption", { label: "Caption" })),
        h("label", { class: "check" }, ap, "Autoplay muted & loop (video files only, not YouTube)"));
    }
  }
  return h("p", { class: "sub" }, "Unknown block type.");
}

function blockEditor(f, value) {
  const blocks = Array.isArray(value) ? clone(value) : [];
  const list = h("div", { class: "blk-list" });

  const move = (i, d) => { const j = i + d; [blocks[i], blocks[j]] = [blocks[j], blocks[i]]; draw(); };
  const remove = i => { if (confirm("Delete this block?")) { blocks.splice(i, 1); draw(); } };

  function card(b, i) {
    const size = h("select", { "aria-label": "Block width" }, SIZES.map(([v, l]) => option(v, l)));
    size.value = b.size || "normal";
    size.addEventListener("change", () => { b.size = size.value; });
    return h("div", { class: "blk-card" },
      h("div", { class: "blk-head" },
        h("strong", {}, `${i + 1}. ${BLOCK_TYPES[b.type]?.label || b.type}`),
        h("span", { class: "blk-tools" },
          size,
          iconBtn("↑", "Move up", () => move(i, -1), i === 0),
          iconBtn("↓", "Move down", () => move(i, 1), i === blocks.length - 1),
          iconBtn("✕", "Delete block", () => remove(i)))),
      blockBody(b));
  }

  const draw = () => list.replaceChildren(...(blocks.length
    ? blocks.map(card)
    : [h("p", { class: "sub blk-empty" }, "No content yet. Add blocks below: image, gallery, slider, before/after, video or text.")]));

  const adders = h("div", { class: "blk-add" },
    h("span", { class: "sub" }, "+ Add:"),
    Object.entries(BLOCK_TYPES).map(([, d]) => h("button", {
      type: "button", class: "btn ghost sm",
      onclick: () => { blocks.push(d.make()); draw(); list.lastElementChild?.scrollIntoView({ behavior: "smooth", block: "center" }); },
    }, d.label)));

  draw();
  return {
    node: h("div", { class: "field blk-editor" },
      h("span", {}, f.label),
      h("small", {}, f.hint || "Build the project page however you like. Reorder with ↑ ↓ and set each block's width. Click Save when you're done."),
      list, adders),
    get: () => clone(blocks),
  };
}

function buildForm(fields, values, onSave, submitLabel = "Save", onCancel) {
  const parts = fields.map(f => field(f, values[f.k], values));
  const status = h("span", { class: "status" });
  const btn = h("button", { class: "btn", type: "submit" }, submitLabel);
  return h("form", {
    class: "form",
    onsubmit: async e => {
      e.preventDefault();
      btn.disabled = true;
      status.textContent = "Saving…";
      try {
        const vals = {};
        fields.forEach((f, i) => {
          const v = parts[i].get();
          if (parts[i].multi) Object.assign(vals, v); else vals[f.k] = v;
        });
        await onSave(vals);
        status.textContent = "Saved ✓";
      } catch (err) {
        status.textContent = "Couldn't save: " + (err.message || err);
      } finally {
        btn.disabled = false;
      }
    },
  },
    parts.map(p => p.node),
    h("div", { class: "actions" },
      btn,
      onCancel ? h("button", { type: "button", class: "btn ghost", onclick: onCancel }, "Cancel") : null,
      status));
}

// ---------- Pages ----------
function showLogin(msg = "") {
  const email = h("input", { type: "email", required: true, autocomplete: "username", placeholder: "Email" });
  const pass = h("input", { type: "password", required: true, autocomplete: "current-password", placeholder: "Password" });
  const status = h("p", { class: "status" }, msg);
  const btn = h("button", { class: "btn", type: "submit" }, "Sign in");
  root.replaceChildren(h("form", {
    class: "login",
    onsubmit: async e => {
      e.preventDefault();
      btn.disabled = true;
      status.textContent = "Signing in…";
      const { data, error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pass.value });
      btn.disabled = false;
      if (error) { status.textContent = "Couldn't sign in: " + error.message; return; }
      showDashboard(data.session);
    },
  },
    h("h1", {}, "Admin"),
    h("p", { class: "sub" }, "Sign in to manage your portfolio."),
    email, pass, btn, status));
  email.focus();
}

let currentTab = "profile";

function showDashboard(session) {
  const tabs = [["profile", "Profile"], ["layout", "Layout"], ["design", "Design"], ["research", "Research"], ["photography", "Photography"], ["blog", "Blog"], ["cv", "Personal Background"]];
  const body = h("div", {});
  const nav = h("nav", { class: "tabs" },
    tabs.map(([k, label]) => h("button", { type: "button", "data-k": k, onclick: () => open(k) }, label)));

  root.replaceChildren(
    h("div", { class: "topbar" },
      h("span", { class: "sub" }, session.user.email),
      h("span", { class: "right" },
        h("a", { href: "../", target: "_blank", rel: "noopener" }, "View site ↗"),
        h("button", { class: "btn ghost sm", type: "button", onclick: async () => { await sb.auth.signOut(); showLogin(); } }, "Sign out"))),
    nav, body);

  function open(k) {
    currentTab = k;
    nav.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.k === k));
    if (k === "profile") renderProfile(body);
    else if (k === "photography") renderPhotos(body);
    else if (k === "layout") renderLayout(body);
    root.classList.toggle("wide", k === "layout");
    if (k === "layout" || k === "photography" || k === "profile") return;
    renderList(body, k);
  }
  open(LISTS[currentTab] || ["profile", "photography", "layout"].includes(currentTab) ? currentTab : "profile");
}

// ---------- Layout halaman utama ----------
async function renderLayout(body) {
  body.replaceChildren(h("p", { class: "sub" }, "Loading…"));
  const { data, error } = await sb.from("profile").select("*").eq("id", 1).maybeSingle();
  if (error) return body.replaceChildren(errBox(error));
  const canSave = !!data && "layout" in data;
  let items = readLayout(data?.layout);
  let dragFrom = null;

  const value = () => ({ sections: items.map(x => ({ id: x.id, title: x.title, hidden: x.hidden, cols: x.cols })) });
  const list = h("div", { class: "layout-list" });
  const status = h("span", { class: "status" });
  const frame = h("iframe", { src: "../?preview", title: "Preview of your website" });
  const stage = h("div", { class: "layout-stage" }, frame);
  const send = () => frame.contentWindow?.postMessage({ type: "layout", layout: value() }, location.origin);
  const changed = () => { status.textContent = canSave ? "Not saved yet" : ""; send(); };

  let device = 1200;
  const fit = () => {
    const scale = Math.min(1, stage.clientWidth / device);
    frame.style.width = device + "px";
    frame.style.height = 640 / scale + "px";
    frame.style.transform = `scale(${scale})`;
    frame.style.marginLeft = Math.max(0, (stage.clientWidth - device * scale) / 2) + "px";
  };
  const onMsg = e => {
    if (!frame.isConnected) return window.removeEventListener("message", onMsg);
    if (e.source === frame.contentWindow && e.data?.type === "preview-ready") send();
  };
  window.addEventListener("message", onMsg);
  new ResizeObserver(fit).observe(stage);

  const move = (from, to) => {
    if (to < 0 || to >= items.length || from === to) return;
    items.splice(to, 0, items.splice(from, 1)[0]);
    draw(); changed();
  };
  function draw() {
    list.replaceChildren(...items.map((x, i) => {
      const title = h("input", { type: "text", "aria-label": "Section title", maxlength: "40" });
      title.value = x.title;
      title.addEventListener("input", () => { x.title = title.value; changed(); });
      const show = h("input", { type: "checkbox" });
      show.checked = !x.hidden;
      show.addEventListener("change", () => { x.hidden = !show.checked; row.classList.toggle("off", x.hidden); changed(); });
      let cols = h("span", {});
      if (x.options) {
        cols = h("select", { "aria-label": "Columns" }, x.options.map(([v, l]) => option(String(v), l)));
        cols.value = String(x.cols);
        cols.addEventListener("change", () => { x.cols = +cols.value; changed(); });
      }
      const grip = h("span", { class: "grip", title: "Drag to reorder", "aria-hidden": "true" }, "⠿");
      const row = h("div", { class: "layout-row" + (x.hidden ? " off" : "") },
        grip, title, cols,
        h("label", { class: "link-show" }, show, "Show"),
        iconBtn("↑", "Move up", () => move(i, i - 1), i === 0),
        iconBtn("↓", "Move down", () => move(i, i + 1), i === items.length - 1));
      // Baris hanya bisa diseret dari pegangannya, supaya teks judul tetap bisa diblok.
      grip.addEventListener("pointerdown", () => { row.draggable = true; });
      row.addEventListener("dragstart", e => { dragFrom = i; e.dataTransfer.setData("text/plain", x.id); e.dataTransfer.effectAllowed = "move"; });
      row.addEventListener("dragend", () => { row.draggable = false; dragFrom = null; });
      row.addEventListener("dragover", e => { if (dragFrom !== null) e.preventDefault(); });
      row.addEventListener("drop", e => { e.preventDefault(); if (dragFrom !== null) move(dragFrom, i); });
      return row;
    }));
  }

  const save = h("button", { class: "btn", type: "button", disabled: !canSave, onclick: async () => {
    status.textContent = "Saving…";
    try {
      const res = await sb.from("profile").update({ layout: value() }).eq("id", 1).select();
      if (res.error) throw res.error;
      mustChange(res.data);
      status.textContent = "Saved ✓";
    } catch (e) { status.textContent = "Couldn't save: " + e.message; }
  } }, "Save layout");
  const reset = h("button", { class: "btn ghost", type: "button", onclick: () => { items = readLayout(null); draw(); changed(); } }, "Back to default");
  const devices = h("div", { class: "layout-devices" }, [["Laptop", 1200], ["Phone", 390]].map(([label, w]) =>
    h("button", { type: "button", class: "btn ghost sm" + (w === device ? " active" : ""), onclick: e => {
      device = w;
      devices.querySelectorAll("button").forEach(b => b.classList.toggle("active", b === e.currentTarget));
      fit();
    } }, label)));

  body.replaceChildren(
    h("p", { class: "sub" }, "Drag ⠿ (or use ↑ ↓) to reorder the sections on your home page. Rename them, hide them or change the number of columns. The preview updates right away; visitors only see it after you click Save."),
    canSave ? "" : h("div", { class: "notice" }, "You can try the preview, but saving needs one database column: run supabase-setup.sql."),
    list,
    h("div", { class: "layout-actions" }, save, reset, status),
    devices, stage);
  draw();
}

// Maintenance switch: saved the moment it's clicked.
function maintenanceCard(profile) {
  const toggle = h("input", { type: "checkbox", class: "switch", role: "switch", "aria-label": "Maintenance mode" });
  toggle.checked = !!profile.maintenance;
  const msg = h("textarea", { rows: 2, placeholder: "This site is being updated. Please check back soon.", "aria-label": "Maintenance message" });
  msg.value = profile.maintenance_message || "";
  const status = h("span", { class: "status" });
  const card = h("div", { class: "maint-card" });
  const state = h("p", { class: "maint-state" });
  const paint = () => {
    card.classList.toggle("on", toggle.checked);
    state.textContent = toggle.checked
      ? "ON: visitors now see the “Under maintenance” page."
      : "Off: the site is live for everyone.";
  };
  const save = async (fields, okText) => {
    status.textContent = "Saving…";
    const res = await sb.from("profile").update(fields).eq("id", 1).select();
    if (res.error || !res.data?.length) {
      status.textContent = "Couldn't save: " + (res.error?.message || "not allowed");
      return false;
    }
    status.textContent = okText;
    return true;
  };
  toggle.addEventListener("change", async () => {
    toggle.disabled = true;
    const ok = await save({ maintenance: toggle.checked, maintenance_message: msg.value.trim() },
      toggle.checked ? "Maintenance turned on ✓" : "Maintenance turned off ✓");
    if (!ok) toggle.checked = !toggle.checked;
    toggle.disabled = false;
    paint();
  });
  const saveMsg = h("button", { type: "button", class: "btn ghost sm",
    onclick: () => save({ maintenance_message: msg.value.trim() }, "Message saved ✓") }, "Save message");
  paint();
  card.append(
    h("label", { class: "maint-head" }, toggle, h("strong", {}, "Maintenance mode")),
    state,
    h("div", { class: "field" }, h("span", {}, "Message for visitors (optional)"), msg),
    h("div", { class: "actions" }, saveMsg, status,
      h("a", { href: "/", target: "_blank", rel: "noopener", class: "sub" }, "View site ↗")),
    h("small", { class: "sub" }, "While it's on, you still see the real site as long as you're signed in on this browser."));
  return card;
}

async function renderProfile(body) {
  body.replaceChildren(h("p", { class: "sub" }, "Loading…"));
  const { data, error } = await sb.from("profile").select("*").eq("id", 1).maybeSingle();
  if (error) return body.replaceChildren(errBox(error));
  // Kolom logo_url baru ada setelah SQL dijalankan; sebelum itu field-nya disembunyikan
  // supaya "Save profile" tetap jalan.
  const fields = PROFILE_FIELDS.filter(f => f.k !== "logo_url" || (data && "logo_url" in data));
  body.replaceChildren(maintenanceCard(data || {}), buildForm(fields, data || {}, async vals => {
    const res = await sb.from("profile").upsert({ id: 1, ...vals, updated_at: new Date().toISOString() }).select();
    if (res.error) throw res.error;
    mustChange(res.data);
  }, "Save profile"));
}

// Photos are downscaled in the browser before uploading (long edge 2400 px, JPEG),
// so the gallery loads fast and stays far below the 50 MB limit.
async function prepPhoto(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) return file;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.88));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

// Reads camera, lens and exposure settings from a JPEG's EXIF data (before it is resized,
// because resizing drops EXIF). Returns {} when there is none.
async function readExif(file) {
  try {
    if (file.type !== "image/jpeg") return {};
    const v = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (v.getUint16(0) !== 0xffd8) return {};
    for (let o = 2; o + 4 < v.byteLength;) {
      const marker = v.getUint16(o);
      if ((marker & 0xff00) !== 0xff00) break;
      if (marker === 0xffe1 && v.getUint32(o + 4) === 0x45786966) return exifFields(v, o + 10);
      o += 2 + v.getUint16(o + 2);
    }
  } catch { /* no usable EXIF */ }
  return {};
}

function exifFields(v, base) {
  const le = v.getUint16(base) === 0x4949;
  const u16 = o => v.getUint16(base + o, le), u32 = o => v.getUint32(base + o, le);
  const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  const ifd = off => {
    const tags = {};
    for (let i = 0, n = u16(off); i < n; i++) {
      const e = off + 2 + i * 12, tag = u16(e), type = u16(e + 2), cnt = u32(e + 4);
      const at = (SIZE[type] || 1) * cnt > 4 ? u32(e + 8) : e + 8;
      if (type === 2) { let t = ""; for (let k = 0; k < cnt; k++) { const c = v.getUint8(base + at + k); if (!c) break; t += String.fromCharCode(c); } tags[tag] = t.trim(); }
      else if (type === 3) tags[tag] = u16(at);
      else if (type === 4) tags[tag] = u32(at);
      else if (type === 5) tags[tag] = [u32(at), u32(at + 4)];
    }
    return tags;
  };
  const t0 = ifd(u32(4));
  const t1 = t0[0x8769] ? ifd(t0[0x8769]) : {};
  const ratio = r => (r && r[1] ? r[0] / r[1] : 0);
  const num = x => +x.toFixed(1).replace(/\.0$/, "");
  const make = t0[0x010f] || "", model = t0[0x0110] || "";
  const camera = model && make && !model.toLowerCase().startsWith(make.toLowerCase().split(" ")[0]) ? `${make} ${model}` : model || make;
  const f = ratio(t1[0x829d]), et = t1[0x829a], iso = t1[0x8827], fl = ratio(t1[0x920a]);
  const shutter = et && et[1] ? (et[0] / et[1] >= 1 ? `${num(et[0] / et[1])}s` : `1/${Math.round(et[1] / et[0])}s`) : "";
  const settings = [f ? `f/${num(f)}` : "", shutter, iso ? `ISO ${iso}` : "", fl ? `${num(fl)}mm` : ""].filter(Boolean).join(" · ");
  return { camera, lens: t1[0xa434] || "", settings };
}

// Photography tab: pick many photos at once, fill in details, reorder, delete.
async function renderPhotos(body) {
  body.replaceChildren(h("p", { class: "sub" }, "Loading…"));
  const { data, error } = await sb.from("photos").select("*").order("sort", { ascending: true }).order("created_at", { ascending: false });
  if (error) return body.replaceChildren(errBox(error));
  const rows = data || [];

  const status = h("span", { class: "status" });
  const file = h("input", {
    type: "file", accept: "image/*", multiple: true, "aria-label": "Choose photos (multiple allowed)",
    onchange: async () => {
      const files = [...file.files];
      let minSort = rows.length ? Math.min(...rows.map(r => r.sort || 0)) : 0;
      for (const [n, f] of files.entries()) {
        status.textContent = `Uploading ${n + 1} of ${files.length}…`;
        try {
          const exif = await readExif(f);
          const url = await upload(await prepPhoto(f), "photos");
          const res = await sb.from("photos").insert({ image_url: url, caption: "", title: "", camera: exif.camera || "", lens: exif.lens || "", settings: exif.settings || "", sort: --minSort }).select();
          if (res.error) throw res.error;
          mustChange(res.data);
        } catch (e) { status.textContent = "Upload failed: " + e.message; file.value = ""; return; }
      }
      renderPhotos(body);
    },
  });

  const move = async (i, d) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    [rows[i], rows[j]] = [rows[j], rows[i]];
    status.textContent = "Saving order…";
    for (const [k, r] of rows.entries()) {
      if (r.sort === k) continue;
      const res = await sb.from("photos").update({ sort: k }).eq("id", r.id).select();
      if (res.error) return status.replaceChildren("Couldn't save order: " + res.error.message);
    }
    renderPhotos(body);
  };
  const remove = async r => {
    if (!confirm("Delete this photo from the website? This can't be undone.")) return;
    const res = await sb.from("photos").delete().eq("id", r.id).select();
    if (res.error) return alert("Couldn't delete: " + res.error.message);
    if (!res.data?.length) return alert("Not allowed to delete. Make sure you are signed in with the admin email.");
    renderPhotos(body);
  };

  const FIELDS = [
    ["title", "Title", "input"],
    ["caption", "Description", "textarea"],
    ["camera", "Camera (e.g. Sony A7 IV)", "input"],
    ["lens", "Lens (e.g. 35mm f/1.8)", "input"],
    ["settings", "Settings (e.g. f/1.8 · 1/250s · ISO 100)", "input"],
  ];
  const items = rows.map((r, i) => {
    const inputs = FIELDS.map(([k, label, tag]) => {
      const el = tag === "textarea" ? h("textarea", { rows: 2 }) : h("input", { type: "text" });
      el.placeholder = label; el.setAttribute("aria-label", `${label} — photo ${i + 1}`);
      el.value = r[k] || "";
      el.addEventListener("change", async () => {
        const res = await sb.from("photos").update({ [k]: el.value.trim() }).eq("id", r.id).select();
        status.textContent = res.error || !res.data?.length ? "Couldn't save: " + (res.error?.message || "not allowed") : "Saved ✓";
        if (!res.error && res.data?.length) r[k] = el.value.trim();
      });
      return el;
    });
    return h("div", { class: "img-item photo-edit" },
      h("img", { src: r.image_url, alt: `Photo ${i + 1}`, loading: "lazy" }),
      ...inputs,
      h("div", { class: "img-tools" },
        iconBtn("←", "Move earlier", () => move(i, -1), i === 0),
        iconBtn("→", "Move later", () => move(i, 1), i === rows.length - 1),
        iconBtn("✕", "Delete photo", () => remove(r))));
  });

  body.replaceChildren(
    h("div", { class: "field" },
      h("span", {}, "Add photos (you can select several at once)"), file, status,
      h("small", { class: "sub" }, "Camera, lens and settings are filled in automatically from the photo's EXIF data when it has any. You can edit them. Large photos are resized to 2400 px on the long side. New photos appear first; use ← → to reorder.")),
    rows.length ? h("div", { class: "img-list photo-list" }, items) : h("p", { class: "sub" }, "No photos yet. Choose some above."));
}

async function renderList(body, key) {
  const conf = LISTS[key];
  body.replaceChildren(h("p", { class: "sub" }, "Loading…"));
  let q = sb.from(conf.table).select("*").order("created_at", { ascending: false });
  if (conf.kind) q = q.eq("kind", conf.kind);
  const { data, error } = await q;
  if (error) return body.replaceChildren(errBox(error));
  const rows = conf.sort(data || []);

  const formSlot = h("div", {});
  const openForm = (row, prefill) => {
    const isNew = !row;
    formSlot.replaceChildren(h("div", { class: "form-box" },
      h("h3", {}, isNew ? (prefill ? `New position at ${prefill.title}` : `New ${conf.noun}`) : "Edit"),
      buildForm(conf.fields, row || prefill || conf.defaults || {}, async vals => {
        if (conf.kind) vals.kind = conf.kind;
        if (conf.table === "projects" || conf.table === "posts") vals.slug = slugify(vals.slug || vals.title) || null;
        if (conf.table === "projects") vals.url = vals.links?.[0]?.url || ""; // kolom lama, tetap diisi link pertama
        const q = isNew ? sb.from(conf.table).insert(vals) : sb.from(conf.table).update(vals).eq("id", row.id);
        const res = await q.select();
        if (res.error?.code === "23505") throw new Error(`The address "${vals.slug}" is already used by another ${conf.noun}. Choose a different page address.`);
        if (res.error) throw res.error;
        mustChange(res.data);
        renderList(body, key);
      }, isNew ? "Add" : "Save", () => formSlot.replaceChildren())));
    formSlot.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const remove = async row => {
    if (!confirm(`Delete "${row.title}"? This can't be undone.`)) return;
    const res = await sb.from(conf.table).delete().eq("id", row.id).select();
    if (res.error) return alert("Couldn't delete: " + res.error.message);
    if (!res.data?.length) return alert("Not allowed to delete. Make sure you are signed in with the admin email.");
    renderList(body, key);
  };

  const toggleHidden = async row => {
    const res = await sb.from(conf.table).update({ hidden: !row.hidden }).eq("id", row.id).select();
    if (res.error) return alert("Couldn't change visibility: " + res.error.message);
    if (!res.data?.length) return alert("Not allowed. Make sure you are signed in with the admin email.");
    renderList(body, key);
  };

  const items = rows.length
    ? rows.map(r => h("div", { class: "item row" + (r.hidden ? " is-hidden" : "") },
        h("div", {},
          h("strong", {}, r.title),
          h("div", { class: "sub" }, SUMMARY[conf.table](r).filter(Boolean).join(" · "))),
        h("div", { class: "row-actions" },
          conf.table === "projects" ? h("button", { class: "btn ghost sm", type: "button", title: r.hidden ? "Show this project on the website" : "Hide this project from the website", onclick: () => toggleHidden(r) }, r.hidden ? "Show" : "Hide") : null,
          conf.table === "posts" ? h("button", { class: "btn ghost sm", type: "button", title: r.hidden ? "Publish this post on the website" : "Turn this post back into a draft", onclick: () => toggleHidden(r) }, r.hidden ? "Publish" : "Unpublish") : null,
          conf.table === "projects" ? h("a", { class: "btn ghost sm", href: projectUrl(r), target: "_blank", rel: "noopener" }, "View ↗") : null,
          conf.table === "posts" ? h("a", { class: "btn ghost sm", href: postUrl(r), target: "_blank", rel: "noopener" }, r.hidden ? "Preview ↗" : "View ↗") : null,
          conf.table === "cv_items" ? h("button", { class: "btn ghost sm", type: "button", title: "Add a new position at the same company (e.g. promoted from Junior to Intermediate). Positions at the same company are grouped on the website.", onclick: () => openForm(null, { type: r.type, title: r.title }) }, "+ Promotion") : null,
          h("button", { class: "btn ghost sm", type: "button", onclick: () => openForm(r) }, "Edit"),
          h("button", { class: "btn ghost sm danger", type: "button", onclick: () => remove(r) }, "Delete"))))
    : [h("p", { class: "sub" }, `Nothing here yet. Click “+ Add”.`)];

  body.replaceChildren(
    h("div", { class: "list-head" },
      h("button", { class: "btn", type: "button", onclick: () => openForm(null) }, "+ Add"),
      h("span", { class: "sub" }, conf.table === "projects" ? "Sorted automatically: newest year first." : conf.table === "posts" ? "Sorted automatically: newest date first." : "Sorted automatically: most recent first.")),
    formSlot,
    ...items);
}

// ---------- Start ----------
if (!isConfigured) {
  root.before(h("div", { class: "wrap", style: "padding:24px 24px 0" },
    h("div", { class: "notice", style: "margin:0;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap" },
      h("span", {}, "Demo mode: Supabase isn't connected. Sign in with any email & password. Changes are only stored in this browser."),
      h("button", {
        class: "btn ghost sm", type: "button",
        onclick: async () => {
          if (!confirm("Reset all data to the sample content?")) return;
          (await import("../demo-client.js")).resetDemo();
          location.reload();
        },
      }, "Reset sample data"))));
}

const { data: { session } } = await sb.auth.getSession();
if (session) showDashboard(session);
else showLogin();
sb.auth.onAuthStateChange(evt => { if (evt === "SIGNED_OUT") showLogin("You've signed out."); });
