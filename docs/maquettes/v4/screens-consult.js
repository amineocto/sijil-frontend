Screens.home = {
  title: "Accueil",
  render() {
    const open = D.folders.filter(f => !f.parent && f.status === "OPEN");
    const toVerify = D.docs.filter(d => !d.vip && (d.validity === "TO_VERIFY" || d.ver.status === "UNVERIFIED")).slice(0, 4);
    return `${UI.ph("Bonjour Samira", "Mercredi 17 décembre 2026 · parcours Agence", `<button class="btn" data-go="#search">⌕ Rechercher <kbd>Ctrl K</kbd></button><button class="btn p" data-go="#deposit">⇪ Déposer des pièces</button>`)}
    <div class="cols c4" style="margin-bottom:14px">
      <div class="kpi hot" data-go="#verify"><span class="small">Pièces à vérifier</span><b>4</b><span class="small">dont 1 pièce au type à vérifier</span></div>
      <div class="kpi" data-go="#folder/CR-2026-0042"><span class="small">Dossiers ouverts</span><b>${open.length}</b><span class="small">2 incomplets</span></div>
      <div class="kpi" data-go="#search"><span class="small">Pièces expirant sous 30 jours</span><b>3</b><span class="small">CIN, passeport</span></div>
      <div class="kpi" data-go="#reuses"><span class="small">Réutilisations accordées</span><b>1</b><span class="small">et 1 refusée cette semaine</span></div>
    </div>
    <div class="cols c-main">
      <div class="card"><h2>Mes dossiers ouverts</h2>
        <div class="tbl"><table class="t"><tr><th>Dossier</th><th>Client</th><th>Parcours</th><th style="width:180px">Complétude</th></tr>
        ${open.map(f => `<tr class="click" data-go="#folder/${f.id}"><td><b>${esc(f.label)}</b><div class="small muted">${f.id}${UI.subtree(f.id).length > 1 ? ` · ${UI.subtree(f.id).length - 1} sous-dossiers` : ""}</div></td>
          <td>${esc(D.labelOf(f.parties[0]))}</td><td>${esc(D.domainLabel(f.domain))}</td>
          <td><div class="row"><div class="bar grow ${f.req[0] === f.req[1] ? "ok" : ""}"><i style="width:${(100 * f.req[0]) / f.req[1]}%"></i></div><span class="small">${f.req[0]}/${f.req[1]}</span></div></td></tr>`).join("")}
        </table></div>
        <h2 style="margin-top:18px">Consultés récemment</h2>
        <div class="row">${["C-100", "C-500", "C-101"].map(c => `<span class="btn" data-go="#client/${c}">${UI.ic("CUSTOMER")} ${esc(D.labelOf(c))}</span>`).join("")}</div>
      </div>
      <div class="card"><h2>À vérifier</h2>${toVerify.map(d => UI.docRow(d, false, true)).join("")}
        <div class="row" style="margin-top:8px"><button class="btn ghost" data-go="#verify">Voir toutes les pièces à vérifier →</button></div></div>
    </div>`;
  }
};

Screens.search = {
  title: "Rechercher",
  render() {
    const rows = D.docs.filter(d => !d.vip);
    return `${UI.ph("Rechercher", "Par client, personne, compte, dossier ou contenu des pièces")}
    <div class="card" style="margin-bottom:14px"><div class="row">
      <input class="in grow" id="sq" value="Alaoui" placeholder="Nom, CIN, n° de compte, dossier…" style="font-size:14px;padding:11px 12px">
      <div class="seg" id="sscope"><span class="on">Tout</span><span>Clients</span><span>Comptes</span><span>Dossiers</span><span>Pièces</span><span>Plein texte</span></div></div></div>
    <div class="cols c-side">
      <div class="card"><h2>Affiner</h2>
        <label>Type de pièce <span class="opt">(facultatif)</span></label><select class="in"><option>Tous les types</option>${D.types.map(t => `<option>${t.label}</option>`).join("")}</select>
        <label>Vérification <span class="opt">(facultatif)</span></label>
        <label class="check"><input type="checkbox"><div><b>Vérifiée</b><small>par un parcours habilité</small></div></label>
        <label class="check"><input type="checkbox"><div><b>Non vérifiée</b></div></label>
        <label>Validité <span class="opt">(facultatif)</span></label>
        <label class="check"><input type="checkbox"><div><b>Expirée</b></div></label>
        <label class="check"><input type="checkbox"><div><b>Type à vérifier</b></div></label>
        <label>Déposée <span class="opt">(facultatif)</span></label><div class="row"><input class="in grow" type="date" title="Du"><input class="in grow" type="date" title="Au"></div><div class="hint">Du … au …</div>
        <div class="hint" style="margin-top:12px">Les pièces que votre parcours ne peut pas voir n'apparaissent pas.</div>
      </div>
      <div class="stack">
        <div class="card"><h2>Clients, personnes et comptes · 4</h2><div class="tbl"><table class="t"><tr><th>Nom</th><th>Nature</th><th>Précision</th><th>Pièces</th></tr>
          ${["C-100", "C-101", "P-200", "A-300"].map(id => { const p = D.parties[id]; return `<tr class="click" data-go="#client/${App.customerOf(id)}"><td>${UI.ic(p.kind, p.personType)} <b>${esc(p.name)}</b></td><td>${UI.kindLabel[p.kind]}</td><td class="small muted">${esc(p.sub)}</td><td>${D.docs.filter(d => d.path.includes(id)).length}</td></tr>`; }).join("")}
        </table></div></div>
        <div class="card"><h2>Pièces · ${rows.length} <span class="muted small" style="font-weight:500;text-transform:none;letter-spacing:0">· affichées 1 à ${rows.length}</span></h2>${rows.map(d => UI.docRow(d)).join("")}</div>
      </div>
    </div>`;
  },
  bind(root) {
    root.querySelectorAll("#sscope span").forEach(s => s.addEventListener("click", () => { root.querySelectorAll("#sscope span").forEach(x => x.classList.remove("on")); s.classList.add("on"); }));
  }
};

