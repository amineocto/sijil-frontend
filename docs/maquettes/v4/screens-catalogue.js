Screens.types = {
  title: "Types de documents",
  crumbs: () => ["Catalogue"],
  render() {
    const fams = ["Tous", ...new Set(D.types.map(t => t.family))];
    const fam = this.fam || "Tous";
    const list = D.types.filter(t => fam === "Tous" || t.family === fam);
    const st = { "Publié": "ok", "En revue": "gold", "Brouillon": "" };
    return `${UI.ph("Catalogue des types de documents", "Leurs informations, leur traitement et leur conservation", `<button class="btn p" data-go="#type/NEW">＋ Nouveau type</button>`)}
    <div class="ptabs">${fams.map(f => `<span data-fam="${f}" class="${f === fam ? "on" : ""}">${f}<span class="v">${f === "Tous" ? D.types.length : D.types.filter(t => t.family === f).length}</span></span>`).join("")}</div>
    <div class="card"><table class="t"><tr><th>Type</th><th>Rattaché au</th><th>Sensibilité</th><th>Traitements</th><th>Parcours responsable</th><th>Statut</th><th>Version</th><th></th></tr>
    ${list.map(t => `<tr class="click" data-go="#type/${t.code}"><td class="title"><b>${t.label}</b><small>${t.family}</small></td>
      <td>${UI.ic(t.level)} ${{ CUSTOMER: "Client", PERSON: "Personne", ACCOUNT: "Compte" }[t.level]}</td><td>${t.sens === "STANDARD" ? "Standard" : '<span class="chip dark">Sensible</span>'}</td>
      <td>${t.av ? '<span class="chip">Antivirus</span> ' : ""}${t.ocr ? '<span class="chip">OCR</span> ' : ""}${t.prefill ? '<span class="chip gold">Pré-remplissage</span>' : ""}</td>
      <td>${esc(D.domainLabel(t.owner))}</td><td><span class="chip ${st[t.status]}">${t.status}</span></td><td>v${t.version}</td>
      <td><div class="rowact"><span title="Modifier">${icon("pencil")}</span></div></td></tr>`).join("")}</table></div>`;
  },
  bind(root) { root.querySelectorAll("[data-fam]").forEach(el => el.addEventListener("click", () => { this.fam = el.dataset.fam; App.render(); })); }
};

