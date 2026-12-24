// Susunan bagian di halaman utama. Diatur dari admin (tab Layout) dan disimpan di profile.layout.
export const SECTION_DEFS = [
  { id: "design", title: "Design", icon: "grid", cols: [[0, "Auto"], [1, "1 column"], [2, "2 columns"], [3, "3 columns"]], def: 0 },
  { id: "research", title: "Research", icon: "book", cols: [[0, "Auto"], [1, "1 column"], [2, "2 columns"], [3, "3 columns"]], def: 0 },
  { id: "photography", title: "Photography", icon: "camera", cols: [[2, "2 columns"], [3, "3 columns"], [4, "4 columns"]], def: 3 },
  { id: "blog", title: "Blog", icon: "pen", def: 0 },
  { id: "cv", title: "Experience", icon: "briefcase", def: 0 },
];

// Data tersimpan boleh kosong / tidak lengkap: bagian yang belum tercatat ditaruh di akhir.
export function readLayout(layout) {
  const saved = Array.isArray(layout?.sections) ? layout.sections : [];
  const seen = new Set();
  const make = (def, s = {}) => {
    seen.add(def.id);
    const cols = def.cols?.some(([v]) => v === +s.cols) ? +s.cols : def.def;
    return { ...def, options: def.cols, title: String(s.title || "").trim() || def.title, hidden: !!s.hidden, cols };
  };
  const out = [];
  for (const s of saved) {
    const def = SECTION_DEFS.find(d => d.id === s?.id);
    if (def && !seen.has(def.id)) out.push(make(def, s));
  }
  SECTION_DEFS.forEach(d => { if (!seen.has(d.id)) out.push(make(d)); });
  return out;
}
