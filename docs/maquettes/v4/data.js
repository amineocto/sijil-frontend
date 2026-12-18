const D = {
  parties: {
    "C-100": { kind: "CUSTOMER", name: "Youssef Alaoui", sub: "Client particulier · agence Maarif", vip: false },
    "C-101": { kind: "CUSTOMER", name: "Salma Alaoui", sub: "Client particulier · agence Maarif", vip: false },
    "C-500": { kind: "CUSTOMER", name: "Atlas Logistique SARL", sub: "Client entreprise · centre d'affaires Casa-Port", vip: false },
    "C-700": { kind: "CUSTOMER", name: "Karim Bennani", sub: "Client banque privée", vip: true },
    "P-200": { kind: "PERSON", personType: "NATURAL", name: "Youssef Alaoui", sub: "Personne physique · CIN BE123456", vip: false },
    "P-201": { kind: "PERSON", personType: "NATURAL", name: "Salma Alaoui", sub: "Personne physique · CIN BK778899", vip: false },
    "P-900": { kind: "PERSON", personType: "LEGAL", name: "Atlas Logistique SARL", sub: "Personne morale · RC 45781", vip: false },
    "P-701": { kind: "PERSON", personType: "NATURAL", name: "Karim Bennani", sub: "Personne physique", vip: true },
    "A-300": { kind: "ACCOUNT", name: "Compte courant joint", sub: "007 780 0003 0012", vip: false },
    "A-301": { kind: "ACCOUNT", name: "Compte sur carnet", sub: "007 780 0003 0045", vip: false },
    "A-500": { kind: "ACCOUNT", name: "Compte courant professionnel", sub: "007 780 0009 1120", vip: false },
    "A-701": { kind: "ACCOUNT", name: "Compte titres", sub: "007 780 0011 0007", vip: true },
    "EER:8812": { kind: "PROSPECT", name: "Prospect Nadia Tazi", sub: "Entrée en relation en cours", vip: false }
  },
  relations: [
    { id: "R1", type: "CUSTOMER_HAS_PERSON", from: "C-100", to: "P-200", trust: "VERIFIED", since: "2019-03-02" },
    { id: "R2", type: "CUSTOMER_HAS_PERSON", from: "C-101", to: "P-201", trust: "VERIFIED", since: "2021-06-14" },
    { id: "R3", type: "PERSON_HOLDS_ACCOUNT", from: "P-200", to: "A-300", trust: "VERIFIED", since: "2021-06-14" },
    { id: "R4", type: "PERSON_HOLDS_ACCOUNT", from: "P-201", to: "A-300", trust: "DECLARED", since: "2021-06-14" },
    { id: "R5", type: "PERSON_HOLDS_ACCOUNT", from: "P-200", to: "A-301", trust: "VERIFIED", since: "2019-03-02" },
    { id: "R6", type: "CUSTOMER_HAS_PERSON", from: "C-500", to: "P-900", trust: "VERIFIED", since: "2022-01-10" },
    { id: "R7", type: "PERSON_HOLDS_ACCOUNT", from: "P-900", to: "A-500", trust: "VERIFIED", since: "2022-01-10" },
    { id: "R8", type: "PERSON_REPRESENTS_PERSON", from: "P-200", to: "P-900", trust: "DECLARED", since: "2022-01-10", role: "Gérant" },
    { id: "R9", type: "CUSTOMER_HAS_PERSON", from: "C-700", to: "P-701", trust: "VERIFIED", since: "2015-09-01" },
    { id: "R10", type: "PERSON_HOLDS_ACCOUNT", from: "P-701", to: "A-701", trust: "DISPUTED", since: "2016-02-11" }
  ],
  folders: [
    { id: "CR-2026-0042", label: "Crédit immobilier", parent: null, type: "CREDIT", domain: "credit", status: "OPEN", parties: ["C-100", "C-101"], req: [3, 4] },
    { id: "CR-42-EMP", label: "Emprunteur", parent: "CR-2026-0042", type: "CREDIT", domain: "credit", status: "OPEN", parties: ["P-200"], req: [3, 3] },
    { id: "CR-42-COE", label: "Co-emprunteur", parent: "CR-2026-0042", type: "CREDIT", domain: "credit", status: "OPEN", parties: ["P-201"], req: [1, 2] },
    { id: "CR-42-GAR", label: "Garanties", parent: "CR-2026-0042", type: "CREDIT", domain: "credit", status: "OPEN", parties: ["C-100"], req: [1, 2] },
    { id: "CR-42-HYP", label: "Hypothèque · bien TF-1234", parent: "CR-42-GAR", type: "LEGAL", domain: "juridique", status: "OPEN", parties: ["C-100"], req: [1, 1] },
    { id: "CR-42-ASS", label: "Assurance décès-invalidité", parent: "CR-42-GAR", type: "CREDIT", domain: "credit", status: "OPEN", parties: ["P-200", "P-201"], req: [0, 1] },
    { id: "EER-2021-0311", label: "Ouverture compte joint", parent: null, type: "EER", domain: "eer", status: "CLOSED", parties: ["C-100", "C-101"], req: [4, 4] },
    { id: "OPE-2026-1907", label: "Virement international", parent: null, type: "OPERATION", domain: "agence", status: "OPEN", parties: ["C-500"], req: [1, 2] }
  ],
  docs: [
    { id: "D-01", type: "CIN", label: "CIN — Youssef Alaoui", ref: "BE123456", anchor: "P-200", path: ["C-100", "P-200"], folder: "CR-42-EMP", ver: { status: "VERIFIED", by: "credit", scope: "Octroi de crédit", evidence: "CR-2026-0042" }, validity: "VALID", sens: "STANDARD", vip: false, date: "2026-11-28", expires: "2031-04-11", version: 1, owner: "credit" },
    { id: "D-02", type: "PAYSLIP", label: "Bulletin de paie — octobre 2026", ref: "10/2026", anchor: "P-200", path: ["C-100", "P-200"], folder: "CR-42-EMP", ver: { status: "VERIFIED", by: "credit", scope: "Octroi de crédit", evidence: "CR-2026-0042" }, validity: "VALID", sens: "SENSITIVE", vip: false, date: "2026-11-28", version: 1, owner: "credit" },
    { id: "D-03", type: "ACCOUNT_STATEMENT", label: "Relevé de compte — novembre 2026", ref: "11/2026", anchor: "A-300", path: ["C-100", "P-200", "A-300"], folder: "CR-42-EMP", participants: [{ party: "P-201", role: "Co-titulaire" }], ver: { status: "UNVERIFIED", by: "agence" }, validity: "VALID", sens: "STANDARD", vip: false, date: "2026-12-02", version: 1, owner: "agence" },
    { id: "D-04", type: "PASSPORT", label: "Passeport — Salma Alaoui", ref: "UZ7781203", anchor: "P-201", path: ["C-101", "P-201"], folder: "CR-42-COE", ver: { status: "UNVERIFIED", by: "agence" }, validity: "TO_VERIFY", detected: "CIN", sens: "STANDARD", vip: false, date: "2026-12-15", version: 1, owner: "agence" },
    { id: "D-05", type: "PROPERTY_TITLE", label: "Certificat de propriété TF-1234", ref: "TF-1234/C", anchor: "C-100", path: ["C-100"], folder: "CR-42-HYP", ver: { status: "VERIFIED", by: "juridique", scope: "Garanties", evidence: "ANCFCC-2026-55" }, validity: "VALID", sens: "STANDARD", vip: false, date: "2026-12-05", version: 2, owner: "juridique" },
    { id: "D-06", type: "CIN", label: "CIN — Salma Alaoui", ref: "BK778899", anchor: "P-201", path: ["C-101", "P-201"], folder: "EER-2021-0311", ver: { status: "VERIFIED", by: "eer", scope: "Ouverture de compte", evidence: "EER-2021-0311" }, validity: "EXPIRED", sens: "STANDARD", vip: false, date: "2021-06-14", expires: "2026-09-30", version: 1, owner: "eer" },
    { id: "D-07", type: "STATUTES", label: "Statuts — Atlas Logistique", ref: "Statuts 2022", anchor: "P-900", path: ["C-500", "P-900"], folder: "OPE-2026-1907", ver: { status: "VERIFIED", by: "agence", scope: "Connaissance client", evidence: "KYC-2026-301" }, validity: "VALID", sens: "STANDARD", vip: false, date: "2026-02-10", version: 1, owner: "agence" },
    { id: "D-08", type: "ACCOUNT_STATEMENT", label: "Relevé — compte professionnel", ref: "11/2026", anchor: "A-500", path: ["C-500", "P-900", "A-500"], folder: "OPE-2026-1907", ver: { status: "UNVERIFIED", by: "agence" }, validity: "VALID", sens: "STANDARD", vip: false, date: "2026-12-03", version: 1, owner: "agence" },
    { id: "D-09", type: "CIN", label: "CIN — Karim Bennani", ref: "B998877", anchor: "P-701", path: ["C-700", "P-701"], folder: null, ver: { status: "VERIFIED", by: "private-banking", scope: "Connaissance client", evidence: "KYC-PB-112" }, validity: "VALID", sens: "STANDARD", vip: true, vipSource: "Règle : client VIP", date: "2025-10-02", version: 1, owner: "private-banking" },
    { id: "D-10", type: "ACCOUNT_STATEMENT", label: "Relevé titres — T3 2026", ref: "T3/2026", anchor: "A-701", path: ["C-700", "P-701", "A-701"], folder: null, ver: { status: "UNVERIFIED", by: "private-banking" }, validity: "VALID", sens: "SENSITIVE", vip: true, vipSource: "Règle : client VIP", date: "2026-10-05", version: 1, owner: "private-banking" },
    { id: "D-11", type: "CIN", label: "CIN — Nadia Tazi", ref: "BJ441200", anchor: "EER:8812", path: ["EER:8812"], folder: null, ver: { status: "UNVERIFIED", by: "eer" }, validity: "VALID", sens: "STANDARD", vip: false, date: "2026-12-16", version: 1, owner: "eer" }
  ],
  types: [
    { code: "CIN", label: "Carte d'identité nationale", family: "Identité", level: "PERSON", sens: "STANDARD", version: "3", status: "Publié", owner: "agence", av: true, ocr: true, prefill: true, retention: "10 ans après fin de relation" },
    { code: "PASSPORT", label: "Passeport", family: "Identité", level: "PERSON", sens: "STANDARD", version: "2", status: "Publié", owner: "agence", av: true, ocr: true, prefill: true, retention: "10 ans après fin de relation" },
    { code: "PAYSLIP", label: "Bulletin de paie", family: "Revenus", level: "PERSON", sens: "SENSITIVE", version: "4", status: "Publié", owner: "credit", av: true, ocr: true, prefill: false, retention: "5 ans après dépôt" },
    { code: "ACCOUNT_STATEMENT", label: "Relevé de compte", family: "Comptes", level: "ACCOUNT", sens: "STANDARD", version: "2", status: "Publié", owner: "agence", av: true, ocr: false, prefill: false, retention: "10 ans après dépôt" },
    { code: "LOAN_CONTRACT", label: "Contrat de prêt", family: "Crédit", level: "ACCOUNT", sens: "SENSITIVE", version: "1", status: "En revue", owner: "credit", av: true, ocr: true, prefill: false, retention: "10 ans après clôture du dossier" },
    { code: "PROPERTY_TITLE", label: "Certificat de propriété", family: "Garanties", level: "CUSTOMER", sens: "STANDARD", version: "2", status: "Publié", owner: "juridique", av: true, ocr: true, prefill: false, retention: "10 ans après clôture du dossier" },
    { code: "STATUTES", label: "Statuts de société", family: "Entreprise", level: "PERSON", sens: "STANDARD", version: "1", status: "Publié", owner: "agence", av: true, ocr: true, prefill: false, retention: "10 ans après fin de relation" },
    { code: "INSURANCE", label: "Attestation d'assurance", family: "Garanties", level: "PERSON", sens: "STANDARD", version: "1", status: "Brouillon", owner: "credit", av: false, ocr: false, prefill: false, retention: "à définir" }
  ],
  domains: [
    { code: "agence", label: "Agence" }, { code: "credit", label: "Crédit" }, { code: "eer", label: "Entrée en relation" },
    { code: "private-banking", label: "Banque privée" }, { code: "juridique", label: "Juridique" }
  ],
  ops: ["DEPOSIT", "READ", "REUSE", "CHANGE_STATUS", "CORRECT_ANCHOR", "SET_VIP", "MANAGE_RELATIONS"],
  opLabels: { DEPOSIT: "Déposer", READ: "Lire", REUSE: "Réutiliser", CHANGE_STATUS: "Statut", CORRECT_ANCHOR: "Rattachement", SET_VIP: "VIP", MANAGE_RELATIONS: "Relations" },
  caps: {
    "agence|CIN": { DEPOSIT: "UNVERIFIED", READ: "on", REUSE: "on" },
    "agence|PASSPORT": { DEPOSIT: "UNVERIFIED", READ: "on" },
    "agence|ACCOUNT_STATEMENT": { DEPOSIT: "UNVERIFIED", READ: "on", CORRECT_ANCHOR: "on" },
    "credit|CIN": { DEPOSIT: "VERIFIED", READ: "on", REUSE: "on", CHANGE_STATUS: "on" },
    "credit|PAYSLIP": { DEPOSIT: "VERIFIED", READ: "on", CHANGE_STATUS: "on" },
    "credit|LOAN_CONTRACT": { DEPOSIT: "VERIFIED", READ: "on" },
    "eer|CIN": { DEPOSIT: "UNVERIFIED", READ: "on", REUSE: "on" },
    "private-banking|CIN": { READ: "on", SET_VIP: "on" },
    "private-banking|ACCOUNT_STATEMENT": { READ: "on", SET_VIP: "on" },
    "juridique|PROPERTY_TITLE": { DEPOSIT: "VERIFIED", READ: "on", MANAGE_RELATIONS: "on" }
  },
  reviews: [
    { type: "LOAN_CONTRACT", version: "1", author: "M. Idrissi (Crédit)", at: "2026-12-16", change: "Nouveau type", checks: "3 / 3" },
    { type: "CIN", version: "4", author: "S. Benali (Agence)", at: "2026-12-17", change: "Rubrique « lieu de naissance » ajoutée", checks: "3 / 3" },
    { type: "PAYSLIP", version: "5", author: "M. Idrissi (Crédit)", at: "2026-12-17", change: "Conservation 5 → 7 ans", checks: "2 / 3" }
  ],
  reqSets: [
    { code: "CREDIT_IMMO", label: "Crédit immobilier", domain: "credit", version: "3", items: [["Pièce d'identité", "CIN ou passeport, en cours de validité", "Vérifiée"], ["Justificatif de revenus", "3 bulletins de paie de moins de 3 mois", "Vérifiée"], ["Relevés de compte", "3 derniers mois", "Déclarée"], ["Garantie", "Certificat de propriété", "Vérifiée"]] },
    { code: "EER_PARTICULIER", label: "Entrée en relation — particulier", domain: "eer", version: "2", items: [["Pièce d'identité", "CIN ou passeport", "Vérifiée"], ["Justificatif d'adresse", "Moins de 3 mois", "Déclarée"]] },
    { code: "KYC_ENTREPRISE", label: "Connaissance client — entreprise", domain: "agence", version: "1", items: [["Statuts", "Dernière version", "Vérifiée"], ["Registre de commerce", "Moins de 3 mois", "Vérifiée"], ["Pièce d'identité du gérant", "CIN ou passeport", "Vérifiée"]] }
  ],
  terms: [
    { code: "documentNumber", label: "Numéro de document", kind: "Texte", used: 5, owner: "Gouvernance des données" },
    { code: "issueDate", label: "Date de délivrance", kind: "Date", used: 7, owner: "Gouvernance des données" },
    { code: "expiryDate", label: "Date d'expiration", kind: "Date", used: 4, owner: "Gouvernance des données" },
    { code: "period", label: "Période", kind: "Mois", used: 3, owner: "Gouvernance des données" },
    { code: "grossSalary", label: "Salaire brut", kind: "Montant", used: 1, owner: "Crédit", sensitive: true },
    { code: "landTitle", label: "Titre foncier", kind: "Texte", used: 2, owner: "Juridique" },
    { code: "country", label: "Pays", kind: "Liste ISO", used: 5, owner: "Gouvernance des données" }
  ],
  reuses: [
    { id: "U-31", doc: "D-01", target: "EER-2026-0450", by: "eer", purpose: "Ouverture de compte", state: "GRANTED", at: "2026-12-12" },
    { id: "U-32", doc: "D-02", target: "EER-2026-0477", by: "agence", purpose: "Ouverture de compte", state: "REFUSED", at: "2026-12-17", why: "Pièce sensible : le parcours Agence n'a pas le droit de la réutiliser" },
    { id: "U-33", doc: "D-06", target: "CR-2026-0042", by: "credit", purpose: "Octroi de crédit", state: "USED", at: "2026-12-02" },
    { id: "U-34", doc: "D-07", target: "CR-2026-0101", by: "credit", purpose: "Octroi de crédit", state: "REVOKED", at: "2026-11-20", why: "Statuts remplacés" }
  ],
  retention: [
    { doc: "Relevé de compte — mars 2015", type: "ACCOUNT_STATEMENT", end: "2025-03-31", state: "Éligible", why: "Fin de conservation dépassée" },
    { doc: "CIN — client clôturé C-031", type: "CIN", end: "2026-01-15", state: "Bloquée", why: "Séquestre LH-2026-04 (contentieux)" },
    { doc: "Bulletin de paie — 2020", type: "PAYSLIP", end: "2025-06-30", state: "Bloquée", why: "Réutilisé dans CR-2025-0882, ouvert" },
    { doc: "Passeport — client C-044", type: "PASSPORT", end: "2026-10-02", state: "Détruite", why: "Preuve PR-2026-118 du 03/12/2026" }
  ],
  audit: [
    { at: "17/12/2026 18:42", app: "Sijil web", domain: "agence", user: "s.benali", op: "READ", target: "D-03", decision: "ALLOWED", purpose: "—" },
    { at: "17/12/2026 18:40", app: "Application Crédit", domain: "credit", user: "m.idrissi", op: "READ", target: "D-02", decision: "ALLOWED", purpose: "—" },
    { at: "17/12/2026 18:31", app: "Sijil web", domain: "eer", user: "h.rami", op: "READ", target: "D-09", decision: "HIDDEN_VIP", purpose: "Ouverture de compte" },
    { at: "17/12/2026 18:20", app: "Sijil web", domain: "agence", user: "a.kettani", op: "READ", target: "D-10", decision: "BREAK_GLASS", purpose: "Réclamation client urgente" },
    { at: "17/12/2026 17:58", app: "Sijil web", domain: "agence", user: "h.rami", op: "REUSE", target: "D-02", decision: "DENIED_CAPABILITY", purpose: "Ouverture de compte" },
    { at: "17/12/2026 17:41", app: "Application Crédit", domain: "credit", user: "m.idrissi", op: "CHANGE_STATUS", target: "D-01", decision: "ALLOWED", purpose: "—" }
  ]
};
D.labelOf = id => (D.parties[id] ? D.parties[id].name : id);
D.typeOf = code => D.types.find(t => t.code === code) || { label: code, code };
D.doc = id => D.docs.find(d => d.id === id);
D.folder = id => D.folders.find(f => f.id === id);
D.domainLabel = c => (D.domains.find(d => d.code === c) || { label: c }).label;
