# Dashboard Admin

## Vue d'ensemble

Le dashboard admin centralise la moderation et la supervision de la plateforme Flowlancer.

Il couvre :

- les freelancers
- les gigs
- les produits
- les accords commerciaux client/freelancer
- les categories
- les tags
- les signalements

Les fichiers principaux sont :

- [frontend/src/app/admin-dashboard/admin-dashboard.page.ts](/c:/Users/marie/Desktop/freelance_hub/frontend/src/app/admin-dashboard/admin-dashboard.page.ts)
- [frontend/src/app/admin-dashboard/admin-dashboard.page.html](/c:/Users/marie/Desktop/freelance_hub/frontend/src/app/admin-dashboard/admin-dashboard.page.html)
- [frontend/src/app/services/admin.service.ts](/c:/Users/marie/Desktop/freelance_hub/frontend/src/app/services/admin.service.ts)
- [backend/app/routes/admin.py](/c:/Users/marie/Desktop/freelance_hub/backend/app/routes/admin.py)

## Architecture

```text
[Admin UI]
  -> AdminDashboardPage
  -> AdminService
  -> AuthInterceptor
  -> /admin/*
  -> Flask blueprints
  -> MongoDB
```

Le frontend s'occupe de l'affichage, du tri, du filtrage et de la pagination locale.
Le backend verifie les droits admin, charge les donnees et applique les mutations.

## Securite

Protection frontend :

- `AuthGuard`
- `AdminGuard`
- verification de role dans `ionViewWillEnter()`

Protection backend :

- `@jwt_required()`
- `_require_admin()`

Le frontend protege l'acces visuel.
Le backend protege l'acces reel.

## Chargement principal

La page appelle :

- `GET /admin/dashboard`

La reponse contient :

```text
{
  stats,
  freelancers,
  gigs,
  products,
  deals,
  categories,
  tags,
  reports
}
```

Le dashboard repose donc sur une seule requete d'agregation.

## Collections impliquees

Le backend lit ou met a jour principalement :

- `User`
- `FreelancerProfile`
- `Gig`
- `Product`
- `Conversation`
- `Purchase`
- `Category`
- `Report`

## Sections fonctionnelles

### 1. Overview

Affiche :

- KPI
- priorites de moderation
- revenu plateforme
- volume d'accords

### 2. Freelancers

Permet de valider les comptes freelancers.

Route :

- `PATCH /admin/freelancers/<user_id>/validation`

Statuts :

- `draft`
- `pending`
- `approved`
- `rejected`

### 3. Gigs

Permet de moderer les services.

Route :

- `PATCH /admin/gigs/<gig_id>/status`

Statuts :

- `pending`
- `approved`
- `rejected`

### 4. Products

Permet de moderer les produits du store.

Route :

- `PATCH /admin/products/<product_id>/status`

### 5. Deals

Permet de controler les accords commerciaux issus des conversations.

Chaque deal expose :

- le client
- le freelancer
- le produit
- le montant total
- la commission plateforme
- le net freelancer
- le statut de moderation

Route :

- `PATCH /admin/deals/<conversation_id>/status`

Statuts :

- `pending_admin_review`
- `approved`
- `rejected`

### 6. Taxonomy

Gestion des categories et tags.

Routes :

- `POST /admin/categories`
- `PATCH /admin/categories/<category_id>`
- `DELETE /admin/categories/<category_id>`
- `PATCH /admin/tags/rename`
- `DELETE /admin/tags/<tag_name>`

### 7. Reports

Traitement des signalements.

Routes :

- `POST /admin/reports`
- `PATCH /admin/reports/<report_id>/status`

Statuts :

- `open`
- `reviewing`
- `resolved`
- `dismissed`

## Role du frontend

Le frontend :

- charge le dashboard
- filtre localement
- trie localement
- pagine localement
- affiche confirmations et toasts

Fonctions importantes :

- `loadDashboard()`
- `matchesSearch()`
- `matchesStatus()`
- `sortItems()`
- `paginate()`

## Role du backend

Le backend :

- verifie que l'utilisateur est admin
- construit les stats globales
- serialise les entites
- applique les changements de statut
- calcule le revenu plateforme a partir des achats

## Points techniques importants

### Chargement en bloc

Avantages :

- implementation simple
- experience admin rapide sur petits et moyens volumes

Limites :

- la reponse peut devenir lourde
- tri, recherche et pagination ne sont pas faits en base

### Deals et commission

Le dashboard admin complete le business plan :

1. client et freelancer se mettent d'accord dans une conversation
2. un deal est cree avec montant et commission
3. l'admin approuve ou rejette
4. l'achat final enregistre la commission plateforme

## Endpoints admin

```text
GET    /admin/dashboard
PATCH  /admin/freelancers/:id/validation
PATCH  /admin/gigs/:id/status
PATCH  /admin/products/:id/status
PATCH  /admin/deals/:id/status
POST   /admin/categories
PATCH  /admin/categories/:id
DELETE /admin/categories/:id
PATCH  /admin/tags/rename
DELETE /admin/tags/:tag
POST   /admin/reports
PATCH  /admin/reports/:id/status
```

## Resume

Le dashboard admin est une couche de pilotage transverse.
Il relie moderation de contenu, validation commerciale et controle de la plateforme dans une seule interface.
