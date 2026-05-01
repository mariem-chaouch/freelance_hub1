# Dashboard Admin

## Vue d'ensemble

Le dashboard admin sert a moderer et superviser la plateforme. Il centralise :

- les freelancers
- les gigs
- les produits
- les categories
- les tags
- les signalements

Le frontend principal est dans [frontend/src/app/admin-dashboard/admin-dashboard.page.ts](/c:/Users/marie/Desktop/freelance_hub/frontend/src/app/admin-dashboard/admin-dashboard.page.ts), le template dans [frontend/src/app/admin-dashboard/admin-dashboard.page.html](/c:/Users/marie/Desktop/freelance_hub/frontend/src/app/admin-dashboard/admin-dashboard.page.html), le service API dans [frontend/src/app/services/admin.service.ts](/c:/Users/marie/Desktop/freelance_hub/frontend/src/app/services/admin.service.ts), et le backend dans [backend/app/routes/admin.py](/c:/Users/marie/Desktop/freelance_hub/backend/app/routes/admin.py).

## Architecture

```text
[Admin UI]
  -> AdminDashboardPage
  -> AdminService
  -> AuthInterceptor ajoute Bearer token
  -> /admin/*
  -> backend Flask admin.py
  -> MongoDB
```

Le frontend affiche, filtre, trie et pagine.
Le backend verifie les droits admin et modifie les donnees.

## Securite

Cote frontend, dans `ionViewWillEnter()`, la page verifie que l'utilisateur courant a le role `admin`. Sinon, elle redirige vers `/home`.

Cote backend, toutes les routes admin utilisent `@jwt_required()` puis `_require_admin()`. Si l'utilisateur n'est pas admin, la route renvoie `403`.

Donc :

- le frontend protege l'acces visuel
- le backend protege l'acces reel

## Chargement principal

Quand la page s'ouvre :

```text
AdminDashboardPage
  -> loadDashboard()
  -> AdminService.getDashboard()
  -> GET /admin/dashboard
  -> backend assemble toutes les donnees
  -> frontend stocke la reponse dans dashboard
```

La route principale est :

- `GET /admin/dashboard`

Elle renvoie :

```text
{
  stats,
  freelancers,
  gigs,
  products,
  categories,
  tags,
  reports
}
```

Le frontend ne charge donc pas chaque bloc separement. Il recupere tout en une seule requete.

## Donnees renvoyees par le backend

Le backend lit plusieurs collections :

- `User`
- `FreelancerProfile`
- `Gig`
- `Product`
- `Category`
- `Report`

Les fonctions de serialisation principales sont :

- `_serialize_freelancer()`
- `_serialize_gig()`
- `_serialize_product()`
- `_serialize_category()`
- `_serialize_report()`

Les tags sont reconstruits dynamiquement avec `_build_tags()` a partir des gigs et produits.

## Sections du dashboard

### 1. Overview

La section `overview` affiche :

- les KPI
- les priorites
- les compteurs principaux

Les stats sont calculees dans le backend puis affichees dans le hero et les cartes KPI du frontend.

### 2. Freelancers

Cette section permet de moderer les profils freelancers.

Le frontend appelle :

- `updateFreelancerStatus(id, validationStatus)`

Le service appelle :

- `PATCH /admin/freelancers/<user_id>/validation`

Le backend :

- verifie le role admin
- met a jour `FreelancerProfile.validationStatus`
- met a jour `User.status`
- renvoie le freelancer mis a jour

Statuts de validation possibles :

- `draft`
- `pending`
- `approved`
- `rejected`

### 3. Gigs

Cette section permet de moderer les services.

Le frontend appelle :

- `updateGigStatus(id, status)`

Le service appelle :

- `PATCH /admin/gigs/<gig_id>/status`

Le backend met a jour `gig.status`.

Statuts possibles :

- `pending`
- `approved`
- `rejected`

### 4. Products

Cette section permet de moderer les produits du store.

