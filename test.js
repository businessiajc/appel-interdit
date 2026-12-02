"use strict";
const assert = require("assert");
const R = require("./regles.js");

const base = { date: "2026-12-01", heure: "11:00", pro: "Acme", objet: "autre", contrat: "non", accord: "oui", rappel: "non", rdv: "non" };
const v = (c, j) => R.analyser(Object.assign({}, base, c), j);
let n = 0;
function t(nom, f) { f(); n++; }

t("accord en semaine", () => assert.strictEqual(v({}).verdict, "rien"));
t("sans accord", () => assert.strictEqual(v({ accord: "non" }).verdict, "interdit"));
t("accord retiré", () => assert.strictEqual(v({ accord: "retire" }).verdict, "interdit"));
t("accord périmé", () => assert.strictEqual(v({ accord: "perime" }).verdict, "interdit"));
t("doute", () => assert.strictEqual(v({ accord: "doute" }).verdict, "a_verifier"));
t("travaux malgré accord", () => assert.strictEqual(v({ objet: "travaux" }).verdict, "interdit"));
t("travaux contrat en cours", () => assert.strictEqual(v({ objet: "travaux", contrat: "oui", accord: "non" }).verdict, "rien"));
t("travaux rappel demandé", () => assert.strictEqual(v({ objet: "travaux", rappel: "oui", accord: "non" }).verdict, "rien"));
t("rappel ne vaut que pour les travaux", () => assert.strictEqual(v({ accord: "non", rappel: "oui" }).verdict, "interdit"));
t("presse sans accord", () => assert.strictEqual(v({ objet: "presse", accord: "non" }).verdict, "rien"));
t("presse un samedi", () => assert.strictEqual(v({ objet: "presse", date: "2026-12-05" }).verdict, "interdit"));
t("contrat un dimanche", () => assert.strictEqual(v({ contrat: "oui", date: "2026-12-06" }).verdict, "interdit"));
t("samedi avec rendez-vous", () => assert.strictEqual(v({ date: "2026-12-05", rdv: "oui" }).verdict, "rien"));
t("rendez-vous ne remplace pas l'accord", () => assert.strictEqual(v({ date: "2026-12-05", rdv: "oui", accord: "non" }).verdict, "interdit"));
t("bornes horaires", () => {
  for (const h of ["10:00", "13:00", "14:00", "20:00"]) assert.strictEqual(R.horsCreneau("2026-12-01", h), null, h);
  for (const h of ["09:59", "13:01", "13:59", "20:01", "00:00"]) assert.ok(R.horsCreneau("2026-12-01", h), h);
});
t("fériés 2027", () => {
  const f = R.feries(2027);
  for (const d of ["2027-01-01", "2027-03-29", "2027-05-01", "2027-05-06", "2027-05-08", "2027-05-17", "2027-07-14", "2027-08-15", "2027-11-01", "2027-11-11", "2027-12-25"]) assert.ok(f[d], d);
  assert.strictEqual(Object.keys(f).length, 11);
});
t("Pâques connues", () => { assert.ok(R.feries(2026)["2026-04-06"]); assert.ok(R.feries(2028)["2028-04-17"]); });
t("11 novembre", () => assert.strictEqual(v({ date: "2026-11-11" }).verdict, "interdit"));
t("avant la réforme", () => assert.strictEqual(v({ date: "2026-08-10" }).verdict, "hors_champ"));
t("incomplet", () => { assert.strictEqual(v({ date: "" }).verdict, "incomplet"); assert.strictEqual(v({ heure: "25:00" }).verdict, "incomplet"); assert.strictEqual(v({ date: "2026-02-31" }).verdict, "incomplet"); });

const appel = (date, pro) => Object.assign({}, base, { date, pro: pro || "Acme" });
const quatre = ["2026-11-02", "2026-11-10", "2026-11-16", "2026-11-24"].map(d => appel(d));
t("cinquième appel en 30 jours", () => assert.strictEqual(v({ date: "2026-12-01" }, quatre).verdict, "interdit"));
t("quatrième appel", () => assert.strictEqual(v({ date: "2026-12-01" }, quatre.slice(1)).verdict, "rien"));
t("fenêtre : 31e jour exclu", () => assert.strictEqual(v({ date: "2026-12-02" }, quatre).verdict, "rien"));
t("autre professionnel", () => assert.strictEqual(v({ pro: "Bidule" }, quatre).verdict, "rien"));
t("nom écrit autrement", () => assert.strictEqual(v({ pro: " ACMÉ " }, quatre).verdict, "interdit"));
t("appels postérieurs ignorés", () => assert.strictEqual(R.analyser(quatre[0], quatre.concat(appel("2026-12-01"))).verdict, "rien"));
t("sans nom, pas de comptage", () => assert.strictEqual(v({ pro: "" }, quatre.map(a => Object.assign({}, a, { pro: "" }))).verdict, "rien"));
t("signalement", () => {
  const s = R.signalement([appel("2026-12-01"), Object.assign(appel("2026-12-05"), { numero: "01 62 00 00 00" })]);
  assert.ok(s.includes("05/12/2026") && s.includes("D223-9") && s.includes("01 62 00 00 00") && !s.includes("01/12/2026"));
  assert.strictEqual(R.signalement([appel("2026-12-01")]), "");
});
t("objet inconnu : aucune accusation", () => assert.strictEqual(v({ objet: "inconnu", accord: "non", date: "2026-12-05" }).verdict, "a_verifier"));
t("appels avant la réforme non comptés", () => {
  const j = ["2026-07-20", "2026-07-24", "2026-07-28", "2026-07-30"].map(d => appel(d));
  assert.strictEqual(v({ date: "2026-08-12" }, j).verdict, "rien");
});
t("presse avec rendez-vous le samedi", () => assert.strictEqual(v({ objet: "presse", date: "2026-12-05", rdv: "oui" }).verdict, "a_verifier"));
t("travaux avec rendez-vous : jamais « permis »", () => assert.ok(!v({ objet: "travaux", date: "2026-12-05", rdv: "oui" }).notes.some(x => x.includes("permis"))));
t("signalement à la première personne, appels précédents cités", () => {
  const s = R.signalement(quatre.concat(appel("2026-12-01"), Object.assign(appel("2026-12-02", "Zed"), { accord: "non" })));
  assert.ok(s.includes("Je n'avais pas donné mon accord") && !/[Vv]ous n'aviez|votre accord/.test(s), s);
  assert.ok(s.includes("02/11/2026 à 11 h 00, 10/11/2026"), s);
});
console.log(n + " tests réussis");
