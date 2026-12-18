Screens.folder = {
  title: "Dossiers",
  crumbs: id => ["Dossiers", ...UI.folderPath(id || "CR-2026-0042").map(f => esc(f.label))],
  render(id) {
    id = id || "CR-2026-0042";
    const f = D.folder(id);
    const root = UI.folderPath(id)[0];
    const sub = this.sub !== false;
    const ids = sub ? UI.subtree(id) : [id];
    const docs = D.docs.filter(d => ids.includes(d.folder));
    const kids = D.folders.filter(k => k.parent === id);
    const tab = this.tab || "p";
    const body = tab === "c" ? this.completeness(f, kids) : tab === "x" ? this.parties(f) : tab === "h" ? this.history() :
      `<div class="row" style="margin-bottom:8px"><label class="check" style="margin:0"><input type="checkbox" id="sub" ${sub ? "checked" : ""}><div><b>Inclure les pièces des sous-dossiers</b><small>${UI.subtree(id).length - 1} sous-dossier${UI.subtree(id).length > 2 ? "s" : ""}</small></div></label></div>
       ${docs.map(d => UI.docRow(d, false, false, d.folder === id ? "" : UI.folderPath(d.folder).slice(UI.folderPath(id).length).map(x => x.label).join(" › "))).join("") || '<div class="empty">Aucune pièce dans ce dossier</div>'}`;
    return `${UI.ph(`${esc(f.label)} ${f.status === "OPEN" ? '<span class="chip ok">Ouvert</span>' : '<span class="chip">Clos</span>'}`,
      `Parcours ${esc(D.domainLabel(f.domain))} · ${f.parties.map(p => esc(D.labelOf(p))).join(", ")}`,
      `<button class="btn" id="newsub">＋ Sous-dossier</button><button class="btn" id="move">Déplacer</button><button class="btn" id="close">Clore</button><button class="btn p" data-go="#deposit">⇪ Déposer ici</button>`)}
    <div class="cols c-side">
      <div class="card"><h2>Arborescence</h2><div class="tree">${UI.folderNode(root, id)}</div>
        </div>
      <div class="card">${UI.tabs([["p", "Pièces", docs.length], ["c", "Complétude", `${f.req[0]}/${f.req[1]}`], ["x", "Parties", f.parties.length], ["h", "Historique"]], tab)}${body}</div>
    </div>`;
  },
  completeness(f, kids) {
    return `<div class="row" style="margin-bottom:12px"><div class="bar grow"><i style="width:${(100 * f.req[0]) / f.req[1]}%"></i></div><b>${f.req[0]} sur ${f.req[1]}</b></div>
    <h2>Exigences de ce dossier</h2>
    <div class="tbl"><table class="t"><tr><th>Exigence</th><th>État</th><th>Pièce retenue ou motif</th></tr>
      <tr><td>Pièce d'identité</td><td><span class="chip ok">Réunie</span></td><td>CIN — Youssef Alaoui</td></tr>
      <tr><td>Justificatif de revenus</td><td><span class="chip ok">Réunie</span></td><td>Bulletin de paie — octobre 2026</td></tr>
      <tr><td>Pièce d'identité co-emprunteur</td><td><span class="chip warn">Non réunie</span></td><td>Passeport — Salma Alaoui : <b>type à vérifier</b> · CIN — Salma Alaoui : <b>expirée</b></td></tr></table></div>
    ${kids.length ? `<h2 style="margin-top:16px">Sous-dossiers</h2>${kids.map(k => `<div class="row" style="margin-bottom:8px" data-folder="${k.id}"><span class="ic fo" style="width:22px;height:22px;border-radius:6px;display:grid;place-items:center">▤</span><b class="grow" style="cursor:pointer">${esc(k.label)}</b><div class="bar" style="width:140px"><i style="width:${(100 * k.req[0]) / k.req[1]}%"></i></div><span class="small">${k.req[0]} sur ${k.req[1]}</span></div>`).join("")}
    <div class="banner info" style="margin-top:10px">ⓘ <div>Ce dossier est complet seulement quand ses sous-dossiers le sont.</div></div>` : ""}`;
  },
  parties(f) {
    return `<div class="tbl"><table class="t"><tr><th>Partie</th><th>Rôle dans le dossier</th></tr>${f.parties.map((p, i) => `<tr><td>${UI.party(p)}</td><td>${i === 0 ? "Demandeur" : "Co-emprunteur"}</td></tr>`).join("")}</table></div>`;
  },
  history() {
    return `<div class="timeline"><div class="ev"><b>Sous-dossier « Assurance décès-invalidité » créé</b><div class="small muted">M. Idrissi · Crédit · 16/12 10:12</div></div>
      <div class="ev"><b>« Hypothèque » rattaché sous « Garanties »</b><div class="small muted">K. Lahlou · Juridique · motif : regroupement des garanties · 15/12 16:40</div></div>
      <div class="ev g"><b>Dossier ouvert par le parcours Crédit</b><div class="small muted">credit-app · 02/12 09:03</div></div></div>`;
  },
  bind(root, id) {
    id = id || "CR-2026-0042";
    root.querySelectorAll("[data-folder]").forEach(el => el.addEventListener("click", () => { this.tab = "p"; location.hash = "#folder/" + el.dataset.folder; }));
    root.querySelectorAll(".tabs span").forEach(el => el.addEventListener("click", () => { this.tab = el.dataset.tab; App.render(); }));
    const s = root.querySelector("#sub"); if (s) s.addEventListener("change", () => { this.sub = s.checked; App.render(); });
    root.querySelector("#newsub").addEventListener("click", () => UI.drawer("Nouveau sous-dossier", `
      <div class="small muted">Dans ${UI.folderPath(id).map(f => esc(f.label)).join(" › ")}</div>
      <label>Intitulé <span class="req">*</span></label><input class="in" placeholder="Ex. Caution personnelle">
      <label>Type de dossier <span class="req">*</span></label><select class="in"><option>Crédit</option><option>Juridique</option></select>
      <label>Parties <span class="opt">(facultatif)</span></label><div class="row">${D.folder(id).parties.map(p => UI.party(p)).join("")}<span class="btn sm">＋ Ajouter</span></div>
      <label>Jeu d'exigences <span class="opt">(facultatif)</span></label><select class="in"><option>Aucun</option>${D.reqSets.map(r => `<option>${r.label}</option>`).join("")}</select>
      <div class="row" style="margin-top:18px"><span class="btn p" data-toast="Sous-dossier créé (maquette)">Créer</span><span class="btn">Annuler</span></div>`) || App.bindCommon($("#dbody")));
    root.querySelector("#move").addEventListener("click", () => { UI.drawer("Déplacer le dossier", `
      <label>Nouveau dossier parent <span class="req">*</span></label><select class="in"><option>— Racine —</option>${D.folders.filter(f => !UI.subtree(id).includes(f.id)).map(f => `<option>${esc(f.label)}</option>`).join("")}</select>
      <div class="hint">Les dossiers de son propre sous-arbre ne sont pas proposés (pas de boucle).</div>
      <label>Motif <span class="req">*</span></label><textarea class="in" rows="3"></textarea>
      <div class="row" style="margin-top:18px"><span class="btn p" data-toast="Déplacement tracé (maquette)">Déplacer</span><span class="btn">Annuler</span></div>`); App.bindCommon($("#dbody")); });
    root.querySelector("#close").addEventListener("click", () => {
      const open = UI.subtree(id).slice(1).map(D.folder).filter(f => f.status === "OPEN");
      UI.drawer("Clore le dossier", open.length ? `<div class="banner warn">⚠ <div><b>Impossible de clore : ${open.length} sous-dossier${open.length > 1 ? "s" : ""} encore ouvert${open.length > 1 ? "s" : ""}.</b><br>${open.map(f => esc(f.label)).join(", ")}</div></div><p class="muted">Clôturez-les d'abord, ou abandonnez le dossier entier.</p>` : `<label>Motif <span class="req">*</span></label><textarea class="in" rows="3"></textarea><div class="row" style="margin-top:18px"><span class="btn p">Clore</span></div>`);
    });
  }
};

