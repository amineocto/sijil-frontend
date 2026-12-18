Screens.deposit = {
  title: "Déposer un document",
  queue: [
    { id: "q1", name: "cin_recto_verso.pdf", type: "CIN", state: "ready", read: true },
    { id: "q2", name: "releve_nov_2026.pdf", type: "ACCOUNT_STATEMENT", state: "todo" },
    { id: "q3", name: "bulletin_oct.pdf", type: "PAYSLIP", state: "todo" },
    { id: "q4", name: "scan_0042.exe", type: null, state: "refused", why: "Format refusé : exécutable" }
  ],
  cur: "q1",
  submitted: false,
  render() {
    const q = this.queue.find(x => x.id === this.cur) || this.queue[0];
    const t = q.type ? D.typeOf(q.type) : null;
    const ready = this.queue.filter(x => x.state === "ready").length;
    const lvl = t ? t.level : null;
    const err = this.submitted && q.state !== "ready";
    const states = { ready: ["ok", "Prête"], todo: ["warn", "À compléter"], refused: ["bad", "Refusée"], sent: ["ok", "Déposée"] };
    return `${UI.ph("Déposer un document", "Glissez plusieurs fichiers ; chaque pièce part seule, un refus n'arrête pas les autres", `<span class="btn" data-go="#client/C-100">Annuler</span><button class="btn p" id="send">${ready > 1 ? `Déposer les ${ready} pièces prêtes` : ready === 1 ? "Déposer la pièce prête" : "Aucune pièce prête"} <kbd style="background:transparent;color:#fff;border-color:rgba(255,255,255,.5)">Ctrl ↵</kbd></button>`)}
    <div class="banner info">◉ <div class="grow">Dépôt pour <b>Youssef Alaoui</b> (C-100) · dossier <b>Crédit immobilier › Emprunteur</b> · parcours <b>${esc(D.domainLabel(App.domain))}</b></div><span class="btn sm">Changer</span></div>
    <div class="cols" style="grid-template-columns:300px minmax(0,1fr) 400px">
      <div class="card"><div class="drop" id="drop">⇪ <b>Glissez vos fichiers ici</b><div class="small">ou cliquez pour choisir<br>PDF, JPEG ou PNG · 20 Mo par fichier · 20 fichiers au plus</div></div>
        <div class="queue" style="margin-top:12px">${this.queue.map(x => `<div class="q${x.id === q.id ? " on" : ""}" data-q="${x.id}"><div class="thumb" style="width:34px;height:40px">${x.name.split(".").pop().toUpperCase()}</div>
          <div style="min-width:0"><b class="small" style="color:var(--title)">${esc(x.name)}</b><div class="small muted">${x.type ? esc(D.typeOf(x.type).label) : esc(x.why || "Type à choisir")}</div><div class="row" style="margin-top:3px"><span class="chip ${states[x.state][0]}">${states[x.state][1]}</span>${x.read ? '<span class="chip gold">Champs lus automatiquement</span>' : ""}</div></div>
          <span class="x" data-rm="${x.id}" title="Retirer de la file">✕</span></div>`).join("")}</div>
        <div class="hint" style="margin-top:8px">↑ ↓ pour changer de pièce · Échap pour quitter</div></div>
      <div class="viewer" style="min-height:520px"><div class="vtools"><span>⟳</span><span>＋</span><span>－</span><span>⛶</span></div>
        <div class="sheet"><div class="wm">SPÉCIMEN</div><b style="color:#5A4E47;font-size:12px">${t ? esc(t.label.toUpperCase()) : "FICHIER"}</b><div class="ln" style="width:70%"></div><div class="ln"></div><div class="ln" style="width:55%"></div><div style="height:110px;border:1px dashed #E2D6CB;border-radius:4px;margin:16px 0"></div><div class="ln"></div></div></div>
      <div class="card">${q.state === "refused" ? `<div class="banner warn">⚠ <div><b>${esc(q.why)}</b><br><span class="small">Ce fichier ne sera pas déposé.</span></div></div><span class="btn" data-toast="Choisissez un autre fichier">Renvoyer ce fichier</span>` : `
        ${q.read ? `<div class="banner ok" style="background:#FFFBE6;border-color:#F3D98B;color:#6B4D00">✎ <div><b>Analyse automatique du document</b> : vérifiez les champs surlignés avant de déposer.</div></div>` : ""}
        <h2>Pièce</h2>
        <label>Type de pièce <span class="req">*</span></label><select class="in${err && !q.type ? " err" : ""}">${D.types.filter(x => x.status === "Publié").map(x => `<option ${x.code === q.type ? "selected" : ""}>${x.label}</option>`).join("")}</select>
        <div class="hint">Ce type se range sous ${{ CUSTOMER: "le client", PERSON: "la personne", ACCOUNT: "le compte" }[lvl] || "—"}.</div>
        <h2 style="margin-top:16px">Chemin</h2>
        <label>Client <span class="req">*</span></label><input class="in" value="C-100 · Youssef Alaoui">
        ${lvl === "PERSON" || lvl === "ACCOUNT" ? `<label>Personne <span class="req">*</span></label><select class="in"><option>P-200 · Youssef Alaoui</option><option>P-201 · Salma Alaoui</option></select>` : ""}
        ${lvl === "ACCOUNT" ? `<label>Compte <span class="req">*</span></label><select class="in${err ? " err" : ""}"><option value="">Choisir le compte…</option><option>A-300 · Compte courant joint</option><option>A-301 · Compte sur carnet</option></select>${err ? '<div class="errmsg">⚠ Choisissez le compte : un relevé est rattaché à un compte.</div>' : ""}
          <label>Intervenants <span class="opt">(facultatif)</span></label><div class="row">${UI.party("P-201")}<span class="chip">Co-titulaire</span><span class="btn sm">＋</span></div>` : ""}
        <h2 style="margin-top:16px">Informations</h2>
        ${q.type === "CIN" ? `<label>Numéro <span class="req">*</span></label><input class="in prefill" value="BE123456">
          <div class="row"><div class="grow"><label>Délivrée le <span class="req">*</span></label><input class="in prefill" value="11/04/2021"></div><div class="grow"><label>Expire le <span class="req">*</span></label><input class="in prefill" value="11/04/2031"></div></div>` :
          `<label>Période <span class="req">*</span></label><input class="in${err ? " err" : ""}" placeholder="MM/AAAA">${err ? '<div class="errmsg">⚠ La période est obligatoire.</div>' : ""}`}
        <h2 style="margin-top:16px">Sécurité et statut</h2>
        <label class="check"><input type="checkbox"><div><b>Confidentialité VIP</b><small>Seuls les parcours habilités verront cette pièce. Elle le devient aussi d'office si le titulaire est VIP.</small></div></label>
        <label>Statut au dépôt</label><div class="seg"><span class="on">Non vérifiée</span><span title="Selon la capacité du parcours">Vérifiée</span></div>
        <div class="hint">« Vérifiée » demande une preuve et une portée ; seuls les parcours qui en ont la capacité la voient.</div>`}
      </div>
    </div>`;
  },
  bind(root) {
    root.querySelectorAll("[data-q]").forEach(el => el.addEventListener("click", e => {
      if (e.target.dataset.rm) { this.queue = this.queue.filter(x => x.id !== e.target.dataset.rm); if (this.cur === e.target.dataset.rm) this.cur = this.queue[0]?.id; UI.toast("Pièce retirée de la file"); }
      else this.cur = el.dataset.q;
      App.render();
    }));
    root.querySelector("#send").addEventListener("click", () => { this.submitted = true; this.queue.forEach(x => { if (x.state === "ready") x.state = "sent"; }); UI.toast("1 pièce déposée · 2 à compléter : les champs manquants sont signalés"); this.cur = "q2"; App.render(); });
    const drop = root.querySelector("#drop");
    drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", e => { e.preventDefault(); this.queue.push({ id: "q" + Date.now(), name: (e.dataTransfer.files[0] || { name: "nouveau.pdf" }).name, type: null, state: "todo" }); App.render(); });
    drop.addEventListener("click", () => { this.queue.push({ id: "q" + Date.now(), name: "passeport_salma.jpg", type: "PASSPORT", state: "todo", read: true }); App.render(); });
  }
};