Screens.type = {
  title: "Type",
  crumbs: c => ["Catalogue", c === "NEW" ? "Nouveau type" : esc(D.typeOf(c).label)],
  render(code) {
    const t = code === "NEW" ? { code: "", label: "", level: "PERSON", sens: "STANDARD", av: true, ocr: false, prefill: false, version: "1", status: "Brouillon" } : D.typeOf(code);
    const tab = this.tab || "g";
    const fields = [["documentNumber", "Numéro de document", "Texte", true], ["issueDate", "Date de délivrance", "Date", true], ["expiryDate", "Date d'expiration", "Date", false]];
    const panels = {
      g: `<div class="cols c2"><div><label>Libellé <span class="req">*</span></label><input class="in" value="${esc(t.label)}" placeholder="Ex. Carte d'identité nationale">
        <label>Code <span class="req">*</span></label><input class="in" value="${esc(t.code)}" placeholder="EX_CODE"><div class="hint">En anglais, majuscules ; il ne change plus après publication.</div>
        <label>Famille <span class="opt">(facultatif)</span></label><select class="in"><option>${esc(t.family || "Identité")}</option></select></div>
        <div><label>Rattaché au niveau <span class="req">*</span></label><div class="seg">${["CUSTOMER", "PERSON", "ACCOUNT"].map(l => `<span class="${t.level === l ? "on" : ""}">${{ CUSTOMER: "Client", PERSON: "Personne", ACCOUNT: "Compte" }[l]}</span>`).join("")}</div>
        <div class="hint">Le déposant donnera toujours le chemin complet jusqu'à ce niveau.</div>
        <label>Sensibilité <span class="req">*</span></label><select class="in"><option ${t.sens === "STANDARD" ? "selected" : ""}>Standard</option><option ${t.sens === "SENSITIVE" ? "selected" : ""}>Sensible</option><option>Restreinte</option></select>
        <div class="banner vip" style="margin-top:14px">🔒 <div><b>Toute pièce de ce type peut être marquée VIP</b><br><span class="small">Le marquage ne se règle pas ici : il se fait à la pièce, ou d'office quand le titulaire est VIP.</span></div></div></div></div>`,
      f: `<div class="tbl"><table class="t"><tr><th>Rubrique</th><th>Terme du dictionnaire</th><th>Nature</th><th>Obligatoire</th><th>Pré-remplie depuis</th><th></th></tr>
        ${fields.map(f => `<tr><td><b>${f[1]}</b></td><td><code>${f[0]}</code></td><td>${f[2]}</td><td>${f[3] ? '<span class="chip or">Oui</span>' : '<span class="chip">Non</span>'}</td><td>${t.prefill ? '<span class="chip gold">Bande lisible</span>' : "—"}</td><td><span class="btn sm ghost">Modifier</span></td></tr>`).join("")}</table></div>
        <div class="row" style="margin-top:10px"><span class="btn" id="addf">＋ Ajouter une rubrique du dictionnaire</span></div>`,
      p: `<p class="muted">Cases facultatives : cochez seulement ce dont ce type a besoin.</p>
        <label class="check"><input type="checkbox" ${t.av ? "checked" : ""}><div><b>Antivirus</b><small>Analyse avant que la pièce soit consultable. Décochée : les contrôles de taille, d'empreinte et de format restent.</small></div></label>
        <label class="check"><input type="checkbox" ${t.ocr ? "checked" : ""}><div><b>OCR</b><small>Rend le texte cherchable et aide à reconnaître le type.</small></div></label>
        <label class="check"><input type="checkbox" ${t.prefill ? "checked" : ""}><div><b>Pré-remplir au dépôt</b><small>Lit les informations sur le fichier avant le dépôt (bande lisible, service d'extraction).</small></div></label>
        <label>Formats acceptés <span class="req">*</span></label><div class="row"><span class="chip or">PDF ✕</span><span class="chip or">JPEG ✕</span><span class="chip or">PNG ✕</span><span class="btn sm">＋</span></div>
        <label>Taille maximale <span class="req">*</span></label><input class="in" value="20 Mo" style="width:140px">`,
      c: `<label>Politique de conservation <span class="req">*</span></label><select class="in"><option>${esc(t.retention || "Choisir…")}</option><option>5 ans après dépôt</option><option>10 ans après clôture du dossier</option></select>
        <div class="hint">Liste des politiques validées par la conformité : aucune saisie libre.</div>
        <div class="banner info" style="margin-top:14px">ⓘ <div>Une pièce n'est jamais détruite sous séquestre, ni tant qu'elle sert dans un dossier ouvert.</div></div>`,
      a: `<p class="muted">Ce que chaque parcours peut faire avec ce type. Le détail se règle dans <a href="#capabilities" style="color:var(--primary)">Capacités des parcours</a>.</p>
        <div class="tbl"><table class="t"><tr><th>Parcours</th>${D.ops.slice(0, 4).map(o => `<th>${D.opLabels[o]}</th>`).join("")}</tr>${D.domains.map(dm => { const c = D.caps[dm.code + "|" + t.code] || {}; return `<tr><td>${dm.label}</td>${D.ops.slice(0, 4).map(o => `<td>${c[o] ? `<span class="chip ok">${c[o] === "VERIFIED" ? "Oui, vérifiée" : c[o] === "UNVERIFIED" ? "Oui" : "Oui"}</span>` : '<span class="muted">—</span>'}</td>`).join("")}</tr>`; }).join("")}</table></div>`
    };
    return `${UI.ph(code === "NEW" ? "Nouveau type de document" : esc(t.label), `${code === "NEW" ? "Brouillon" : `Version ${t.version} publiée · vous préparez la version ${+t.version + 1}`}`, `<span class="btn" data-toast="Brouillon enregistré">Enregistrer le brouillon</span><button class="btn p" data-go="#review/${t.code || "LOAN_CONTRACT"}">Soumettre à la revue</button>`)}
    <div class="steps" style="margin-bottom:14px"><span class="cur">1 · Brouillon</span>›<span>2 · Contrôles</span>›<span>3 · Revue</span>›<span>4 · Publication</span></div>
    <div class="card">${UI.tabs([["g", "Général"], ["f", "Rubriques", fields.length], ["p", "Traitement"], ["c", "Conservation"], ["a", "Accès par parcours"]], tab)}${panels[tab]}</div>`;
  },
  bind(root) {
    root.querySelectorAll(".tabs span").forEach(el => el.addEventListener("click", () => { this.tab = el.dataset.tab; App.render(); }));
    root.querySelectorAll(".seg span").forEach(s => s.addEventListener("click", () => { s.parentNode.querySelectorAll("span").forEach(x => x.classList.remove("on")); s.classList.add("on"); }));
    const a = root.querySelector("#addf"); if (a) a.addEventListener("click", () => UI.drawer("Ajouter une rubrique", `<label>Terme du dictionnaire <span class="req">*</span></label><select class="in">${D.terms.map(x => `<option>${x.label} · ${x.code}</option>`).join("")}</select>
      <label class="check"><input type="checkbox"><div><b>Obligatoire</b><small>Exigée au dépôt</small></div></label><div class="row" style="margin-top:18px"><span class="btn p">Ajouter</span><span class="btn">Annuler</span></div>`));
  }
};

