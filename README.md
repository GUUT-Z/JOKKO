# JOKKO

Application de gestion pour produits, inventaire, ventes, achats, clients et fournisseurs. Les comptes partagent les données de leur espace via une API Node.js et une base SQLite locale au serveur.

## Démarrage

Prérequis : Node.js 22 ou plus récent et npm.

```bash
npm install
npm run dev
```

Ouvre `http://127.0.0.1:5173`. Le premier compte créé est propriétaire d’un nouvel espace. Les pages de connexion, produits, ventes, commandes, inventaire, rapports et paramètres sont disponibles après connexion. Les anciennes données de navigateur sont importées au premier enregistrement du compte si elles respectent les schémas.

## Commandes

```bash
npm run dev          # API et Vite en développement
npm run build        # TypeScript et build de production
npm run start        # API et site compilé en production
npm run lint         # ESLint
npm test             # tests des règles de stock et de l’API
npm run test:server  # tests d’intégration de l’API
npm run audit        # audit des dépendances de production
```

## Déploiement

Construis le site, puis lance `npm start` derrière un proxy TLS :

```bash
npm run build
npm start
```

Le serveur écoute sur `127.0.0.1:3001` par défaut. Configure `APP_ORIGIN` avec l’origine HTTPS publique, `HOST` et `PORT` selon l’hébergeur, et `JOKKO_DATA_DIR` vers un volume persistant protégé. Si un proxy inverse de confiance est utilisé, définis `TRUST_PROXY=1`. Après avoir créé le compte propriétaire, définis `JOKKO_OPEN_SIGNUP=false`; les nouveaux membres rejoindront l’espace avec un lien d’invitation à usage unique.

SQLite et ses sauvegardes sont stockés sous `server/data/` par défaut. Le serveur réalise une sauvegarde quotidienne et conserve les 14 plus récentes. Dans **Paramètres**, tu peux créer une sauvegarde serveur ou télécharger/restaurer un export JSON. Stocke ces exports dans un emplacement protégé.

## Fonctions

- Authentification par compte, invitation d’équipe et rôles propriétaire, administrateur, éditeur et lecteur.
- Catalogue produit, inventaire physique et journal des mouvements.
- Ventes liées aux clients, reçus imprimables, paiements et retours.
- Commandes fournisseurs avec réception totale ou partielle.
- Rapports filtrés par dates et export CSV.
- Paramètres d’espace, alertes, sauvegardes et journal d’activité de sécurité.

Les détails de sécurité et les limites de déploiement figurent dans [SECURITY.md](./SECURITY.md). La description technique complète est dans [JOKKO_DOCUMENTATION.md](./JOKKO_DOCUMENTATION.md).
