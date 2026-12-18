Screens.relations = {
  title: "Relations",
  crumbs: () => ["Relations"],
  render() {
    const tab = this.tab || "d";
    const list = tab === "d" ? D.relations.filter(r => r.trust === "DISPUTED") : D.relations;
    return `${UI.ph("Relations entre parties", "Client, personnes, comptes et représentations. Une relation ne donne jamais d'accès.")}
    ${UI.tabs([["d", "Contestées", 1], ["a", "Toutes", D.relations.length]], tab)}
    <div class="tbl"><table class="t"><tr><th>De</th><th>Relation</th><th>Vers</th><th>Confiance</th><th>Depuis</th><th></th></tr>
    ${list.map(r => `<tr class="click" data-rel="${r.id}"><td>${UI.party(r.from)}</td><td class="muted">${UI.relLabel[r.type]}${r.role ? ` (${r.role})` : ""}</td><td>${UI.party(r.to)}</td><td>${UI.trust(r.trust)}</td><td>${r.since}</td><td><span class="btn sm">Corriger</span></td></tr>`).join("")}</table></div>`;
  },
  bind(root) {
    root.querySelectorAll(".tabs span").forEach(el => el.addEventListener("click", () => { this.tab = el.dataset.tab; App.render(); }));
    root.querySelectorAll("[data-rel]").forEach(el => el.addEventListener("click", () => {
      const r = D.relations.find(x => x.id === el.dataset.rel);
      UI.drawer("Corriger la relation", `<div class="path">${UI.party(r.from)}<span class="arrow">${UI.relLabel[r.type]}</span>${UI.party(r.to)}</div>
        ${r.trust === "DISPUTED" ? '<div class="banner warn" style="margin-top:12px">⚠ <div>Fermée par une source vérifiée le 02/12, puis redéclarée par un dépôt d\'agence le 14/12.</div></div>' : ""}
        <label>Décision <span class="req">*</span></label><div class="seg"><span class="on">Fermer</span><span>Confirmer</span><span>Garder déclarée</span></div>
        <label>Fin de validité <span class="opt">(facultatif)</span></label><input class="in" placeholder="JJ/MM/AAAA">
        <label>Motif <span class="req">*</span></label><textarea class="in" rows="3"></textarea>
        <div class="row" style="margin-top:18px"><span class="btn p" data-toast="Relation corrigée et tracée (maquette)">Enregistrer</span><span class="btn">Annuler</span></div>`);
      App.bindCommon(document.getElementById("dbody"));
    }));
  }
};

Screens.reuses = {
  title: "Réutilisations",
  crumbs: () => ["Réutilisations"],
  render() {
    const cls = { GRANTED: "ok", USED: "ok", REFUSED: "bad", REVOKED: "bad", REQUESTED: "gold" };
    const lbl = { GRANTED: "Accordée", USED: "Utilisée", REFUSED: "Refusée", REVOKED: "Révoquée", REQUESTED: "Demandée" };
    return `${UI.ph("Réutilisations de pièces", "Une pièce sert dans un autre dossier, pour une finalité tracée")}
    <div class="tbl"><table class="t"><tr><th>Pièce</th><th>Dossier cible</th><th>Parcours</th><th>Finalité</th><th>État</th><th>Date</th><th></th></tr>
    ${D.reuses.map(u => { const d = D.doc(u.doc); return `<tr><td><b>${esc(d.label)}</b><div class="small muted">${UI.ver(d.ver)}</div></td><td><code>${u.target}</code></td><td>${esc(D.domainLabel(u.by))}</td><td><code>${u.purpose}</code></td>
      <td><span class="chip ${cls[u.state]}">${lbl[u.state]}</span>${u.why ? `<div class="small muted">${esc(u.why)}</div>` : ""}</td><td>${u.at}</td>
      <td>${u.state === "GRANTED" || u.state === "USED" ? '<span class="btn sm danger" data-toast="Révocation : motif demandé">Révoquer</span>' : ""}</td></tr>`; }).join("")}</table></div>
    <div class="banner info" style="margin-top:12px">ⓘ <div>Une pièce vérifiée l'est pour sa portée : réutilisée ailleurs, elle garde sa portée et sa preuve.</div></div>`;
  }
};

Screens.retention = {
  title: "Conservation",
  crumbs: () => ["Conservation"],
  render() {
    const cls = { "Éligible": "gold", "Bloquée": "bad", "Détruite": "" };
    return `${UI.ph("Conservation et destruction", "Une pièce n'est détruite qu'après une demande validée, et jamais sous séquestre ni tant qu'un dossier ouvert l'utilise", `<span class="btn">＋ Poser un séquestre</span><button class="btn p" data-toast="Demande de destruction envoyée à la conformité (maquette)">Demander la destruction des éligibles</button>`)}
    <div class="cols c3" style="margin-bottom:14px"><div class="kpi"><span class="small">Éligibles à destruction</span><b>1</b></div><div class="kpi"><span class="small">Bloquées</span><b>2</b><span class="small">séquestre ou dossier ouvert</span></div><div class="kpi"><span class="small">Détruites ce mois</span><b>1</b><span class="small">avec preuve</span></div></div>
    <div class="banner warn">⚠ <div>La purge automatique est <b>désactivée</b>. Chaque destruction passe par une demande et laisse une preuve.</div></div>
    <div class="tbl"><table class="t"><tr><th>Pièce</th><th>Type</th><th>Fin de conservation</th><th>État</th><th>Raison</th></tr>
    ${D.retention.map(r => `<tr><td><b>${esc(r.doc)}</b></td><td>${esc(D.typeOf(r.type).label)}</td><td>${r.end}</td><td><span class="chip ${cls[r.state]}">${r.state}</span></td><td class="small">${esc(r.why)}</td></tr>`).join("")}</table></div>`;
  }
};

Screens.audit = {
  title: "Journal d'audit",
  crumbs: () => ["Journal d'audit"],
  render() {
    const cls = { ALLOWED: "ok", BREAK_GLASS: "warn" };
    const lbl = { ALLOWED: "Permis", BREAK_GLASS: "Bris de glace", HIDDEN_VIP: "Refusé : pièce VIP", DENIED_CAPABILITY: "Refusé : capacité" };
    return `${UI.ph("Journal d'audit", "Qui a fait quoi, pour quel parcours et quelle finalité. Chaîne scellée chaque nuit.", `<span class="btn">⤓ Exporter</span>`)}
    <div class="row" style="margin-bottom:12px"><input class="in" style="max-width:320px" placeholder="Pièce, utilisateur, application…"><select class="in" style="max-width:200px"><option>Toutes les décisions</option><option>Refus</option><option>Bris de glace</option><option>Lectures VIP</option></select><span class="chip ok">✓ Chaîne intacte au 17/12 02:00</span></div>
    <div class="tbl"><table class="t"><tr><th>Quand</th><th>Application</th><th>Parcours</th><th>Utilisateur</th><th>Action</th><th>Pièce</th><th>Finalité ou motif</th><th>Décision</th></tr>
    ${D.audit.map(a => `<tr class="click" data-go="#doc/${a.target}"><td>${a.at}</td><td><code>${a.app}</code></td><td>${esc(D.domainLabel(a.domain))}</td><td>${esc(a.user)}</td><td>${D.opLabels[a.op]}</td><td>${esc(D.doc(a.target).label)}</td><td class="small">${esc(a.purpose)}</td><td><span class="chip ${cls[a.decision] || "bad"}">${lbl[a.decision]}</span></td></tr>`).join("")}</table></div>`;
  }
};
