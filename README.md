# IronPace — PWA Musculation & Course à pied (V1)

Application web personnelle (PWA) **100 % gratuite**, **mode sombre**, **stockage local hors ligne (IndexedDB)**, développée en HTML/CSS/JS modulaire (ES Modules) sans étape de build complexe.

---

## Arborescence

```
GYM/
├── index.html                  # Shell HTML + balises PWA iOS + Chart.js
├── manifest.webmanifest        # Configuration PWA (standalone, thème sombre)
├── sw.js                       # Service Worker (mode hors ligne + cache Chart.js)
├── assets/
│   ├── icon.svg                # Icône vectorielle
│   ├── icon-192.png            # Icône PWA 192×192
│   ├── icon-512.png            # Icône PWA 512×512
│   └── apple-touch-icon.png    # Icône iPhone 180×180 ("Sur l'écran d'accueil")
├── css/
│   └── styles.css              # Design sombre mobile-first (safe-area iPhone)
└── js/
    ├── app.js                  # Point d'entrée, navigation, cycle de vie & sync minuteur
    ├── db.js                   # Couche d'abstraction IndexedDB (prête à migrer)
    ├── seed.js                 # Catalogue pré-rempli modifiable, tags, groupes musculaires
    ├── calc.js                 # Calculs purs : 1RM Epley, volume, allure, PR, filtres
    ├── timer.js                # Minuteur basé sur `endTime` + Web Audio API
    ├── export.js               # Export / Import JSON + Export CSV (Excel UTF-8)
    └── ui/
        ├── icons.js            # Icônes SVG inline + escapeHtml
        ├── toast.js            # Toasts et modales
        ├── timerBar.js         # Barre flottante du minuteur de repos
        ├── workoutView.js      # Saisie rapide Muscu / Course + journal du jour
        ├── prView.js           # Mur de PR (auto + manuels historiques)
        ├── statsView.js        # Évolution Chart.js + filtres
        └── settingsView.js     # Catalogue CRUD, tags, préférences, sauvegardes
```

---

## 1. Tester en local sur Windows 11

> **Important :** les ES Modules (`<script type="module">`) et le Service Worker ne fonctionnent **pas** en double-cliquant sur `index.html` (`file://`). Il faut passer par un mini-serveur local.

1. Ouvre un terminal PowerShell dans le dossier `GYM`.
2. Lance :
   ```powershell
   python -m http.server 8000
   ```
   *(ou si `python` n'est pas trouvé, essaie `py -m http.server 8000`)*
3. Ouvre **http://localhost:8000** dans Chrome ou Edge.
4. Appuie sur `F12` → icône mobile (iPhone 14/15) pour tester l'ergonomie tactile.

---

## 2. Mettre en ligne gratuitement (GitHub Pages — 5 min)

1. Crée un compte gratuit sur [GitHub](https://github.com) et un nouveau dépôt public (ex: `ironpace`).
2. Envoie tous les fichiers de ce dossier à la racine du dépôt.
3. Va dans **Settings → Pages**.
4. Sous **Build and deployment**, choisis `Deploy from a branch` → branche `main` → dossier `/ (root)` → **Save**.
5. Après 1 minute, ton app est en ligne à l'adresse :
   `https://<ton-pseudo>.github.io/ironpace/`

Tu peux partager ce lien librement : **chacun a sa propre base locale privée sur son téléphone**.

*(Alternative tout aussi simple et gratuite : Cloudflare Pages ou Vercel.)*

---

## 3. Installer sur iPhone (Safari)

1. Ouvre ton lien `https://...` dans **Safari** (pas Chrome).
2. Appuie sur le bouton **Partager** (carré avec flèche vers le haut).
3. Choisis **« Sur l'écran d'accueil »** → **Ajouter**.
4. Ouvre l'icône **IronPace** depuis ton écran d'accueil (une première fois avec internet pour mettre en cache Chart.js et l'app).

### Checklist de vérification concrète
- [ ] **Muscu** : valider une série (`80 kg × 8`, RIR `2`) → le 1RM Epley (`101.3 kg`) et le volume (`640 kg`) s'affichent correctement.
- [ ] **Minuteur automatique** : dès la validation d'une série, la barre flottante démarre avec le temps de repos de l'exercice. Teste `-15s`, `Pause`, `+15s`, `Skip`.
- [ ] **Résistance à la veille iOS** : lance un repos de 1 min, verrouille l'iPhone 20 s puis rouvre l'app → le chrono retombe exactement sur la bonne seconde.
- [ ] **Alerte sonore** : dans *Réglages → Tester le bip sonore* (vérifie que le bouton silencieux latéral de l'iPhone est désactivé).
- [ ] **Course** : saisir `5.5` km et `32:45` → allure moyenne `5:57 /km`.
- [ ] **Mur de PR** : les records auto apparaissent, et tu peux ajouter/modifier/supprimer un record manuel.
- [ ] **Évolution (Chart.js)** : la courbe s'affiche et se met à jour avec les filtres (Exercice, RIR/RPE, Feeling).
- [ ] **Hors ligne** : active le mode avion, ferme et rouvre l'icône IronPace → tout fonctionne (y compris les graphiques).
- [ ] **Sauvegarde JSON** : *Réglages → Exporter JSON* → enregistre dans **Fichiers / iCloud Drive**, puis teste *Importer JSON* (mode *Fusionner*).

---

## Idées prêtes pour la V1.1 / V2 (sans casser la V1)
- **Séances (templates Push/Pull/Legs)** : ajouter un store `templates` en `DB_VERSION = 2` dans `js/db.js`.
- **Muscles inexploités de la semaine** : la fonction `getWeeklyMuscleCoverage()` est déjà prête dans `js/calc.js`.
- **Fatigue par muscle** : utiliser `primaryMuscles` / `secondaryMuscles` + `rir` + décroissance sur 7 jours.
- **Export Strava** : génération de fichiers `.tcx`/`.gpx` sans serveur.
