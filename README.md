# Hannibal – plateforme d'orientation des porteurs de projet (Mahdia)

<img src="public/icons/icon-192.png" alt="Logo Hannibal : cuirasse punique de Ksour Essaf" width="96">

**Démo en ligne (partie publique) :** https://raw.githack.com/ingmohamedaminebouzidi-bit/hannibal/main/demo/index.html (GitHub Pages, une fois activé : https://ingmohamedaminebouzidi-bit.github.io/hannibal/) — code QR : [`docs/qr/qr-hannibal-affiche.png`](docs/qr/qr-hannibal-affiche.png)

Première version (questionnaire, base de connaissances, espace d'administration) de la
plateforme décrite dans le cahier des charges « Plateforme d'orientation des porteurs de
projet (Mahdia) ».

La plateforme **oriente uniquement** : elle ne reçoit ni ne traite aucun dossier. Le porteur
répond à un questionnaire anonyme et obtient une **feuille de route** : 2 ou 3 programmes
recommandés, l'organisme à contacter, les documents à préparer et la prochaine étape.

> **Données d'exemple.** Tous les montants, durées, conditions et documents viennent de la
> présentation « الأيام المحلية لدفع التنمية والاستثمار » (délégation de Ksour Essaf) et sont
> marqués « à vérifier ». Aucun contact officiel n'est saisi : chaque organisme saisit le sien
> depuis l'espace d'administration. Voir « Ce qui reste à faire » en fin de document.

---

## 1. Installation

Prérequis : **Node.js 20 ou plus récent**. Aucune dépendance à installer : pas de `npm install`,
pas d'étape de compilation.

```bash
git clone <dépôt> orientation-mahdia
cd orientation-mahdia
npm test            # facultatif : 17 tests (moteur d'orientation et API)
```

## 2. Lancement

```bash
npm start                          # http://localhost:3000
ADMIN_PASSWORD='un-mot-de-passe' npm start   # choisir le mot de passe du premier compte
npm run dev                        # redémarre à chaque modification du serveur
```

- Site public : `http://localhost:3000/`
- Administration : `http://localhost:3000/admin/`

Au **premier lancement**, la base `data/db.json` est créée à partir des fichiers `seed/`,
puis un compte `admin` est créé. Son mot de passe vient de `ADMIN_PASSWORD`, sinon il est
généré et **affiché une seule fois dans la console** : changez-le ensuite dans
« Mon compte ».

Variables d'environnement :

| Variable | Rôle | Défaut |
|---|---|---|
| `PORT` | port d'écoute | `3000` |
| `HOST` | adresse d'écoute | `0.0.0.0` |
| `DATA_DIR` | dossier de la base JSON | `./data` |
| `ADMIN_PASSWORD` | mot de passe du compte `admin` créé au premier lancement | généré |
| `SECURE_COOKIES` | `1` pour ajouter `Secure` au cookie de session (obligatoire derrière HTTPS) | désactivé |

### Mise en production

- Placer le serveur derrière un proxy HTTPS (nginx, Caddy…) avec `SECURE_COOKIES=1`.
  Le HTTPS est aussi indispensable pour que l'application soit installable (PWA).
- Sauvegarder régulièrement `data/db.json` (contenu, comptes, historique, statistiques).
  L'administrateur peut aussi exporter le contenu en JSON depuis le tableau de bord.
- Les sessions sont gardées en mémoire : un redémarrage déconnecte les agents (sans perte de données).
- Après un déploiement de fichiers statiques, incrémenter `CACHE_VERSION` dans `public/sw.js`.

## 3. Structure du code

```
orientation-mahdia/
├── seed/                    Données d'exemple (une collection par fichier, éditables à la main)
│   ├── questions.json       Questionnaire (questions, réponses possibles, affichage conditionnel)
│   ├── steps.json           Les 7 étapes du parcours
│   ├── organisms.json       Fiches organismes
│   ├── programs.json        Fiches programmes (formations, bourses, financements, primes)
│   ├── rules.json           Règles d'orientation
│   ├── references.json      Pages de référence (secteurs prioritaires, zones, barèmes)
│   └── settings.json        Paramètres (2 à 3 programmes, programmes par défaut, avertissement…)
├── server/
│   ├── index.js             Point d'entrée (npm start)
│   ├── app.js               Routeur HTTP, API publique, authentification, API d'administration
│   ├── content.js           Droits des rôles, application et validation des changements, revues, statistiques
│   ├── store.js             Stockage dans data/db.json (écriture atomique)
│   ├── auth.js              Mots de passe (scrypt), sessions, limitation des tentatives
│   └── static.js            Fichiers statiques (ETag, gzip)
├── public/                  Tout ce qui est servi au navigateur (sans compilation)
│   ├── index.html           Site public (application à page unique, navigation #/…)
│   ├── js/app.js            Vues publiques : accueil, questionnaire, feuille de route, parcours, catalogue, fiches
│   ├── js/engine.js         Moteur d'orientation (partagé navigateur / serveur / tests)
│   ├── js/schema.js         Schéma du contenu : génère les formulaires et valide les données
│   ├── js/i18n.js           Textes de l'interface publique (français / arabe)
│   ├── js/ui.js             Création d'éléments, icônes, mise en forme
│   ├── css/app.css          Styles (mobile d'abord, RTL, contraste élevé, impression)
│   ├── sw.js                Service worker (hors ligne)
│   ├── manifest.webmanifest Manifeste PWA (installation)
│   ├── icons/               Icônes (SVG + PNG)
│   └── admin/               Espace d'administration (index.html, admin.js, admin.css)
├── scripts/
│   ├── seed.js              Recharger seed/ dans la base
│   ├── check-data.js        Vérifier seed/ (ou la base) sans lancer le serveur
│   └── make-icons.js        Regénérer les icônes PNG (facultatif, nécessite Playwright)
└── test/                    Tests (node --test)
```

### Principes

- **Orientation hors ligne.** Le navigateur télécharge tout le contenu publié
  (`GET /api/content`, environ 15 Ko compressés) et calcule la feuille de route lui-même avec
  `engine.js`. Les réponses et la feuille de route restent sur le téléphone (`localStorage`) :
  aucun compte, aucune donnée personnelle envoyée. Un lien partageable encode seulement les
  codes des réponses.
- **Statistiques anonymes.** À la fin du questionnaire, le navigateur envoie les codes des
  réponses et les programmes proposés. Le serveur n'incrémente que des compteurs : aucune
  réponse individuelle n'est conservée.
- **Un seul schéma.** `public/js/schema.js` décrit chaque collection. L'administration génère
  ses formulaires à partir de ce schéma, et le serveur l'utilise pour valider. Ajouter un champ
  au schéma suffit pour qu'il apparaisse dans les formulaires.
- **Cohérence garantie.** Avant chaque publication, le serveur applique le changement à une
  copie du contenu et valide tout : références entre fiches, codes de réponses cités par les
  règles, 7 étapes, etc. Un changement qui casserait le contenu est refusé avec la liste des
  problèmes.
- **Sécurité.** CSP stricte (aucun script en ligne), cookie `HttpOnly` + `SameSite=Strict`,
  JSON obligatoire sur les requêtes qui modifient (protection CSRF), mots de passe scrypt,
  limitation des tentatives de connexion. Le contenu saisi n'est jamais interprété comme du HTML.

### Rôles et validation

| Rôle | Peut |
|---|---|
| Administrateur général | tout modifier ; publier directement ou valider/refuser les propositions ; gérer les comptes ; exporter |
| Éditeur d'un organisme | proposer des modifications de **sa** fiche organisme et des fiches programmes de **son** organisme (création, modification, suppression) ; consulter les règles, étapes, questions et paramètres sans les modifier |

Chaque modification devient un **changement** (`en attente`, `publié`, `refusé`, `retiré`).
L'administrateur voit les différences champ par champ avant de valider. Chaque publication
est ajoutée à l'**historique** (avant / après, auteur, validateur) ; depuis l'historique, on peut
pré-remplir le formulaire avec une ancienne version pour la restaurer.

**Rappel de revue** : chaque fiche a une source, une date de vérification, un état
(`à vérifier` / `vérifiée`) et une période de revue (180 jours par défaut). Le tableau de bord
liste les fiches jamais vérifiées, en retard, ou à revoir dans les 30 jours. Le bouton
« Marquer comme vérifiée aujourd'hui » met à jour la date et l'état.

## 4. Modifier les fiches et les règles

### Depuis l'administration (recommandé, sans programmer)

1. Se connecter sur `/admin/`.
2. **Programmes** / **Organismes** / **Pages de référence** : chaque fiche a ses textes en
   français et en arabe, côte à côte.
3. **Règles d'orientation** : une règle se lit « si toutes ces conditions sont vraies, alors
   recommander ces programmes (dans l'ordre) ». Chaque condition se compose d'une question,
   d'un opérateur (`est l'un de`, `n'est aucun de`, `comprend tous`) et de réponses à cocher.
   Une priorité plus haute passe en premier.
4. **Tester les règles** : répondre comme un porteur de projet et voir aussitôt la feuille de
   route obtenue et les règles appliquées.
5. **Paramètres** : nombre minimum et maximum de programmes (2 et 3), programmes et organisme
   par défaut, texte d'avertissement, période de revue.

### Comment la feuille de route est calculée (`public/js/engine.js`)

1. On garde les règles actives dont **toutes** les conditions sont vraies, triées par priorité
   décroissante.
2. On parcourt leurs programmes dans l'ordre, sans doublon, en écartant un programme dont la
   **vérification d'éligibilité** (champ « Vérification indicative d'éligibilité » de la fiche)
   échoue nettement. On s'arrête au maximum (3).
3. S'il y a moins que le minimum (2), on complète avec les programmes par défaut.
4. Organisme à contacter : celui de la première règle qui en indique un, sinon celui du
   premier programme.
5. Documents : réunion des documents des programmes retenus, sans doublon.
6. Prochaine étape : celle de la première règle qui en indique une, sinon celle de l'étape du
   porteur.

Pour exprimer un « OU », on crée deux règles (exemple : `accord_prealable` et
`activite_moins_3_ans` dans `seed/rules.json`).

### Depuis les fichiers `seed/` (développeurs, avant la mise en service)

Les fichiers `seed/*.json` sont la source des données d'exemple. Les textes sont des objets
`{ "fr": "…", "ar": "…" }`. Une condition s'écrit :

```json
{ "question": "sector", "operator": "any", "values": ["agriculture_peche", "artisanat"] }
```

Exemple de programme (extrait) :

```json
{
  "id": "cree",
  "name": { "fr": "CREE – « Crée ton projet »", "ar": "CREE – «أبعث مشروعك»" },
  "organismId": "espace_initiative",
  "steps": ["2"],
  "duration": { "fr": "14 jours", "ar": "14 يوما" },
  "amount": { "fr": "Bourse forfaitaire de 200 DT (à vérifier)", "ar": "منحة جملية بـ 200 دينار (للتثبت)" },
  "documents": [],
  "eligibility": [{ "question": "idea_clear", "operator": "any", "values": ["yes"] }],
  "verification": { "source": "…", "date": null, "status": "a_verifier", "reviewEveryDays": 180 },
  "active": true
}
```

Après modification :

```bash
npm run check-data                       # vérifie les fichiers seed/ (références, codes, champs obligatoires)
npm run seed -- --force --keep-users     # recharge le contenu, garde comptes, historique et statistiques
npm run seed -- --force                  # repart de zéro (le compte admin sera recréé au lancement)
```

⚠️ `npm run seed -- --force` **remplace** le contenu modifié depuis l'administration. Une fois
la plateforme en service, faites les modifications depuis l'administration (elles sont
validées et historisées), ou partez d'un export JSON.

