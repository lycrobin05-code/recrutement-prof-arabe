/* Candidature professeur(e) → CRM Baynah et webhook Make 10010613 (→ Airtable Prof arabe Hommes / Femmes),
   puis redirection vers la page de remerciement systeme.io, seule page qui envoie le Lead au pixel. */
(function () {
  var WEBHOOK_URL = "https://hook.eu2.make.com/me45w2k7bobtmpdq2pmpbfhwixvd6bus";
  var CRM_URL = "https://crm-baynah.vercel.app/api/entrees?source=candidature&type=prof";
  var MERCI_URL = "https://alalumiereducoran.systeme.io/31c849c8";
  var DISQUALIF_URL = "non-retenu.html";

  var form = document.getElementById("form-prof");
  if (!form) return;

  var submitBtn = document.getElementById("submit-btn");
  var errorBox = document.getElementById("form-error");
  var tous = function (sel) { return Array.prototype.slice.call(form.querySelectorAll(sel)); };
  var choix = function (name) {
    var r = form.querySelector('input[name="' + name + '"]:checked');
    return r ? r.value : "";
  };
  var suivre = function (evt, data) { if (typeof fbq !== "undefined") fbq("trackCustom", evt, data); };

  var genreSuivi = false;
  tous('input[name="genre"]').forEach(function (r) {
    r.addEventListener("change", function () {
      if (genreSuivi) return;
      genreSuivi = true;
      suivre("GenreChoisi", { genre: r.value });
    });
  });

  // « Tous les jours » exclut les jours cochés un par un
  var dayBoxes = tous('input[name="jours"]');
  var joursErreur = document.getElementById("jours-error");
  dayBoxes.forEach(function (b) { b.addEventListener("change", function () { if (b.checked) joursErreur.hidden = true; }); });
  dayBoxes.forEach(function (box) {
    box.addEventListener("change", function () {
      if (!box.checked) return;
      var isAll = box.value === "Tous les jours";
      dayBoxes.forEach(function (other) {
        if (other === box) return;
        if (isAll || other.value === "Tous les jours") other.checked = false;
      });
    });
  });

  // Une réponse marquée data-refus écarte le candidat : rien n'est envoyé et il ne voit jamais le WhatsApp.
  function pageRefus(motif) { return DISQUALIF_URL + "?motif=" + encodeURIComponent(motif); }
  tous("input[data-refus]").forEach(function (r) {
    r.addEventListener("change", function () {
      if (!r.checked) return;
      suivre("CandidatDisqualifie", { motif: r.name });
      // Laisse au pixel le temps de partir avant de quitter la page.
      setTimeout(function () { if (r.checked) location.href = pageRefus(r.name); }, 300);
    });
  });

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
    errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    errorBox.hidden = true;

    // anti-bot : champ caché qui doit rester vide
    if (form.website && form.website.value) return;

    var refus = form.querySelector("input[data-refus]:checked");
    if (refus) { location.href = pageRefus(refus.name); return; }
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (!dayBoxes.some(function (b) { return b.checked; })) {
      joursErreur.hidden = false;
      document.getElementById("f-jours").scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    var v = function (name) { return (form[name].value || "").trim(); };

    // Numéro WhatsApp au format international (+213…) via le sélecteur d'indicatif
    var whatsapp = v("whatsapp");
    if (window.itiPhone) {
      if (!window.itiPhone.isValidNumber()) {
        showError("Ce numéro ne semble pas valide pour le pays choisi. Vérifie l'indicatif et le numéro.");
        form.whatsapp.focus();
        return;
      }
      whatsapp = window.itiPhone.getNumber();
    }

    // Make et Airtable attendent toujours les mêmes noms et formats, même pour une question retirée ou fusionnée.
    var payload = {
      genre: choix("genre"),
      prenom: v("prenom"),
      nom: v("nom"),
      whatsapp: whatsapp,
      video_vue: choix("video_vue") === "Oui",
      temps_plein: false, // question retirée du formulaire : jamais « accepté » à la place du candidat
      francais: choix("francais") === "Oui",
      methode_lecture: v("methode_lecture"),
      approche_comprehension: "", // question retirée dans le CRM
      activite_principale: choix("activite_principale"),
      heures_semaine: v("heures_semaine"),
      jours: dayBoxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; }),
      tarif_horaire: v("tarif_horaire"),
      webcam: choix("webcam"),
      connexion: choix("webcam"), // la même question couvre la webcam et la connexion
      infos: v("infos"),
      etape_vocal: form.etape_vocal.checked,
      source_url: location.href
    };

    submitBtn.disabled = true;
    submitBtn.textContent = "Envoi en cours…";

    var crm = fetch(CRM_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(payload),
      keepalive: true
    }).then(function (r) { return r.ok; }, function () { return false; });

    fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      location.href = MERCI_URL;
    }).catch(function () {
      return Promise.race([crm, new Promise(function (ok) { setTimeout(function () { ok(false); }, 10000); })]).then(function (recu) {
        if (!recu) throw new Error("CRM");
        location.href = MERCI_URL;
      });
    }).catch(function () {
      submitBtn.disabled = false;
      submitBtn.textContent = "Passer à l'étape suivante";
      showError("Oups, un souci à l'envoi. Vérifie ta connexion et réessaie dans un instant.");
    });
  });
})();