Screens.reviews = {
  title: "Revues",
  crumbs: () => ["File de revue"],
  render() {
    return `${UI.ph("File de revue", "Versions soumises par les parcours, à approuver avant publication")}
    <div class="tbl"><table class="t"><tr><th>Type</th><th>Version</th><th>Changement</th><th>Soumis par</th><th>Contrôles</th><th>Soumise le</th></tr>
    ${D.reviews.map(r => `<tr class="click" data-go="#review/${r.type}"><td><b>${esc(D.typeOf(r.type).label)}</b></td><td>v${r.version}</td><td>${esc(r.change)}</td><td>${esc(r.author)}</td><td><span class="chip ${r.checks === "3 / 3" ? "ok" : "warn"}">${r.checks}</span></td><td>${r.at}</td></tr>`).join("")}</table></div>`;
  }
};

Screens.review = {
  title: "Revue",
  crumbs: c => ["File de revue", esc(D.typeOf(c).label)],
  render(code) {
    const t = D.typeOf(code || "LOAN_CONTRACT");
    return `${UI.ph(`Revue · ${esc(t.label)}`, "Version proposée comparée à la version publiée", `<span class="btn danger" id="rej">Refuser</span><button class="btn p" data-toast="Version approuvée et publiée (maquette)">Approuver et publier</button>`)}
    <div class="cols c-main"><div class="card"><h2>Changements</h2><div class="tbl"><table class="t"><tr><th>Élément</th><th>Publiée</th><th>Proposée</th></tr>
      <tr><td>Rubrique</td><td>—</td><td><span class="diffadd">Lieu de naissance (facultatif)</span></td></tr>
      <tr><td>Conservation</td><td><span class="diffdel">5 ans après dépôt</span></td><td><span class="diffadd">10 ans après fin de relation</span></td></tr>
      <tr><td>Pré-remplissage</td><td>Non</td><td><span class="diffadd">Oui</span></td></tr></table></div></div>
      <div class="card"><h2>Contrôles automatiques</h2><div class="small">✓ Rubriques reliées au dictionnaire<br>✓ Politique de conservation validée<br>✓ Pré-remplissage : OCR coché<br></div>
        <div class="hr"></div><h2>Impact</h2><div class="small">412 pièces de ce type ; elles gardent leur version. Les nouveaux dépôts suivront la nouvelle version.</div></div></div>`;
  },
  bind(root) {
    root.querySelector("#rej").addEventListener("click", () => UI.drawer("Refuser la version", `<label>Motif <span class="req">*</span></label><textarea class="in" rows="4"></textarea><div class="row" style="margin-top:18px"><span class="btn danger">Refuser</span><span class="btn">Annuler</span></div>`));
  }
};

