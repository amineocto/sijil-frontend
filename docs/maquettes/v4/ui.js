const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const Screens = {};

const UI = {
  kindIcon: { CUSTOMER: ["cu", "users"], PERSON: ["pe", "user"], ACCOUNT: ["ac", "wallet"], PROSPECT: ["pr", "userplus"], FOLDER: ["fo", "folder"], DOC: ["fo", "file"] },
  kindLabel: { CUSTOMER: "Client", PERSON: "Personne", ACCOUNT: "Compte", PROSPECT: "Prospect" },
  ic(kind, personType) {
    const [c, n] = this.kindIcon[kind] || ["fo", "file"];
    const legal = personType === "LEGAL";
    const title = legal ? "Personne morale" : this.kindLabel[kind] || "";
    return `<span class="ic ${legal ? "le" : c}" title="${title}">${icon(legal ? "building" : n)}</span>`;
  },
  fileThumb(d) {
    return `<div class="thumb">${icon("file")}<small>PDF</small></div>`;
  },
  party(id) {
    const p = D.parties[id] || { kind: "?", name: id };
    return `<span class="seg2">${this.ic(p.kind, p.personType)}<span>${esc(p.name)}</span>${p.vip ? ' <span class="chip vip">VIP</span>' : ""}</span>`;
  },
  path(ids) {
    return `<div class="path">${ids.map(i => this.party(i)).join(`<span class="arrow">${icon("chevright", "xs")}</span>`)}</div>`;
  },
  ver(v) {
    if (!v) return "";
    if (v.status === "VERIFIED") return `<span class="chip ok" title="Portée ${esc(v.scope)} · preuve ${esc(v.evidence)}">${icon("check")}Vérifiée · ${esc(D.domainLabel(v.by))}</span>`;
    if (v.status === "REJECTED") return `<span class="chip bad">${icon("x")}Rejetée</span>`;
    return `<span class="chip">Non vérifiée</span>`;
  },
  validity(d) {
    if (d.validity === "EXPIRED") return `<span class="chip bad">Expirée</span>`;
    if (d.validity === "TO_VERIFY") return `<span class="chip warn">Type à vérifier</span>`;
    return "";
  },
  sec(d) {
    return `${d.vip ? '<span class="chip vip">VIP</span>' : ""}${d.sens !== "STANDARD" ? `<span class="chip dark">${d.sens === "SENSITIVE" ? "Sensible" : "Restreint"}</span>` : ""}`;
  },
  date(iso) {
    const [y, m, d] = String(iso).split("-");
    return d ? `${d}/${m}/${y}` : iso;
  },
  docRow(d, on, compact, where) {
    const t = D.typeOf(d.type);
    const chips = `${this.validity(d)}${this.sec(d)}${this.ver(d.ver)}`;
    const place = where !== undefined ? where : d.folder ? D.folder(d.folder)?.label : "";
    const meta = `${esc(t.label)} · déposée le ${this.date(d.date)}${place ? ` · ${icon("folder", "xs")} ${esc(place)}` : ""}`;
    if (compact) return `<div class="doc compact${on ? " on" : ""}" data-doc="${d.id}">${this.fileThumb(d)}
      <div style="min-width:0"><b>${esc(d.label)}</b><div class="meta">${esc(t.label)} · ${this.date(d.date)}</div><div class="row" style="margin-top:4px">${chips}</div></div></div>`;
    return `<div class="doc${on ? " on" : ""}" data-doc="${d.id}">${this.fileThumb(d)}
      <div style="min-width:0"><b>${esc(d.label)}</b><div class="meta">${meta}</div></div>
      <div class="row" style="justify-content:flex-end">${chips}</div>
    </div>`;
  },
  folderNode(f, selected, depth = 0) {
    const kids = D.folders.filter(k => k.parent === f.id);
    const docs = D.docs.filter(d => d.folder === f.id).length;
    const done = f.req[0] === f.req[1];
    return `<div><div class="tn${selected === f.id ? " on" : ""}" data-folder="${f.id}">
      <span class="tw">${kids.length ? icon("chevdown", "xs") : ""}</span><span class="ic fo">${icon("folder")}</span>
      <span class="tl" title="${esc(f.label)}">${esc(f.label)}</span>${f.status === "CLOSED" ? '<span class="chip">Clos</span>' : ""}
      <span class="cnt" title="${docs} pièce${docs > 1 ? "s" : ""} · exigences réunies : ${f.req[0]} sur ${f.req[1]}">${icon("file", "xs")}${docs}<span class="req ${done ? "done" : ""}">${f.req[0]}/${f.req[1]}</span></span></div>
      ${kids.length ? `<div class="kids">${kids.map(k => this.folderNode(k, selected, depth + 1)).join("")}</div>` : ""}</div>`;
  },
  subtree(id) {
    const out = [id];
    D.folders.filter(f => f.parent === id).forEach(f => out.push(...this.subtree(f.id)));
    return out;
  },
  folderPath(id) {
    const out = [];
    let f = D.folder(id);
    while (f) { out.unshift(f); f = D.folder(f.parent); }
    return out;
  },
  glyphs: { "⌕": "search", "⇪": "upload", "▤": "folder", "▢": "file", "⤓": "download", "↻": "repeat", "⟳": "rotate", "⛶": "maximize", "🔒": "lock", "ⓘ": "info", "⚠": "alert", "✎": "sparkles", "＋": "plus", "◉": "user", "✕": "x", "✓": "check", "→": "arrowright", "▾": "chevdown", "－": "zoomout" },
  iconize(root) {
    const re = /[⌕⇪▤▢⤓↻⟳⛶🔒ⓘ⚠✎＋◉✕✓→▾－]/u;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (re.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode);
    nodes.forEach(n => {
      const inTools = n.parentElement && n.parentElement.closest(".vtools");
      const html = esc(n.nodeValue).replace(/[⌕⇪▤▢⤓↻⟳⛶🔒ⓘ⚠✎＋◉✕✓→▾－]\s?/gu, g => icon(inTools && g.trim() === "＋" ? "zoomin" : this.glyphs[g.trim()]));
      const span = document.createElement("span");
      span.className = "glyph";
      span.innerHTML = html;
      n.replaceWith(span);
    });
  },
  toast(msg) {
    const t = $("#toast");
    t.innerHTML = msg; t.style.display = "block";
    clearTimeout(this._t); this._t = setTimeout(() => (t.style.display = "none"), 2600);
  },
  drawer(title, html) {
    $("#dtitle").textContent = title; $("#dbody").innerHTML = html; this.iconize($("#dbody")); $("#drawer").classList.add("open");
  },
  closeDrawer() { $("#drawer").classList.remove("open"); },
  ph(title, sub, acts = "") {
    return `<div class="ph"><div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ""}</div><div class="acts">${acts}</div></div>`;
  },
  tabs(list, on) {
    return `<div class="tabs">${list.map(([k, l, n]) => `<span data-tab="${k}" class="${k === on ? "on" : ""}">${l}${n != null ? `<span class="n">${n}</span>` : ""}</span>`).join("")}</div>`;
  },
  trust(t) {
    return { VERIFIED: '<span class="chip ok">Vérifiée</span>', DECLARED: '<span class="chip">Déclarée</span>', DISPUTED: '<span class="chip bad">Contestée</span>' }[t];
  },
  relLabel: {
    CUSTOMER_HAS_PERSON: "a pour personne", PERSON_HOLDS_ACCOUNT: "détient le compte",
    PERSON_REPRESENTS_PERSON: "représente", PERSON_GUARDS_PERSON: "est tuteur de", PROSPECT_IDENTIFIED_AS: "est devenu"
  }
};
