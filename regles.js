/* Règles du démarchage téléphonique en France, version en vigueur depuis le 11/08/2026.
   Code de la consommation L223-1, L223-5, R223-1, R223-3, R223-4, D223-9 ; jours fériés : Code du travail L3133-1.
   Textes lus sur Légifrance le 02/12/2026. Licence MIT. */
(function (racine) {
  "use strict";
  var DEBUT = "2026-08-11";

  function versDate(s) { return new Date(s + "T00:00:00Z"); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function plus(d, n) { return new Date(d.getTime() + n * 86400000); }

  function paques(a) {
    var g = a % 19, c = Math.floor(a / 100), r = a % 100;
    var h = (19 * g + c - Math.floor(c / 4) - Math.floor((c - Math.floor((c + 8) / 25) + 1) / 3) + 15) % 30;
    var l = (32 + 2 * (c % 4) + 2 * Math.floor(r / 4) - h - (r % 4)) % 7;
    var m = Math.floor((g + 11 * h + 22 * l) / 451);
    var mois = Math.floor((h + l - 7 * m + 114) / 31);
    var jour = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(Date.UTC(a, mois - 1, jour));
  }

  function feries(a) {
    var p = paques(a), f = {};
    [["01-01", "1er janvier"], ["05-01", "1er mai"], ["05-08", "8 mai"], ["07-14", "14 juillet"],
     ["08-15", "Assomption"], ["11-01", "Toussaint"], ["11-11", "11 novembre"], ["12-25", "Noël"]]
      .forEach(function (x) { f[a + "-" + x[0]] = x[1]; });
    f[iso(plus(p, 1))] = "lundi de Pâques";
    f[iso(plus(p, 39))] = "Ascension";
    f[iso(plus(p, 50))] = "lundi de Pentecôte";
    return f;
  }

  /* Rend null si le créneau est autorisé, sinon la raison. Les bornes 13 h 00 et 20 h 00 sont comptées autorisées. */
  function horsCreneau(date, heure) {
    var d = versDate(date), j = d.getUTCDay();
    if (j === 0 || j === 6) return j === 0 ? "un dimanche" : "un samedi";
    var f = feries(d.getUTCFullYear())[date];
    if (f) return "un jour férié (" + f + ")";
    var m = /^(\d{1,2}):(\d{2})$/.exec(heure);
    var t = Number(m[1]) * 60 + Number(m[2]);
    if ((t >= 600 && t <= 780) || (t >= 840 && t <= 1200)) return null;
    return "à " + m[1] + " h " + m[2] + ", hors des plages 10 h à 13 h et 14 h à 20 h";
  }

  function cle(nom) {
    return String(nom || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function estRappelDemande(a) { return a.objet === "travaux" && a.contrat !== "oui" && a.rappel === "oui"; }

  /* Autres appels ou tentatives du même professionnel sur les 30 jours calendaires qui finissent le jour de l'appel. */
  function precedents(appel, journal) {
    var k = cle(appel.pro);
    if (!k) return [];
    var fin = versDate(appel.date), debut = plus(fin, -29);
    return (journal || []).filter(function (x) {
      if (x === appel || (appel.id && x.id === appel.id) || cle(x.pro) !== k || estRappelDemande(x) || x.date < DEBUT) return false;
      var d = versDate(x.date);
      return d >= debut && d <= fin && !(x.date === appel.date && x.heure > appel.heure);
    });
  }

  function valide(a) {
    return /^\d{4}-\d{2}-\d{2}$/.test(a.date || "") && !isNaN(versDate(a.date)) && iso(versDate(a.date)) === a.date &&
      /^([01]?\d|2[0-3]):[0-5]\d$/.test(a.heure || "");
  }

  /* appel : {date, heure, pro, objet: travaux|presse|autre|inconnu, contrat: oui|non, accord: oui|non|retire|perime|doute,
     rappel: oui|non, rdv: oui|non} */
  function analyser(appel, journal) {
    if (!valide(appel)) return { verdict: "incomplet", motifs: [], doutes: [], notes: ["Indiquez la date et l'heure de l'appel."] };
    if (appel.date < DEBUT) {
      return { verdict: "hors_champ", motifs: [], doutes: [],
        notes: ["Cet outil applique les règles en vigueur depuis le 11 août 2026. L'appel est antérieur."] };
    }
    var motifs = [], doutes = [], notes = [];
    function motif(texte, dit, article) { motifs.push({ texte: texte, dit: dit, article: article }); }

    if (estRappelDemande(appel)) {
      notes.push("Vous aviez demandé à être rappelé : pour des travaux, cet appel n'est pas traité comme du démarchage si le professionnel peut prouver votre demande, s'il a appelé dans les 5 jours ouvrables et s'il n'a parlé que de ce que vous aviez demandé (R223-4). Si l'une des trois conditions manque, répondez « non » à la question du rappel.");
      return { verdict: "rien", motifs: motifs, doutes: doutes, notes: notes };
    }

    if (appel.objet === "inconnu") {
      doutes.push("Sans savoir sur quoi portait l'appel, on ne peut pas dire que c'était du démarchage. Un numéro inconnu qui pousse à rappeler relève plutôt du spam vocal (33700). Si l'entreprise vous démarchait, cet appel compte comme tentative.");
      return { verdict: "a_verifier", motifs: motifs, doutes: doutes, notes: notes };
    }
    if (appel.contrat !== "oui") {
      if (appel.objet === "travaux") {
        motif("Démarchage pour des travaux, équipements ou prestations visant, dans un logement, des économies d'énergie, des énergies renouvelables ou l'adaptation à l'âge ou au handicap : interdit, même avec votre accord.", "démarchage pour des travaux, équipements ou prestations d'économies d'énergie, d'énergies renouvelables ou d'adaptation du logement, sans contrat en cours avec moi.", "L223-1");
      } else if (appel.objet !== "presse") {
        if (appel.accord === "non") motif("Vous n'aviez pas donné votre accord avant d'être appelé.", "je n'avais pas donné mon accord pour être démarché.", "L223-1");
        else if (appel.accord === "retire") motif("Vous aviez retiré votre accord avant cet appel.", "j'avais retiré mon accord avant cet appel.", "L223-1 et R223-3");
        else if (appel.accord === "perime") motif("Votre accord avait plus d'un an ou la période acceptée était finie.", "mon accord avait plus d'un an ou la période acceptée était finie.", "R223-1");
        else if (appel.accord === "doute") doutes.push("Vous ne savez pas si vous aviez accepté. C'est au professionnel de le prouver : demandez-lui la preuve, il doit la fournir gratuitement pendant 3 ans (R223-2).");
        else notes.push("Un accord n'est valable que s'il vient d'un geste clair de votre part, après information sur le professionnel, les produits, la durée et votre droit de retrait (R223-1). Vous pouvez en demander la preuve.");
      }
    } else {
      notes.push("Contrat en cours et appel en rapport avec lui : l'accord préalable n'est pas exigé (L223-1). Les jours, horaires et la fréquence restent encadrés.");
    }
    if (appel.objet === "presse" && appel.contrat !== "oui") {
      notes.push("Journaux et magazines : l'accord préalable n'est pas exigé (L223-5). Les jours, horaires et la fréquence restent encadrés.");
    }

    var creneau = horsCreneau(appel.date, appel.heure);
    var travauxInterdits = appel.objet === "travaux" && appel.contrat !== "oui";
    if (creneau) {
      if (appel.rdv !== "oui") motif("Appel passé " + creneau + ".", "appel passé " + creneau + ".", "D223-9");
      else if (appel.objet === "presse") doutes.push("Appel " + creneau + ", à un moment que vous aviez accepté. Pour la presse, nous n'avons pas trouvé de texte clair sur cette dérogation.");
      else if (!travauxInterdits) notes.push("Appel " + creneau + ", mais à la date et à l'heure précises que vous aviez acceptées : permis si le professionnel peut l'attester (L223-1).");
    }

    var prec = precedents(appel, journal), n = cle(appel.pro) ? prec.length + 1 : 0;
    if (n > 4) {
      var liste = prec.slice().sort(function (a, b) { return (a.date + a.heure).localeCompare(b.date + b.heure); })
        .map(function (x) { return dateFr(x.date) + " à " + x.heure.replace(":", " h "); }).join(", ");
      motif(n + " appels ou tentatives du même professionnel en 30 jours (4 au maximum). Vérifiez qu'il s'agit bien de la même entreprise.",
        n + " appels ou tentatives en 30 jours (4 au maximum), les précédents : " + liste + ".", "D223-9");
    } else if (n > 1) notes.push(n + " appels ou tentatives notés pour ce professionnel sur 30 jours (4 au maximum).");

    return { verdict: motifs.length ? "interdit" : (doutes.length ? "a_verifier" : "rien"), motifs: motifs, doutes: doutes, notes: notes };
  }

  function dateFr(s) { return s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4); }

  /* Texte factuel à coller dans un signalement. Ne contient que ce que l'utilisateur a saisi. */
  function signalement(journal) {
    var lignes = [], tries = (journal || []).slice().sort(function (a, b) { return (a.date + a.heure).localeCompare(b.date + b.heure); });
    tries.forEach(function (a) {
      var r = analyser(a, tries);
      if (r.verdict !== "interdit") return;
      lignes.push("- " + dateFr(a.date) + " à " + a.heure.replace(":", " h ") + ", " + (a.pro || "professionnel non identifié") +
        (a.numero ? " (numéro affiché : " + a.numero + ")" : "") + " : " +
        r.motifs.map(function (m) { return m.dit.charAt(0).toUpperCase() + m.dit.slice(1) + " (Code de la consommation, " + m.article + ")"; }).join(" "));
    });
    if (!lignes.length) return "";
    return "Bonjour,\nJe signale des appels de démarchage téléphonique qui me semblent contraires au Code de la consommation.\n\n" +
      lignes.join("\n") + "\n\nJe tiens à disposition le journal d'appels de mon téléphone.\nMerci.";
  }

  var api = { analyser: analyser, signalement: signalement, feries: feries, horsCreneau: horsCreneau, cle: cle };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else racine.Regles = api;
})(this);