Screens.requirements = {
  title: "Jeux d'exigences",
  crumbs: () => ["Exigences"],
  accepted: { "Pièce d'identité": ["CIN", "PASSPORT"], "Pièce d'identité du gérant": ["CIN", "PASSPORT"], "Justificatif de revenus": ["PAYSLIP"], "Relevés de compte": ["ACCOUNT_STATEMENT"], "Garantie": ["PROPERTY_TITLE"], "Statuts": ["STATUTES"] },
  render() {
    const i = this.cur || 0;
    const r = D.reqSets[i];
    const rows = r.items.map(([name, rule, trust]) => `<tr><td style="width:24px;color:#D1D5DB">${icon("grip")}</td>
      <td class="title"><b>${name}</b><small>${rule}</small></td>
      <td>${(this.accepted[name] || []).map(c => `<span class="chip">${esc(D.typeOf(c).label)}</span>`).join(" ") || '<span class="muted">Tout type de la famille</span>'}</td>
      <td><span class="chip ${trust === "Vérifiée" ? "ok" : ""}">${trust === "Vérifiée" ? "✓ Oui, pièce vérifiée" : "Non, pièce déclarée acceptée"}</span></td>
      <td><span class="chip" title="La pièce d'un dossier précédent peut servir, si elle est encore valide">Réutilisable</span></td>
      <td><div class="rowact"><span title="Modifier">${icon("pencil")}</span><span class="del" title="Retirer">${icon("trash")}</span></div></td></tr>`).join("");
    return `${UI.ph("Jeux d'exigences", "Les pièces qu'un dossier doit contenir ; ils alimentent la complétude, pas le contrôle du type", `<button class="btn p">＋ Nouveau jeu</button>`)}
    <div class="ptabs">${D.reqSets.map((x, k) => `<span data-r="${k}" class="${k === i ? "on" : ""}">${x.label}<span class="v">v${x.version}</span></span>`).join("")}</div>
    <div class="setinfo"><span>Parcours <b>${esc(D.domainLabel(r.domain))}</b></span><span>Version publiée <b>v${r.version}</b></span><span><b>${r.items.length}</b> exigences</span><span>Utilisé par <b>${i === 0 ? 12 : i === 1 ? 48 : 7}</b> dossiers ouverts</span><span class="grow"></span><span class="btn sm">Historique des versions</span><span class="btn sm">Dupliquer</span></div>
    <div class="card"><table class="t"><tr><th></th><th>Exigence</th><th>Pièces acceptées</th><th>Vérification exigée</th><th>Réutilisation</th><th></th></tr>${rows}</table>
      <div class="row" style="margin-top:12px"><span class="btn ghost" id="addreq">＋ Ajouter une exigence</span></div></div>`;
  },
  bind(root) {
    root.querySelectorAll("[data-r]").forEach(el => el.addEventListener("click", () => { this.cur = +el.dataset.r; App.render(); }));
    const open = () => UI.drawer("Exigence", `<label>Libellé <span class="req">*</span></label><input class="in" placeholder="Ex. Justificatif d'adresse">
      <label>Pièces acceptées <span class="req">*</span></label><select class="in">${D.types.map(t => `<option>${t.label}</option>`).join("")}</select>
      <label>Règle <span class="opt">(facultatif)</span></label><input class="in" placeholder="Ex. moins de 3 mois">
      <label>Vérification exigée <span class="req">*</span></label><div class="seg"><span class="on">Non, pièce déclarée acceptée</span><span>Oui, pièce vérifiée</span></div>
      <label class="check"><input type="checkbox" checked><div><b>Réutilisable d'un dossier à l'autre</b><small>Décochée : la pièce est à fournir pour chaque nouveau dossier.</small></div></label>
      <div class="row" style="margin-top:18px"><span class="btn p">Enregistrer</span><span class="btn">Annuler</span></div>`);
    root.querySelector("#addreq").addEventListener("click", open);
    root.querySelectorAll(".rowact span[title=Modifier]").forEach(el => el.addEventListener("click", open));
  }
};