Screens.verify = {
  title: "À vérifier",
  render() {
    const list = D.docs.filter(d => !d.vip && (d.validity === "TO_VERIFY" || d.ver.status === "UNVERIFIED"));
    return `${UI.ph("À vérifier", "Pièces de votre parcours qui attendent une décision")}
    ${UI.tabs([["all", "Toutes", list.length], ["type", "Type à vérifier", 1], ["unv", "Non vérifiées", list.length - 1]], "all")}
    <div class="tbl"><table class="t"><tr><th>Pièce</th><th>Rattachée à</th><th>Dossier</th><th>Statut</th><th>À décider</th><th>Déposée</th><th></th></tr>
    ${list.map(d => `<tr class="click" data-go="#doc/${d.id}"><td><b>${esc(d.label)}</b><div class="small muted">${esc(D.typeOf(d.type).label)}</div></td>
      <td>${UI.party(d.anchor)}</td><td>${d.folder ? UI.folderPath(d.folder).map(f => esc(f.label)).join(" › ") : '<span class="muted">—</span>'}</td>
      <td>${d.validity === "TO_VERIFY" ? '<span class="chip warn">Type à vérifier</span>' : '<span class="chip">Non vérifiée</span>'}</td><td class="small">${d.validity === "TO_VERIFY" ? `Déclaré ${esc(D.typeOf(d.type).label)}, détecté ${esc(D.typeOf(d.detected).label)}` : "Vérifier la pièce ou la laisser déclarée"}</td>
      <td>${UI.date(d.date)}</td><td><span class="btn sm">Examiner</span></td></tr>`).join("")}
    </table></div>`;
  }
};

