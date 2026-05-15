# Quiz VINCI Facilities

Mini-plateforme de quiz interactif type Kahoot. L'écran principal (PC / projecteur)
affiche les questions et le QR code de connexion ; les participants jouent depuis
leur téléphone après avoir scanné le QR code (ou entré le code PIN).

## Fonctionnalités

- Code PIN à 6 chiffres pour rejoindre la partie
- QR code généré automatiquement avec le lien mobile
- Pseudo des joueurs
- Minuteur de 30 s par question (configurable)
- Score basé sur la rapidité (plus on répond vite, plus on gagne de points)
- Classement intermédiaire entre chaque question + classement final
- 3 réponses par question (modifiable)
- Design clair et sobre, logo VINCI Facilities en pied de page

---

## 1. Préparer le quiz

Ouvrez `questions.json` et modifiez les questions. Le format :

```json
{
  "title": "Mon quiz",
  "timePerQuestion": 30,
  "questions": [
    {
      "question": "Texte de la question ?",
      "answers": ["Réponse A", "Réponse B", "Réponse C"],
      "correct": 1
    }
  ]
}
```

`correct` est l'index de la bonne réponse (0 = A, 1 = B, 2 = C).

> Pour remplacer le logo, déposez votre fichier SVG ou PNG dans
> `public/logo-vinci.svg` (ou ajustez la balise `<img>` dans `index.html` et
> `player.html`).

---

## 2. Tester en local sur votre PC

Prérequis : [Node.js](https://nodejs.org) version 18 ou plus.

```bash
cd vinci-quiz
npm install
npm start
```

Vous verrez :

```
✅ Quiz VINCI lancé sur http://localhost:3000
```

- Sur le PC qui anime : ouvrez `http://localhost:3000`
- Sur votre téléphone (sur le **même Wi-Fi**) : ouvrez `http://<IP-DU-PC>:3000/play`
  (pour trouver l'IP du PC : `ipconfig` sous Windows / `ifconfig` sous Mac).

Le QR code affiché à l'écran utilise l'URL `localhost`, qui ne marche pas
depuis un autre appareil — voir l'étape 3 pour rendre le QR utilisable
depuis n'importe quel téléphone.

---

## 3. Hébergement en ligne (recommandé pour un vrai usage)

Deux options gratuites et simples : **Render** ou **Railway**. La procédure
est quasi identique. Voici la version Render, pas-à-pas.

### A. Mettre le code sur GitHub

1. Créez un dépôt GitHub vide (ex. `vinci-quiz`).
2. Sur votre PC, dans le dossier du projet :
   ```bash
   git init
   git add .
   git commit -m "Quiz VINCI Facilities"
   git branch -M main
   git remote add origin https://github.com/<votre-compte>/vinci-quiz.git
   git push -u origin main
   ```

### B. Déployer sur Render (gratuit)

1. Allez sur https://render.com et créez un compte (login GitHub possible).
2. Cliquez **New → Web Service**, puis sélectionnez votre dépôt `vinci-quiz`.
3. Réglages :
   - **Environment** : Node
   - **Build Command** : `npm install`
   - **Start Command** : `npm start`
   - **Instance Type** : Free
4. Cliquez **Create Web Service**. Render compile et démarre l'app en 1-2 min.
5. À la fin, Render vous donne une URL publique du type
   `https://vinci-quiz.onrender.com`.

> Astuce : sur l'offre gratuite Render, le serveur s'endort après ~15 min sans
> trafic. Première requête après une pause = quelques secondes de chargement.
> Pour une présentation importante, ouvrez l'URL hôte 1 min avant.

### C. Alternative : Railway

1. https://railway.app → New Project → Deploy from GitHub Repo.
2. Railway détecte Node, lance `npm start` automatiquement.
3. Sous **Settings → Networking**, cliquez **Generate Domain** pour obtenir
   une URL publique.

---

## 4. Utiliser le QR code

Quand vous cliquez sur **Créer une partie** depuis l'écran hôte :

- L'application génère automatiquement un QR code pointant vers
  `https://votre-domaine/play?pin=123456`.
- Les participants n'ont qu'à scanner avec l'appareil photo de leur téléphone,
  saisir leur pseudo et c'est parti.

Si vous voulez un QR code "statique" à imprimer sur une affiche :

1. Notez l'URL fixe de votre site, par exemple `https://vinci-quiz.onrender.com/play`
2. Allez sur https://www.qrcode-monkey.com ou https://qr.io
3. Collez l'URL → téléchargez le QR en PNG haute résolution → imprimez.

> Les participants devront alors taper le PIN manuellement (le QR statique
> ne contient pas le PIN, contrairement à celui généré dans l'app).

---

## 5. Le jour du quiz — déroulé type

1. Ouvrez l'écran hôte sur le PC + projecteur (URL principale).
2. Cliquez **Créer une partie** → le PIN et le QR code s'affichent.
3. Les participants scannent / se connectent et entrent leur pseudo.
4. Quand tout le monde est connecté, cliquez **Démarrer le quiz**.
5. Pour chaque question : 30 s s'écoulent (ou cliquez **Terminer la question**
   pour passer en avance), puis affichez les résultats, puis **Question suivante**.
6. À la fin : podium final affiché à l'écran et à chaque joueur.

---

## 6. Personnalisation rapide

| Vous voulez...                            | Modifier                              |
|-------------------------------------------|---------------------------------------|
| Changer le timer global                   | `questions.json` → `timePerQuestion`  |
| Ajouter / modifier des questions          | `questions.json` → tableau `questions`|
| Remplacer le logo                         | `public/logo-vinci.svg`               |
| Changer les couleurs                      | `public/css/style.css` → bloc `:root` |
| Modifier le slogan en pied de page        | `public/index.html` et `player.html`  |

---

## Structure du projet

```
vinci-quiz/
├── server.js              # Serveur Node + Socket.IO
├── package.json
├── questions.json         # Vos questions
├── README.md              # Ce fichier
└── public/
    ├── index.html         # Écran hôte (PC)
    ├── player.html        # Page joueur (mobile)
    ├── logo-vinci.svg     # Logo (remplacez par le vôtre)
    ├── css/style.css
    └── js/
        ├── host.js
        └── player.js
```
