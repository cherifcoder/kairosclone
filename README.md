# kairosclone

Application web d'entraînement à l'oral — inspiration libre du concept « Kairos : Éloquence à l'oral ».  
Projet indépendant à but pédagogique : aucun code, asset ou contenu de l'application originale n'a été copié.

## Fonctionnalités

- **Entraînement vocal** : enregistrement micro, transcription navigateur (Web Speech API), mesure indicative du débit, des pauses, des hésitations, du volume et de la hauteur. « Anneau de parole » et retour automatique.
- **Discussions avec une IA en ligne** : 9 scènes dont une « Discussion libre », 5 caractères d'interlocuteur, timer 3 min, interruption et débrief. Les discussions sont enregistrées et reprenables.
- **Plusieurs IA gratuites intégrées** : Pollinations fonctionne immédiatement sans clé ; Groq, OpenRouter, Gemini, Mistral et Cerebras s'activent avec une clé gratuite. Sélection du fournisseur et du modèle, mode Auto avec bascule automatique si une IA ne répond pas.
- **Dictée vocale robuste** : reconnaissance du navigateur (Chrome/Edge) avec reprise automatique, messages d'erreur clairs et transcription IA de secours via Groq Whisper ou OpenAI si une clé est configurée.
- **Interface mobile pensée pour le clavier** : la zone de saisie et le bouton Envoyer restent visibles quand le clavier s'ouvre ; le champ grandit jusqu'à 5 lignes sans pousser le bouton hors de l'écran.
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
| `AI_DEFAULT_PROVIDER` | non | Fournisseur par défaut (`auto`, `pollinations`, `groq`, `openrouter`, `gemini`, `mistral`, `cerebras`, `custom`, `local`) |
| `AI_DEFAULT_MODEL` | non | Modèle par défaut si le fournisseur en propose plusieurs |
| `POLLINATIONS_API_KEY` | non | Clé optionnelle Pollinations (fonctionne sans clé) |
| `GROQ_API_KEY` | non | Active Groq (IA gratuite) et la transcription Whisper |
| `OPENROUTER_API_KEY` | non | Active les modèles gratuits OpenRouter |
| `GEMINI_API_KEY` | non | Active Google Gemini (palier gratuit) |
| `MISTRAL_API_KEY` | non | Active Mistral (palier gratuit) |
| `CEREBRAS_API_KEY` | non | Active Cerebras (palier gratuit) |
| `AI_API_KEY` | non | Active un fournisseur compatible OpenAI personnalisé |
| `AI_BASE_URL` | non | Base OpenAI-compatible personnalisée (défaut `https://api.openai.com/v1`) |
| `AI_MODEL` | non | Modèle du fournisseur personnalisé (défaut `gpt-4o-mini`) |
| `GROQ_TRANSCRIBE_MODEL` | non | Modèle Whisper Groq (défaut `whisper-large-v3-turbo`) |
| `OPENAI_API_KEY` | non | Active la transcription OpenAI si Groq n'est pas configuré |
| `SEED_SECRET` | non | Protège la route `/api/seed` |

Avec la configuration par défaut (mode `auto`), **aucune clé IA n'est nécessaire** : Pollinations répond en ligne. Ajoutez les autres clés dans `.env.local` pour débloquer les fournisseurs correspondants, puis redémarrez le serveur. Les secrets sont **exclus de Git** par le `.gitignore`. Ne commitez jamais d'identifiants.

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
- APK à télécharger : <https://github.com/cherifcoder/kairosclone-mobile/releases/download/v1.0.3/app-release.apk>

## Dépôt

<https://github.com/cherifcoder/kairosclone>
