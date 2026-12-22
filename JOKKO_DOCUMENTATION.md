# JOKKO — documentation technique

## Architecture

JOKKO est une application React/TypeScript servie par Vite en développement et Fastify en production. L’API Node.js valide les données avec Zod, stocke les comptes, sessions, espaces et collections dans SQLite, et sert le build React sur la même origine en production.

```mermaid
flowchart LR
  Browser[React] -->|Cookie de session + CSRF| API[Fastify API]
  API --> Auth[Comptes / rôles / invitations]
  API --> Data[(SQLite)]
  API --> Audit[Journal d’audit]
  API --> Backup[Sauvegardes SQLite]
  React --> Store[Cache mémoire validé]
  Store --> API
```

- `server/index.mjs` : API, schémas serveur, sessions, autorisations, sauvegardes et serveur statique.
- `src/context/AuthProvider.tsx` : restauration de session, connexion, inscription, invitation et initialisation des données.
- `src/utils/storage.ts` : cache mémoire côté interface et synchronisation sérialisée avec l’API.
- `src/context/ProductContext.tsx` : état partagé du catalogue.
- `src/Pages/` : modules métier chargés à la demande.
- `tests/server.test.mjs` : test d’intégration de l’API avec une base temporaire.
- `tests/stock.test.mjs` : tests des seuils d’alerte et des états de stock.

## Comptes et espaces

Lorsqu’elle est ouverte, l’inscription publique crée un nouvel espace et donne le rôle propriétaire au créateur. Elle peut être fermée en production avec `JOKKO_OPEN_SIGNUP=false`. Un administrateur invite un éditeur ou un lecteur; le propriétaire peut aussi inviter un administrateur. Les liens ne sont montrés qu’à la création, expirent après sept jours et ne sont utilisables qu’une fois.

Les rôles sont contrôlés par l’API. Les lecteurs ne peuvent pas écrire. Les paramètres et la gestion d’équipe sont réservés au propriétaire et aux administrateurs. Seul le propriétaire peut attribuer le rôle administrateur. La désactivation d’un membre invalide ses sessions actives.

## Données métier

Les collections sont stockées par espace :

| Clé | Contenu |
| --- | --- |
| `products` | catalogue et stock courant |
| `sales` | ventes, client associé, total, montant reçu et état de paiement |
| `salePayments` | journal des encaissements et remboursements |
| `purchases` | réceptions, coût unitaire et frais |
| `purchaseOrders` | commandes fournisseur et quantités reçues par ligne |
| `clients`, `suppliers` | répertoires |
| `supplierCommitments`, `supplierPayments` | engagements fournisseur et remboursements |
| `stockMovements` | ventes, achats, retours et ajustements d’inventaire |
| `settings` | identité de l’espace et préférences d’alerte |

Les changements qui touchent plusieurs collections, comme une vente ou une réception partielle, sont envoyés ensemble et enregistrés dans une transaction SQLite avec une révision d’espace. Le journal de mouvements accepte des ajouts, sans modification ni suppression via l’API normale. Une restauration de sauvegarde remplace les collections après validation et ajoute une entrée d’audit.

### Règles opérationnelles

- Une vente vérifie le stock, lie un client facultatif et enregistre le montant reçu. Un reçu peut être imprimé.
- Un encaissement ultérieur ne peut pas dépasser le reste dû.
- Un retour annule la vente, remet toute la quantité en stock et permet d’enregistrer le remboursement correspondant.
- Une commande comporte au moins une ligne; la page permet actuellement d’en créer une ligne à la fois. Chaque réception peut être partielle et met à jour la commande, le stock, l’achat et le journal dans la même transaction.
- Un inventaire physique calcule l’écart entre le comptage et le stock enregistré et demande un motif.
- Les rapports prennent une période facultative et exportent les ventes et réceptions filtrées en CSV. Les cellules de contenu sont protégées contre l’interprétation comme formule.

## Développement et production

```bash
npm install
npm run dev
npm run lint
npm run build
npm test
npm run test:server
npm run audit
```

`npm run dev` démarre Fastify sur `127.0.0.1:3001` et Vite sur `127.0.0.1:5173`; Vite relaie `/api` vers Fastify. En production, `npm run start` sert `dist/` et `/api` depuis Fastify. Utilise un proxy TLS, fixe `APP_ORIGIN` à l’origine HTTPS, monte un volume persistant pour `JOKKO_DATA_DIR` et active `TRUST_PROXY=1` seulement derrière un proxy de confiance.

La base se trouve dans `server/data/jokko.sqlite` par défaut. Des sauvegardes SQLite sont créées quotidiennement; les 14 dernières sont conservées. Les exports JSON peuvent être téléchargés par un membre et restaurés par un administrateur. Un export contient toutes les données de l’espace et doit rester protégé.

## Vérifications faites

- `npm run build` : réussi; le bundle d’entrée est d’environ 354 Ko minifié. Les rapports chargent leur propre chunk d’environ 393 Ko.
- `npm run lint` : réussi.
- `npm test` : vérifie les seuils de stock et les scénarios d’intégration de l’API.
- `npm run test:server` : réussi pour comptes, sessions, validation, CSRF, rôles lecteur et isolement des espaces.
- `npm audit --omit=dev` : zéro vulnérabilité signalée lors de la dernière vérification.

Consulte [SECURITY.md](./SECURITY.md) pour les protections en place, les exigences d’hébergement et les fonctions d’authentification restant à configurer.