Screens.client = {
  title: "Client 360",
  crumbs: id => ["Client 360", esc(D.labelOf(id || "C-100"))],
  render(id) {
    id = id || "C-100";
    const c = D.parties[id];
    const sel = this.sel && this.sel.startsWith(id + ":") ? this.sel.split(":")[1] : id;
    const scope = this.scope || "tree";
    const persons = D.relations.filter(r => r.from === id && r.type === "CUSTOMER_HAS_PERSON").map(r => r.to);
    const tree = `<div class="tree">
      <div class="tn${sel === id ? " on" : ""}" data-sel="${id}"><span class="tw">▾</span>${UI.ic("CUSTOMER")}<b>${esc(c.name)}</b><span class="cnt">${D.docs.filter(d => d.anchor === id).length}</span></div>
      <div class="kids">${persons.map(p => { const pp = D.parties[p]; const accs = D.relations.filter(r => r.from === p && r.type === "PERSON_HOLDS_ACCOUNT");
        return `<div class="tn${sel === p ? " on" : ""}" data-sel="${p}"><span class="tw">${accs.length ? "▾" : ""}</span>${UI.ic("PERSON", pp.personType)}${esc(pp.name)}<span class="cnt">${D.docs.filter(d => d.anchor === p).length}</span></div>
        <div class="kids">${accs.map(a => `<div class="tn${sel === a.to ? " on" : ""}" data-sel="${a.to}"><span class="tw"></span>${UI.ic("ACCOUNT")}${esc(D.parties[a.to].name)}${a.trust !== "VERIFIED" ? UI.trust(a.trust) : ""}<span class="cnt">${D.docs.filter(d => d.anchor === a.to).length}</span></div>`).join("")}</div>`; }).join("")}</div></div>`;
    const reps = D.relations.filter(r => persons.includes(r.from) && r.type === "PERSON_REPRESENTS_PERSON");
    const docs = D.docs.filter(d => (scope === "tree" ? d.path.includes(sel) : d.anchor === sel) && !(d.vip && App.domain !== "private-banking"));
    const hidden = D.docs.filter(d => d.path.includes(sel) && d.vip && App.domain !== "private-banking").length;
    const folders = D.folders.filter(f => !f.parent && f.parties.includes(id));
    return `${UI.ph(`${esc(c.name)} ${c.vip ? '<span class="chip vip">VIP</span>' : ""}`, `${esc(c.sub)} · <code>${id}</code>`, `<button class="btn" data-go="#folder/${folders[0]?.id || "CR-2026-0042"}">▤ Dossiers</button><button class="btn p" data-go="#deposit">⇪ Déposer pour ce client</button>`)}
    <div class="cols c-3p">
      <div class="stack"><div class="card"><h2>Structure du client</h2>${tree}
        ${reps.length ? `<div class="hr"></div><h2>Représentations</h2>${reps.map(r => `<div class="row small">${UI.party(r.from)}<span class="muted">${esc((r.role || "Représentant").toLowerCase())} de</span>${UI.party(r.to)}</div><div class="hint">Information seulement : ce lien n'ouvre aucun accès aux pièces de la société.</div>`).join("")}` : ""}</div>
        <div class="card"><h2>Liens vérifiés ou déclarés</h2>${D.relations.filter(r => (r.from === id || persons.includes(r.from)) && r.type !== "PERSON_REPRESENTS_PERSON").map(r => `<div class="relrow"><span class="small muted">${UI.kindLabel[D.parties[r.from].kind]} → ${UI.kindLabel[D.parties[r.to].kind].toLowerCase()}</span><span class="b small">${esc(D.parties[r.to].name)}</span>${UI.trust(r.trust)}</div>`).join("")}
          <button class="btn ghost sm" data-go="#relations">Corriger une relation →</button></div></div>
      <div class="card">
        <div class="row" style="margin-bottom:10px"><h3 class="grow">Pièces · ${esc(D.labelOf(sel))}</h3>
          <div class="seg" id="scope"><span data-s="level" class="${scope === "level" ? "on" : ""}">Ce niveau</span><span data-s="tree" class="${scope === "tree" ? "on" : ""}">Avec les niveaux en dessous</span></div></div>
        ${UI.tabs([["p", "Pièces", docs.length], ["f", "Dossiers", folders.length], ["d", "Corbeille", 1]], "p")}
        ${docs.map(d => UI.docRow(d, false, true)).join("") || '<div class="empty">Aucune pièce à ce niveau</div>'}
        ${hidden ? `<div class="banner vip" style="margin-top:10px">🔒 <div><b>${hidden > 1 ? `${hidden} pièces VIP ne sont pas visibles` : "1 pièce VIP n'est pas visible"}</b> pour le parcours ${esc(D.domainLabel(App.domain))}.</div></div>` : ""}
      </div>
      <div class="stack"><div class="card"><h2>Complétude connaissance client</h2>
        <div class="row"><div class="bar grow"><i style="width:75%"></i></div><b>3 sur 4</b></div>
        <div class="small" style="margin-top:10px">✓ Pièce d'identité<br>✓ Justificatif de revenus<br>✓ Relevés de compte<br><span style="color:var(--warn)">✕ Justificatif d'adresse — aucune pièce</span> · <a class="lnk" data-go="#deposit">Déposer</a></div></div>
        <div class="card"><h2>Dossiers</h2>${folders.map(f => UI.folderNode(f, null)).join("")}</div></div>
    </div>`;
  },
  bind(root, id) {
    id = id || "C-100";
    root.querySelectorAll("[data-sel]").forEach(el => el.addEventListener("click", () => { this.sel = id + ":" + el.dataset.sel; App.render(); }));
    root.querySelectorAll("#scope span").forEach(el => el.addEventListener("click", () => { this.scope = el.dataset.s; App.render(); }));
    root.querySelectorAll("[data-folder]").forEach(el => el.addEventListener("click", () => (location.hash = "#folder/" + el.dataset.folder)));
  }
};