### Ajouter un champ ou une question

- **Un champ** (par exemple « date limite d'inscription ») : l'ajouter dans `COLLECTIONS` de
  `public/js/schema.js`, puis l'afficher dans la vue concernée de `public/js/app.js`.
- **Une question** : depuis l'administration (« Questionnaire »), ou dans `seed/questions.json`.
  Les codes des réponses (`value`) sont utilisés par les règles : le serveur refuse de supprimer
  un code encore cité par une règle ou une fiche.
- **Un texte de l'interface** : `public/js/i18n.js` (public) ou le dictionnaire `A` en tête de
  `public/admin/admin.js` (administration).

### Thème et logos

- Thème sombre défini par les variables CSS en tête de `public/css/app.css` (`--bg`, `--surface`, `--primary` = or du logo, `--on-primary` = texte posé sur l'or). Le mode « contraste élevé » et l'impression (fond blanc) ont leurs propres valeurs.
- Logo de l'application : `public/icons/logo-source.jpg` → `node scripts/make-icons.js` régénère les icônes.
- Filigrane : `public/icons/watermark.webp` (logo sur fond transparent, généré par `scripts/make-icons.js`), affiché à 10 % d'opacité (`.watermark img { opacity: .1 }` dans `app.css`) ; masqué en contraste élevé et à l'impression.
- Logo de l'État : déposer le fichier officiel (fourni ou autorisé par l'autorité compétente) dans `public/icons/logo-etat.png` (carré, fond transparent), puis cocher « Afficher le logo de l'État » dans **Administration → Paramètres**. Il s'affiche à gauche du logo Hannibal. Il n'apparaît jamais dans la démo statique (`npm run build:demo`), qui n'est pas un site officiel.

### Publication sur GitHub

- `.github/workflows/pages.yml` : à chaque push sur `main`, GitHub Actions vérifie les données (`check-data`), lance les tests, construit la démo statique et la publie sur **GitHub Pages** (`https://<compte>.github.io/hannibal/`).
- Activation (une seule fois) : dans le dépôt, **Settings → Pages → Source : GitHub Actions**.
- `demo/index.html` : copie de la démo versionnée dans le dépôt (servie par raw.githack.com). Après une modification : `npm run build:demo && cp dist/index.html demo/index.html`.
- La démo Pages ne contient que la partie publique. L'administration nécessite le serveur Node (`npm start`) sur un hébergement (VPS, Render, Railway…).

## 5. API

| Méthode | Chemin | Accès |
|---|---|---|
| GET | `/api/content` | public : contenu publié (ETag) |
| POST | `/api/stats` | public : compteurs anonymes |
| POST | `/api/auth/login`, `/api/auth/logout`, `/api/auth/password` · GET `/api/auth/me` | session |
| GET | `/api/admin/content`, `/api/admin/changes?status=pending\|all`, `/api/admin/history`, `/api/admin/reviews`, `/api/admin/stats` | connecté |
| POST | `/api/admin/changes` `{collection, action, entityId, data, note, publish}` | connecté (selon le rôle) |
| POST | `/api/admin/changes/:id/approve` · `/reject` | administrateur |
| POST | `/api/admin/changes/:id/withdraw` | auteur |
| GET/POST/PUT | `/api/admin/users`, `/api/admin/users/:id` · GET `/api/admin/export` | administrateur |

## 6. Accessibilité, langues, mobile

- Arabe (droite à gauche) et français, au choix sur chaque page (bouton en haut) ; le choix est
  mémorisé. Les styles utilisent des propriétés logiques (`margin-inline-start`…) pour le RTL.
- Taille du texte réglable (100 %, 115 %, 130 %) et contraste élevé (bouton « Aa »).
- Navigation au clavier, lien d'évitement, focus visible, libellés de formulaires, une
  question par écran avec `fieldset`/`legend`, cibles tactiles d'au moins 44 px.
- Mobile d'abord : barre de navigation en bas sur téléphone, pages légères, réponses gzip,
  fonctionnement hors ligne (service worker), installable (manifeste + icônes).
- Feuille de route imprimable (styles d'impression) et partageable (lien ou partage natif).

## 7. Ce qui reste à faire (cahier des charges, § 10 et 11)

- Faire vérifier par chaque organisme les montants, durées, conditions et documents, puis
  marquer les fiches « vérifiées ».
- Faire saisir les contacts officiels par chaque organisme (comptes éditeurs à créer).
- Récupérer le contenu des diapositives en image (avantages de l'ONA, programmes du ministère
  de l'Emploi).
- Lever l'ambiguïté « API » / « APII » de l'étape 5 (les fiches utilisent APII).
- Compléter la liste des délégations par zone de développement régional (la condition
  d'éligibilité de la prime de développement régional cite pour l'instant le groupe 2 :
  Chorbane, Ouled Chamekh, Souassi, Hebira).
- Conditions complètes pour les Tunisiens résidant à l'étranger.
- Préciser l'« Office de développement » cité à l'étape 7.
- Option non réalisée dans cette version : agenda des formations et événements.
- Pour un usage à plus grande échelle : remplacer `data/db.json` par une base de données
  (PostgreSQL ou SQLite) en réécrivant `server/store.js` ; le reste du code n'en dépend pas.
