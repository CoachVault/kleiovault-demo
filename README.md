# KleioVault Demo Starter

Démo volontairement simpliste pour créer un assistant IA de type RAG :

1. Tu mets un fichier texte dans `data/demo.txt`
2. Tu l'ingères dans Supabase avec `npm run ingest`
3. Tu poses une question sur la page web
4. L'API recherche les morceaux pertinents dans Supabase
5. OpenAI génère une réponse basée sur ces morceaux

## Stack

- Next.js
- Supabase Postgres + pgvector
- OpenAI embeddings + Responses API
- Script d'ingestion local

## Étape 1 — Créer le projet Supabase

Dans Supabase SQL Editor, exécute le fichier :

```sql
supabase/schema.sql
```

## Étape 2 — Configurer les variables

Copie `.env.example` vers `.env.local` :

```bash
cp .env.example .env.local
```

Puis remplis :

```env
OPENAI_API_KEY=...
NEXT_PUBLIC_SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
DEMO_ORG_ID=00000000-0000-0000-0000-000000000001
```

Important : la clé `SUPABASE_SERVICE_ROLE_KEY` doit rester côté serveur seulement. Ne jamais l'exposer dans un composant React client.

## Étape 3 — Installer

```bash
npm install
```

## Étape 4 — Ingestion du contenu

Modifie `data/demo.txt`, puis exécute :

```bash
npm run ingest
```

## Étape 5 — Démarrer

```bash
npm run dev
```

Ouvre :

```bash
http://localhost:3000
```

## Test rapide

Pose une question comme :

- Quels services offre CoachingJD ?
- Est-ce que l'assistant peut aider avec l'investissement immobilier ?
- Comment prendre rendez-vous ?

## Ce qui est volontairement absent

Cette démo ne contient pas encore :

- authentification client
- dashboard complet
- upload PDF
- WhatsApp / Messenger
- Stripe
- gestion multi-utilisateurs

Le but est de valider la valeur commerciale rapidement.
