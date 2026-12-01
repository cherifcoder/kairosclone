# kairosclone

Application web d'entraînement à l'oral — inspiration libre du concept « Kairos : Éloquence à l'oral ».  
Projet indépendant à but pédagogique : aucun code, asset ou contenu de l'application originale n'a été copié.

## Fonctionnalités

- **Entraînement vocal** : enregistrement micro, transcription navigateur (Web Speech API), mesure indicative du débit, des pauses, des hésitations, du volume et de la hauteur. « Anneau de parole » et retour automatique.
- **Conversation avec agent IA gratuit** : 8 scènes (entretien, négociation, présentation, réseautage, rendez-vous, débat, réunion, improvisation) × 5 caractères d'interlocuteur, timer 3 min, interruption et débrief.
- **Agents IA** : mode local gratuit par défaut, sans clé ni coût. Possibilité de brancher un LLM externe compatible OpenAI via variables d'environnement.
- **24 familles de thèmes**, 12 exercices courts (lecture, mot du jour, quiz « Le mot juste », improvisation, défi zéro euh), 4 programmes guidés (confiance, entretien, débats, diction).
- **Compte & persistance MongoDB Atlas** : inscription, connexion, sessions, conversations, statistiques, préférence de conservation audio, suppression de compte.
- **Interface responsive** : navigation haute sur desktop, barre d'onglets sur mobile.

## Démarrage

```bash
npm install
cp .env.example .env.local   # Windows : copy .env.example .env.local
# renseignez MONGODB_URI et SESSION_SECRET dans .env.local
npm run dev
```

Ouvrez <http://localhost:3000>.

Pour charger le catalogue dans MongoDB :

```bash
npm run seed
```

Ou, avec le serveur démarré :

```bash
curl -X POST http://localhost:3000/api/seed -H "x-seed-secret: VOTRE_SEED_SECRET"
```

> Le catalogue est aussi disponible en fallback local si MongoDB est momentanément indisponible.

## Variables d'environnement

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `MONGODB_URI` | oui | Connexion MongoDB Atlas |
| `MONGODB_DB` | non | Nom de la base (défaut `kairosclone`) |
| `SESSION_SECRET` | oui | Signature des cookies de session |
| `AI_API_KEY` | non | Active un LLM externe (sinon agent local) |
| `AI_BASE_URL` | non | Base OpenAI-compatible (défaut `https://api.openai.com/v1`) |
| `AI_MODEL` | non | Modèle (défaut `gpt-4o-mini`) |
| `SEED_SECRET` | non | Protège la route `/api/seed` |

Les secrets sont stockés dans `.env.local`, **exclu de Git** par le `.gitignore`. Ne commitez jamais d'identifiants.

## Scripts

```bash
npm run dev        # serveur de développement
npm run build      # build de production
npm run start      # serveur de production
npm run typecheck  # vérification TypeScript
npm run seed       # insertion du catalogue dans MongoDB
```

## Déploiement

L'application est une app Next.js (App Router). Elle peut être déployée sur Vercel, Render ou tout hébergeur Node.js. Définissez les variables d'environnement sur la plateforme, puis lancez `npm run build && npm run start`.

Une connexion Internet est nécessaire pour la synchronisation des données et les analyses. La reconnaissance vocale dépend des capacités du navigateur (Chrome/Edge recommandés) et d'un contexte sécurisé (`https` ou `localhost`).

## Version mobile (React Native)

Une application Android native inspirée du même concept est disponible dans le dépôt **kairosclone-mobile**, avec un APK installable :

- Code source : <https://github.com/cherifcoder/kairosclone-mobile>
- APK à télécharger : <https://github.com/cherifcoder/kairosclone-mobile/releases/download/v1.0.2/app-release.apk>

## Dépôt

<https://github.com/cherifcoder/kairosclone>
