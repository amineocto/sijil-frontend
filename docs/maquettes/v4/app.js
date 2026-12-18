const NAV = [
  [["home", "home", "Accueil"], ["search", "search", "Rechercher"], ["deposit", "upload", "Déposer un document"], ["verify", "alert", "À vérifier", 4]],
  [["client/C-100", "user", "Client 360"], ["folder/CR-2026-0042", "folder", "Dossiers"], ["doc/D-04", "file", "Document"]],
  [["types", "book", "Catalogue"], ["requirements", "checklist", "Exigences"], ["dictionary", "tags", "Dictionnaire"], ["reviews", "review", "File de revue", 3], ["capabilities", "shield", "Capacités des parcours"]],
  [["relations", "link", "Relations", 1], ["reuses", "repeat", "Réutilisations"], ["retention", "hourglass", "Conservation"], ["audit", "history", "Journal d'audit"]]
];

const App = {
  domain: "agence",
  route() {
    const h = (location.hash || "#home").slice(1);
    const [key, ...rest] = h.split("/");
    return { key, arg: rest.join("/") };
  },
  render() {
    const { key, arg } = this.route();
    const s = Screens[key] || Screens.home;
    $("#nav").innerHTML = NAV.map(items => items.map(([r, i, l, n]) => {
      const on = r.split("/")[0] === key || (key === "type" && r === "types") || (key === "review" && r === "reviews") ? " on" : "";
      return `<a class="navitem${on}" href="#${r}" data-tip="${l}" ${on ? 'aria-current="page"' : ""}>${icon(i)}<span class="lbl">${l}</span>${n ? `<span class="n">${n}</span>` : ""}</a>`;
    }).join("")).join('<div class="sep"></div>');
    const crumbs = s.crumbs ? s.crumbs(arg) : [s.title];
    const view = $("#view");
    view.innerHTML = `<div class="page"><div class="crumbs">${crumbs.map((c, i) => (i === crumbs.length - 1 ? `<b>${c}</b>` : c)).join(" › ")}</div>${s.render(arg)}</div>`;
    view.scrollTop = 0;
    if (s.bind) s.bind(view, arg);
    this.bindCommon(view);
    UI.iconize(view);
  },
  bindCommon(root) {
    root.querySelectorAll("[data-doc]").forEach(el => el.addEventListener("click", e => {
      if (el.dataset.stay) return;
      location.hash = "#doc/" + el.dataset.doc;
    }));
    root.querySelectorAll("[data-go]").forEach(el => el.addEventListener("click", () => (location.hash = el.dataset.go)));
    root.querySelectorAll("[data-toast]").forEach(el => el.addEventListener("click", () => UI.toast(el.dataset.toast)));
  },
  palette() {
    const items = [
      ["Clients et personnes", Object.entries(D.parties).filter(([, p]) => p.kind !== "ACCOUNT").map(([id, p]) => [p.kind === "CUSTOMER" ? "#client/" + id : "#client/" + this.customerOf(id), UI.ic(p.kind, p.personType), p.name, `${UI.kindLabel[p.kind]} · ${id}`])],
      ["Comptes", Object.entries(D.parties).filter(([, p]) => p.kind === "ACCOUNT").map(([id, p]) => ["#client/" + this.customerOf(id), UI.ic("ACCOUNT"), p.name, p.sub])],
      ["Dossiers", D.folders.map(f => ["#folder/" + f.id, UI.ic("FOLDER"), f.label, f.id])],
      ["Pièces", D.docs.map(d => ["#doc/" + d.id, UI.ic("DOC"), d.label, d.ref])]
    ];
    const draw = q => items.map(([g, list]) => {
      const f = list.filter(i => (i[2] + i[3]).toLowerCase().includes(q.toLowerCase())).slice(0, 5);
      return f.length ? `<div class="pg">${g}</div>` + f.map(i => `<div class="pi" data-h="${i[0]}">${i[1]}<div><b>${esc(i[2])}</b><div class="small muted">${esc(i[3])}</div></div></div>`).join("") : "";
    }).join("") || '<div class="empty">Aucun résultat</div>';
    const p = $("#palette");
    p.innerHTML = `<div class="pbox"><div class="pin">${icon("search")}<input id="pq" placeholder="Nom, CIN, n° de compte, dossier, référence de pièce…"><kbd>Échap</kbd></div><div class="pres" id="pres">${draw("")}</div></div>`;
    p.classList.add("open");
    const q = $("#pq"); q.focus();
    const bindRes = () => $("#pres").querySelectorAll(".pi").forEach(el => el.addEventListener("click", () => { location.hash = el.dataset.h; p.classList.remove("open"); }));
    q.addEventListener("input", () => { $("#pres").innerHTML = draw(q.value); bindRes(); });
    q.addEventListener("keydown", e => { if (e.key === "Enter") { const f = $("#pres .pi"); if (f) f.click(); } });
    bindRes();
  },
  customerOf(id) {
    if (id.startsWith("C-")) return id;
    const r = D.relations.find(x => x.to === id && x.type !== "PERSON_REPRESENTS_PERSON");
    return r ? this.customerOf(r.from) : id.startsWith("EER") ? "C-100" : "C-100";
  }
};