Le frontend appelle :

- `updateProductStatus(id, status)`

Le service appelle :

- `PATCH /admin/products/<product_id>/status`

Le backend met a jour `product.status`.

### 5. Taxonomy

Cette section sert a gerer :

- les categories
- les tags

Categories :

- `POST /admin/categories`
- `PATCH /admin/categories/<category_id>`
- `DELETE /admin/categories/<category_id>`

Tags :

- `PATCH /admin/tags/rename`
- `DELETE /admin/tags/<tag_name>`

Le backend interdit la suppression d'une categorie si elle est encore utilisee par des gigs ou produits.

### 6. Reports

Cette section sert a traiter les signalements.

Creation d'un signalement :

- `POST /admin/reports`

Mise a jour d'un signalement :

- `PATCH /admin/reports/<report_id>/status`

Statuts possibles :

- `open`
- `reviewing`
- `resolved`
- `dismissed`

Le backend stocke aussi une note admin `reviewNote`.

## Flux complet d'une action

Exemple : approuver un gig

```text
[Admin clique "Approuver"]
  -> AdminDashboardPage.updateGigStatus(id, 'approved')
  -> AdminService.updateGigStatus(...)
  -> PATCH /admin/gigs/:id/status
  -> backend verifie admin
  -> backend modifie Gig.status
  -> backend renvoie le gig mis a jour
  -> frontend affiche un toast
  -> frontend relance loadDashboard()
```

Meme logique pour :

- freelancers
- produits
- categories
- tags
- reports

## Role du frontend

Le frontend s'occupe surtout de :

- afficher les sections
- lancer les requetes
- filtrer localement
- rechercher localement
- trier localement
- paginer localement
- afficher les confirmations et toasts

Fonctions importantes dans `admin-dashboard.page.ts` :

- `loadDashboard()`
- `matchesSearch()`
- `matchesStatus()`
- `paginate()`
- `sortItems()`

## Role du backend

Le backend s'occupe de :

- verifier que l'utilisateur est admin
- charger les donnees depuis MongoDB
- construire les stats
- normaliser les reponses JSON
- appliquer les changements de statut
- gerer categories, tags et reports

## Points techniques importants

### Tout est charge d'un coup

Le dashboard repose surtout sur `GET /admin/dashboard`.

Avantage :

- implementation simple
- interface rapide a construire

Limite :

- si beaucoup de donnees, la reponse devient lourde
- la pagination est seulement frontend
- le tri et la recherche ne sont pas faits en base

### Pagination et recherche

Actuellement :

- recherche cote frontend
- tri cote frontend
- pagination cote frontend

Donc le backend renvoie tout, puis Angular filtre localement.

### Fallback API

`AdminService` utilise un mecanisme de fallback d'URL :

- `environment.apiUrl`
- `http://localhost:8000`
- `http://127.0.0.1:8000`
- `http://10.0.2.2:8000`
- parfois `http://<hostname>:8000`

Cela aide quand l'app tourne dans des contextes differents.

## Resume simple

Le dashboard admin fonctionne ainsi :

1. l'admin se connecte
2. le token JWT est stocke
3. le frontend appelle `/admin/dashboard`
4. le backend verifie que l'utilisateur est admin
5. le backend renvoie stats + listes
6. le frontend affiche, filtre, trie et pagine
7. quand l'admin agit, le frontend appelle une route `PATCH/POST/DELETE`
8. le backend modifie la base
9. le frontend recharge le dashboard

## Endpoints utilises

```text
GET    /admin/dashboard
PATCH  /admin/freelancers/:id/validation
PATCH  /admin/gigs/:id/status
PATCH  /admin/products/:id/status
POST   /admin/categories
PATCH  /admin/categories/:id
DELETE /admin/categories/:id
PATCH  /admin/tags/rename
DELETE /admin/tags/:tag
POST   /admin/reports
PATCH  /admin/reports/:id/status
```