Screens.dictionary = {
  title: "Dictionnaire",
  crumbs: () => ["Dictionnaire"],
  render() {
    return `${UI.ph("Dictionnaire des termes", "Les informations communes réutilisées par les types", `<button class="btn p">＋ Nouveau terme</button>`)}
    <div class="tbl"><table class="t"><tr><th>Terme</th><th>Code</th><th>Nature</th><th>Utilisé par</th><th>Responsable</th></tr>
    ${D.terms.map(t => `<tr class="click" data-toast="Fiche du terme (maquette)"><td><b>${t.label}</b> ${t.sensitive ? '<span class="chip dark">Sensible</span>' : ""}</td><td><code>${t.code}</code></td><td>${t.kind}</td><td>${t.used} type${t.used > 1 ? "s" : ""}</td><td>${t.owner}</td></tr>`).join("")}</table></div>`;
  }
};

Screens.capabilities = {
  title: "Capacités des parcours",
  crumbs: () => ["Capacités des parcours"],
  render() {
    const dom = this.dom || "credit";
    return `${UI.ph("Capacités des parcours", "Ce que chaque parcours peut faire, type par type. Tout ce qui n'est pas coché est refusé.", `<span class="btn" data-toast="Brouillon enregistré">Enregistrer</span><button class="btn p" data-toast="Publié : appliqué en moins d'une minute">Publier</button>`)}
    <div class="row" style="margin-bottom:12px">${D.domains.map(d => `<span class="btn${d.code === dom ? " p" : ""}" data-dom2="${d.code}">${d.label}</span>`).join("")}</div>
    <div class="tbl"><table class="t matrix"><tr><th>Type</th>${D.ops.map(o => `<th style="text-align:center">${D.opLabels[o]}</th>`).join("")}<th>Sensibilités</th><th>Finalités</th></tr>
    ${D.types.map(t => { const c = D.caps[dom + "|" + t.code] || {}; return `<tr><td><b>${t.label}</b></td>${D.ops.map(o => `<td class="c"><span class="cap ${c[o] === "VERIFIED" ? "on" : c[o] ? (o === "DEPOSIT" ? "part" : "on") : ""}" title="${o === "DEPOSIT" && c[o] ? (c[o] === "VERIFIED" ? "Peut verser vérifiée" : "Non vérifiée seulement") : ""}">${c[o] ? (o === "DEPOSIT" && c[o] === "VERIFIED" ? "✓✓" : "✓") : ""}</span></td>`).join("")}
      <td>${Object.keys(c).length ? (t.sens === "SENSITIVE" ? '<span class="chip">Standard</span><span class="chip dark">Sensible</span>' : '<span class="chip">Standard</span>') : ""}${c.SET_VIP ? '<span class="chip vip">VIP</span>' : ""}</td>
      <td class="small">${c.DEPOSIT === "VERIFIED" ? "pour " + (dom === "juridique" ? "les garanties" : "l'octroi de crédit") : c.REUSE ? "réutilisation pour ouverture de compte" : ""}</td></tr>`; }).join("")}</table></div>
    <div class="row small muted" style="margin-top:10px"><span class="cap on">✓✓</span> dépôt vérifié possible <span class="cap part">✓</span> dépôt non vérifié seulement <span class="cap on">✓</span> autorisé</div>`;
  },
  bind(root) {
    root.querySelectorAll("[data-dom2]").forEach(el => el.addEventListener("click", () => { this.dom = el.dataset.dom2; App.render(); }));
    root.querySelectorAll(".cap").forEach(el => el.addEventListener("click", () => el.classList.toggle("on")));
  }
};
