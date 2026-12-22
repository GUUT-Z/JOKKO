# Sécurité JOKKO

JOKKO suit les principes de l’[OWASP Top 10:2025](https://owasp.org/Top10/2025/) et de l’[OWASP ASVS](https://asvs.owasp.org/). Les mesures ci-dessous sont celles du dépôt; elles ne constituent pas une certification ni un audit d’intrusion.

## Protections implémentées

- **Mots de passe** : Argon2id avec 64 Mio de mémoire, trois passes et une voie parallèle. Les mots de passe bruts ne sont jamais enregistrés. La politique demande au moins 12 caractères.
- **Sessions** : identifiants aléatoires de 256 bits, seul leur condensat SHA-256 est stocké en base, cookies `HttpOnly`, `SameSite=Strict`, `Secure` en production et préfixe `__Host-`. Expiration après 30 minutes d’inactivité ou 12 heures. Le changement de mot de passe invalide les autres sessions et renouvelle la session courante.
- **CSRF et origine** : origine stricte pour chaque mutation et jeton CSRF lié à la session. Pas de CORS inter-origine configuré.
- **Accès** : le serveur récupère l’espace depuis la session, vérifie le rôle avant chaque écriture et applique l’isolement par espace dans les requêtes SQL. Les lecteurs sont en lecture seule. La gestion des rôles et la révocation d’un membre sont contrôlées côté serveur.
- **Abus de requêtes** : limitation globale et limites renforcées sur connexion, inscription, invitation et changement de mot de passe; taille JSON bornée à 1 Mo; délais de requête limités.
- **Validation** : Zod valide les formulaires côté client et chaque collection côté serveur. Les identifiants dupliqués, totaux de vente incohérents et paiements au-delà du total sont refusés. Les requêtes SQLite sont paramétrées.
- **Intégrité métier** : une vente, un paiement, une réception et son mouvement de stock sont validés ensemble dans une transaction. Le journal de mouvements est append-only par l’API normale. Une restauration complète est limitée aux administrateurs et est journalisée.
- **En-têtes HTTP** : Fastify Helmet en production (dont CSP et HSTS); Vite et `public/_headers` en développement/preview. Le site interdit les objets intégrés et l’usage en iframe. Les erreurs 5xx retournent un message générique; les détails restent dans les journaux serveur.
- **Audit et sauvegardes** : événements de connexion, changement de rôle, invitation, mise à jour des collections, restauration et sauvegarde. SQLite fait une sauvegarde quotidienne et conserve les 14 dernières.
- **Dépendances** : lockfile versionné et commande `npm run audit` pour auditer les dépendances serveur.

## Configuration de production requise

1. Sert le site et l’API derrière HTTPS. `npm start` active les cookies `Secure`, le cookie `__Host-` et HSTS.
2. Configure `APP_ORIGIN` avec l’origine HTTPS exacte de l’application. Active `TRUST_PROXY=1` seulement si un proxy inverse de confiance est devant Fastify.
3. Configure `JOKKO_DATA_DIR` vers un volume persistant dont l’accès est réservé au service. Ferme l’inscription publique après la création du propriétaire avec `JOKKO_OPEN_SIGNUP=false`.
4. Protège les fichiers de base et sauvegardes par les permissions de l’hôte et le chiffrement du volume. SQLite et les sauvegardes ne sont pas chiffrés par l’application.
5. Garde les téléchargements JSON à l’abri des personnes non autorisées : ils contiennent les collections de l’espace en clair.

## Limites fonctionnelles connues

- Le système n’intègre pas encore de MFA, de vérification d’adresse e-mail ni de récupération de mot de passe par e-mail. La récupération exige un processus opérateur côté serveur jusqu’à la configuration d’un fournisseur d’identité ou d’e-mail.
- Les invitations sont partagées manuellement : aucun e-mail n’est envoyé par l’application.
- Les sauvegardes sont locales au serveur. Pour résister à une panne ou à la perte de l’hôte, copie-les aussi dans un stockage distant protégé.
- Le journal d’audit est conservé dans SQLite, qui fonctionne en mode mono-instance. Pour plusieurs réplicas, remplace cette configuration par une base serveur partagée et un mécanisme de sauvegarde coordonné.
- Les pages Intelligence et Rapports présentent des estimations métier; elles ne remplacent pas une comptabilité certifiée.

## Références OWASP

- [OWASP Top 10:2025](https://owasp.org/Top10/2025/)
- [Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [Cross-Site Request Forgery Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [Application Security Verification Standard](https://asvs.owasp.org/)