Screens.doc = {
  title: "Document",
  crumbs: id => { const d = D.doc(id || "D-04"); return ["Client 360", esc(D.labelOf(d.path[0])), esc(d.label)]; },
  render(id) {
    const d = D.doc(id || "D-04");
    const t = D.typeOf(d.type);
    const tab = this.tab || "i";
    const all = D.docs.filter(x => x.path[0] === d.path[0]);
    const i = all.indexOf(d);
    const panels = {
      i: `<dl class="kv"><dt>Type</dt><dd>${esc(t.label)}</dd><dt>Référence</dt><dd>${esc(d.ref)}</dd><dt>Déposée le</dt><dd>${UI.date(d.date)} par ${d.owner === "credit" ? "M. Idrissi" : "S. Benali"} (${esc(D.domainLabel(d.owner))})</dd>${d.expires ? `<dt>Expire le</dt><dd>${UI.date(d.expires)}</dd>` : ""}<dt>Version</dt><dd>${d.version}</dd><dt>Conservation</dt><dd>${esc(t.retention)}</dd></dl>`,
      r: `<h2>Rattachée à</h2>${UI.path([d.anchor])}<h2 style="margin-top:14px">Chemin déclaré au dépôt</h2>${UI.path(d.path)}
         ${d.participants ? `<h2 style="margin-top:14px">Intervenants</h2>${d.participants.map(p => `<div class="row">${UI.party(p.party)}<span class="chip">${p.role}</span></div>`).join("")}` : ""}
         <h2 style="margin-top:14px">Dossier</h2>${d.folder ? UI.folderPath(d.folder).map(f => esc(f.label)).join(" › ") : '<span class="muted">Hors dossier</span>'}
         <div class="row" style="margin-top:14px"><span class="btn" id="anchor">Corriger le rattachement</span></div>`,
      s: `<dl class="kv"><dt>Sensibilité</dt><dd>${{ STANDARD: "Standard", SENSITIVE: "Sensible", RESTRICTED: "Restreinte" }[d.sens]}</dd><dt>VIP</dt><dd>${d.vip ? `<span class="chip vip">Oui</span> <span class="small muted">${esc(d.vipSource)}</span>` : "Non"}</dd></dl>
         <div class="hint" style="margin-top:10px">Une pièce devient VIP si une partie de son chemin l'est. On peut la marquer VIP, jamais retirer la mention sans revue tracée.</div>
         <div class="row" style="margin-top:12px"><span class="btn" data-toast="Réservé aux parcours qui ont la capacité VIP">Marquer VIP</span></div>`,
      v: `<div class="banner ${d.ver.status === "VERIFIED" ? "ok" : "info"}">${d.ver.status === "VERIFIED" ? "✓" : "ⓘ"} <div>${d.ver.status === "VERIFIED" ? `<b>Vérifiée par ${esc(D.domainLabel(d.ver.by))}</b> pour <code>${d.ver.scope}</code> · preuve <code>${d.ver.evidence}</code><br><span class="small">Vérifiée pour cette finalité seulement.</span>` : "<b>Non vérifiée</b> · déposée par " + esc(D.domainLabel(d.ver.by))}</div></div>
         <div class="timeline"><div class="ev"><b>${d.ver.status === "VERIFIED" ? "Versée vérifiée" : "Déposée non vérifiée"}</b><div class="small muted">${esc(D.domainLabel(d.ver.by))} · ${UI.date(d.date)}</div></div></div>
         <div class="row"><span class="btn" id="chstatus">Changer le statut</span></div>`,
      u: `${D.reuses.filter(u => u.doc === d.id).map(u => `<div class="row" style="margin-bottom:8px"><code>${u.target}</code><span class="chip">${esc(D.domainLabel(u.by))}</span><span class="chip ${u.state === "REFUSED" || u.state === "REVOKED" ? "bad" : "ok"}">${u.state}</span><span class="small muted">${u.purpose}</span></div>`).join("") || '<div class="empty">Aucune réutilisation</div>'}`,
      h: `<div class="timeline"><div class="ev"><b>Consultée</b><div class="small muted">S. Benali · Agence · 17/12/2026 18:42</div></div><div class="ev"><b>Détection : autre type possible</b><div class="small muted">Traitements · 15/12</div></div><div class="ev g"><b>Déposée</b><div class="small muted">${esc(D.domainLabel(d.owner))} · ${d.date}</div></div></div>`
    };
    return `${UI.ph(`${esc(d.label)}`, `${UI.validity(d)} ${UI.sec(d)} ${UI.ver(d.ver)}`, `<span class="btn">⤓ Télécharger</span><span class="btn">Nouvelle version</span><span class="btn" id="reuse">↻ Réutiliser dans un autre dossier</span><span class="btn danger">Supprimer</span>`)}
    ${d.validity === "TO_VERIFY" ? `<div class="banner warn">⚠ <div class="grow"><b>Type à vérifier</b><div class="small">Type déclaré : <b>${esc(t.label)}</b> · type détecté : <b>${esc(D.typeOf(d.detected).label)}</b></div></div><span class="btn" data-toast="Type confirmé et tracé">Confirmer ${esc(t.label)}</span><span class="btn" data-toast="Changement de type : motif demandé">Passer en ${esc(D.typeOf(d.detected).label)}</span><span class="btn ghost">Autre type…</span></div>` : ""}
    <div class="cols" style="grid-template-columns:minmax(0,1fr) 420px">
      <div class="viewer"><div class="vtools"><span data-go="#doc/${all[(i - 1 + all.length) % all.length].id}">‹ Précédente</span><span data-go="#doc/${all[(i + 1) % all.length].id}">Suivante ›</span><span>⟳</span><span>＋</span><span>－</span><span>⛶</span></div>
        <div class="sheet"><div class="wm">SPÉCIMEN</div><b style="color:#5A4E47;font-size:12px">${esc(t.label.toUpperCase())}</b><div class="ln" style="width:70%"></div><div class="ln"></div><div class="ln" style="width:85%"></div><div class="ln" style="width:60%"></div><div style="height:90px;border:1px dashed #E2D6CB;border-radius:4px;margin:16px 0"></div><div class="ln"></div><div class="ln" style="width:40%"></div></div></div>
      <div class="card">${UI.tabs([["i", "Infos"], ["r", "Rattachement"], ["s", "Sécurité"], ["v", "Vérification"], ["u", "Réutilisations"], ["h", "Historique"]], tab)}${panels[tab]}</div>
    </div>`;
  },
  bind(root, id) {
    root.querySelectorAll(".tabs span").forEach(el => el.addEventListener("click", () => { this.tab = el.dataset.tab; App.render(); }));
    const on = (sel, fn) => { const e = root.querySelector(sel); if (e) e.addEventListener("click", fn); };
    on("#chstatus", () => { UI.drawer("Changer le statut de vérification", `
      <label>Nouveau statut <span class="req">*</span></label><select class="in"><option>Vérifiée</option><option>Rejetée</option><option>Non vérifiée</option></select>
      <label>Portée <span class="req">*</span></label><select class="in"><option>Connaissance client</option><option>Octroi de crédit</option></select>
      <label>Preuve <span class="req">*</span></label><input class="in" placeholder="Référence du contrôle, ex. n° de dossier">
      <label>Motif <span class="req">*</span></label><textarea class="in" rows="3"></textarea>
      <div class="hint">Les portées proposées sont celles de la capacité de votre parcours.</div>
      <div class="row" style="margin-top:18px"><span class="btn p" data-toast="Statut changé et tracé (maquette)">Enregistrer</span><span class="btn">Annuler</span></div>`); App.bindCommon($("#dbody")); });
    on("#anchor", () => { UI.drawer("Corriger le rattachement", `
      <div class="banner info">ⓘ <div>La pièce reste la même ; l'ancien et le nouveau rattachement sont gardés dans l'historique.</div></div>
      <label>Client <span class="req">*</span></label><input class="in" value="C-100 · Youssef Alaoui">
      <label>Personne <span class="req">*</span></label><input class="in" value="P-200 · Youssef Alaoui">
      <label>Compte <span class="req">*</span></label><input class="in" value="A-301 · Compte sur carnet">
      <label>Motif <span class="req">*</span></label><textarea class="in" rows="3"></textarea>
      <div class="row" style="margin-top:18px"><span class="btn p" data-toast="Rattachement corrigé (maquette)">Corriger</span><span class="btn">Annuler</span></div>`); App.bindCommon($("#dbody")); });
    on("#reuse", () => { UI.drawer("Réutiliser dans un dossier", `
      <label>Dossier cible <span class="req">*</span></label><select class="in">${D.folders.map(f => `<option>${f.id} · ${esc(f.label)}</option>`).join("")}</select>
      <label>Finalité <span class="req">*</span></label><select class="in"><option>Ouverture de compte</option><option>Octroi de crédit</option><option>Connaissance client</option></select>
      <div class="hint">La décision est immédiate : accordée si la capacité de votre parcours couvre la pièce et la finalité, sinon refusée avec le motif.</div>
      <div class="row" style="margin-top:18px"><span class="btn p" data-toast="Réutilisation accordée (maquette)">Demander</span><span class="btn">Annuler</span></div>`); App.bindCommon($("#dbody")); });
  }
};