window.addEventListener("hashchange", () => { UI.closeDrawer(); App.render(); });
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); App.palette(); }
  if (e.key === "Escape") { $("#palette").classList.remove("open"); UI.closeDrawer(); }
});
$("#gsearch").addEventListener("click", () => App.palette());
$("#palette").addEventListener("click", e => { if (e.target.id === "palette") e.target.classList.remove("open"); });
$("#dclose").addEventListener("click", () => UI.closeDrawer());
$("#domain").addEventListener("click", () => {
  const list = D.domains.map(d => `<div class="check" data-dom="${d.code}"><input type="radio" name="dom" ${d.code === App.domain ? "checked" : ""}><div><b>${d.label}</b><small>Les capacités de ce parcours s'appliquent à vos actions.</small></div></div>`).join("");
  UI.drawer("Parcours de travail", `<p class="muted">Vous travaillez pour un parcours à la fois. Sijil vérifie ses capacités et trace chaque action à son nom.</p>${list}`);
  document.querySelectorAll("[data-dom]").forEach(el => el.addEventListener("click", () => {
    App.domain = el.dataset.dom;
    $("#domain").innerHTML = `Parcours <b>${D.domainLabel(App.domain)}</b> ${icon("chevdown", "xs")}`;
    UI.closeDrawer(); UI.toast(`Parcours <b>${D.domainLabel(App.domain)}</b> actif`);
  }));
});
$("#searchIcon").innerHTML = icon("search");
$("#bellIcon").innerHTML = icon("bell");
$("#logoutIcon").innerHTML = icon("logout");
$("#tourIcon").innerHTML = icon("compass");
$("#collapse").innerHTML = icon("chevron");
if (localStorage.getItem("sijil-menu") === "collapsed") $("#app").classList.add("collapsed");
$("#collapse").addEventListener("click", () => {
  const c = $("#app").classList.toggle("collapsed");
  localStorage.setItem("sijil-menu", c ? "collapsed" : "open");
  $("#collapse").setAttribute("aria-label", c ? "Déplier le menu" : "Réduire le menu");
  $("#collapse").title = c ? "Déplier le menu" : "Réduire le menu";
});
let tipEl = null;
document.addEventListener("mouseover", e => {
  const a = e.target.closest(".navitem[data-tip]");
  if (tipEl) { tipEl.remove(); tipEl = null; }
  if (!a || !$("#app").classList.contains("collapsed")) return;
  const r = a.getBoundingClientRect();
  tipEl = document.createElement("div");
  tipEl.className = "tip"; tipEl.textContent = a.dataset.tip;
  tipEl.style.top = r.top + r.height / 2 + "px"; tipEl.style.left = r.right + 8 + "px";
  document.body.appendChild(tipEl);
});
const ALERTS = [
  ["#doc/D-04", "Type à vérifier", "Passeport — Salma Alaoui : détecté « CIN »"],
  ["#relations", "Relation contestée", "Karim Bennani › Compte titres"],
  ["#reviews", "3 versions en revue", "Contrat de prêt, CIN, Bulletin de paie"],
  ["#folder/CR-42-COE", "Pièce expirée dans un dossier ouvert", "CIN — Salma Alaoui, dossier Crédit immobilier"]
];
$("#bell").addEventListener("click", e => {
  e.stopPropagation();
  const a = $("#alerts");
  a.innerHTML = `<div class="ah"><b>Alertes</b><span class="grow"></span><span class="btn ghost sm" id="allread">Tout marquer comme lu</span></div>${ALERTS.map(([h, t, d]) => `<div class="ai" data-h="${h}"><span class="dotx"></span><div><b style="color:var(--title)">${t}</b><div class="small muted">${d}</div></div></div>`).join("")}`;
  a.classList.toggle("open");
  a.querySelectorAll(".ai").forEach(el => el.addEventListener("click", () => { a.classList.remove("open"); location.hash = el.dataset.h; }));
  $("#allread").addEventListener("click", () => { $("#bell .badge").style.display = "none"; a.classList.remove("open"); });
});
document.addEventListener("click", e => { if (!e.target.closest("#alerts")) $("#alerts").classList.remove("open"); });
$("#logout").addEventListener("click", () => UI.drawer("Se déconnecter", `<p>Votre session Sijil sera fermée sur ce poste. Les dépôts en cours non envoyés seront perdus.</p><div class="row" style="margin-top:18px"><span class="btn p" data-toast="Déconnecté (maquette)">Se déconnecter</span><span class="btn" onclick="UI.closeDrawer()">Rester connecté</span></div>`) || App.bindCommon($("#dbody")));
App.render();
