# Etude Technique Complete - Flowlancer

## 1. Presentation du projet

Flowlancer est une plateforme web et mobile hybride qui met en relation :

- des clients
- des freelancers
- un administrateur de moderation

Le projet combine :

- un frontend Angular + Ionic + Capacitor
- un backend Flask
- une base de donnees MongoDB via MongoEngine

L'application couvre plusieurs besoins metier :

- authentification et gestion des roles
- publication de gigs
- publication de produits digitaux
- messagerie entre utilisateurs
- achat de produits
- moderation admin
- controle commercial via accords et commission plateforme

## 2. Objectifs fonctionnels

Les objectifs principaux sont :

- permettre a un client de trouver un service ou un produit
- permettre a un freelancer de proposer des gigs et des produits
- permettre a l'admin de controler la qualite et la legalite des echanges
- monetiser la plateforme via une commission sur les ventes controlees

## 3. Architecture generale

```text
[Angular + Ionic + Capacitor]
  -> Services Angular
  -> HTTP API REST
  -> Flask Blueprints
  -> MongoEngine
  -> MongoDB Atlas
```

### 3.1 Frontend

Le frontend est dans `frontend/`.

Technologies principales :

- Angular 20
- Ionic 8
- Capacitor 8
- RxJS
- Ionic Storage

Le routage principal est centralise dans [frontend/src/app/app-routing.module.ts](/c:/Users/marie/Desktop/freelance_hub/frontend/src/app/app-routing.module.ts).

### 3.2 Backend

Le backend est dans `backend/`.

Technologies principales :

- Flask
- Flask-JWT-Extended
- Flask-Bcrypt
- Flask-Cors
- MongoEngine

Le point d'entree applicatif est [backend/app/__init__.py](/c:/Users/marie/Desktop/freelance_hub/backend/app/__init__.py).

### 3.3 Base de donnees

La persistance repose sur MongoDB.

Choix justifie par :

- souplesse du schema
- rapidite de prototypage
- facilite d'ajout de nouveaux champs metier

## 4. Configuration technique

La configuration principale est dans [backend/app/config.py](/c:/Users/marie/Desktop/freelance_hub/backend/app/config.py).

Elements notables :

- JWT actif avec expiration de 2 heures
- MongoDB Atlas par defaut
- CORS autorise pour web local, Capacitor, emulateur Android et Vercel
- stockage fichiers dans `uploads/` ou `/tmp/freelancehub` sur Vercel

## 5. Modeles de donnees

Les modeles principaux sont exposes via [backend/app/models/__init__.py](/c:/Users/marie/Desktop/freelance_hub/backend/app/models/__init__.py).

### 5.1 User

Fichier : [backend/app/models/user.py](/c:/Users/marie/Desktop/freelance_hub/backend/app/models/user.py)

Contient :

- identite
- email unique
- mot de passe hash
- avatar
- role : `client`, `freelancer`, `admin`
- statut : `active`, `pending`, `blocked`

### 5.2 FreelancerProfile

Profil complementaire du freelancer :

- bio
- competences
- validation admin

### 5.3 Gig

Represente un service propose par un freelancer.

### 5.4 Product

Represente un produit digital vendable dans le store :

- titre
- description
- version
- licence
- prix
- fichier source
- statut de moderation

### 5.5 Conversation et Message

Fichiers :

- [backend/app/models/conversation.py](/c:/Users/marie/Desktop/freelance_hub/backend/app/models/conversation.py)
- [backend/app/models/message.py](/c:/Users/marie/Desktop/freelance_hub/backend/app/models/message.py)

La conversation porte maintenant aussi :

- `product_id`
- `dealStatus`
- `dealAmount`
- `platformFeePercent`
- `platformFeeAmount`
- `sellerNetAmount`
- `moderationStatus`
- `complianceFlags`

### 5.6 Purchase

Fichier : [backend/app/models/purchase.py](/c:/Users/marie/Desktop/freelance_hub/backend/app/models/purchase.py)

L'achat conserve :

- client
- vendeur
- produit
- conversation liee
- montant brut
- commission plateforme
- net freelancer
- statut

### 5.7 Report

Permet a un utilisateur de signaler un freelancer, un gig ou un produit.

## 6. Organisation du backend

Les routes sont segmentees par domaine metier dans `backend/app/routes/`.

Principaux blueprints :

- `auth`
- `admin`
- `clients`
- `freelancers`
- `gigs`
- `products`
- `offers`
- `messages`
- `notifications`
- `discovery`

L'enregistrement central est dans [backend/app/routes/__init__.py](/c:/Users/marie/Desktop/freelance_hub/backend/app/routes/__init__.py).

## 7. Organisation du frontend

Le frontend est organise en pages et services.

### Pages importantes

- `welcome`
- `home`
- `gigs`
- `store`
- `project-detail`
- `messages`
- `checkout`
- `client-profile`
- `freelancer-profile`
- `client-offers`
- `admin-dashboard`

### Services importants

- `auth.service.ts`
- `gigs.service.ts`
- `products.service.ts`
- `messages.service.ts`
- `offers.service.ts`
- `admin.service.ts`

Le frontend utilise un fallback reseau utile en developpement Android, defini dans [frontend/src/app/services/api-config.ts](/c:/Users/marie/Desktop/freelance_hub/frontend/src/app/services/api-config.ts).

## 8. Securite

### 8.1 Authentification

Implementation :

- login/signup via JWT
- hash du mot de passe avec Bcrypt
- stockage du token dans Ionic Storage

Fichier cle : [backend/app/routes/auth.py](/c:/Users/marie/Desktop/freelance_hub/backend/app/routes/auth.py)

### 8.2 Autorisation

Protection par role :

- `AuthGuard` cote Angular
- `AdminGuard` pour le dashboard admin
- `@jwt_required()` cote Flask
- verification explicite du role admin dans les routes critiques

### 8.3 Moderation des messages

La messagerie applique des controles simples :

- liens externes
- email
- telephone
- applications hors plateforme
- mots sensibles ou illegaux

Effets possibles :

- message signale
- conversation en revue
- blocage du message

## 9. Logique metier principale

### 9.1 Publication et moderation

Flux :

1. le freelancer cree un gig ou un produit
2. l'objet arrive en statut `pending`
3. l'admin approuve ou rejette
4. seul le contenu approuve doit etre exploitable normalement

### 9.2 Achat classique

Flux :

1. le client ouvre la page checkout d'un produit
2. il lance l'achat
3. le backend cree ou met a jour `Purchase`
4. un zip de telechargement simulant le livrable est genere

### 9.3 Business plan avec commission

C'est la partie strategique du projet.

Flux cible :

1. client et freelancer echangent dans une conversation reliee a un produit
2. un accord commercial est propose avec montant negocie
3. le backend calcule automatiquement :
   - montant brut
   - pourcentage plateforme
   - commission admin
   - net freelancer
4. l'accord passe en `pending_admin_review`
5. l'admin approuve ou rejette
6. si approuve, l'achat enregistre la commission reelle

Avantage :

- la plateforme ne depend pas uniquement de l'abonnement ou de la publicite
- l'admin garde le controle du cadre legal et commercial

## 10. Dashboard admin

Le dashboard admin est une brique transverse du projet.

Il regroupe :

- validation des freelancers
- validation des gigs
- validation des produits
- validation des accords commerciaux
- gestion categories/tags
- traitement des signalements
- calcul de revenu plateforme

La documentation detaillee est dans [DASHBOARD_ADMIN.md](/c:/Users/marie/Desktop/freelance_hub/DASHBOARD_ADMIN.md).

## 11. Experience mobile

Le projet est prepare pour Android via Capacitor.

Elements notables :

- configuration Capacitor dans [frontend/capacitor.config.ts](/c:/Users/marie/Desktop/freelance_hub/frontend/capacitor.config.ts)
- projet Android natif dans `frontend/android/`
- safe area haute et basse harmonisee pour les telephones modernes

APK debug genere :

- [frontend/android/app/build/outputs/apk/debug/app-debug.apk](/c:/Users/marie/Desktop/freelance_hub/frontend/android/app/build/outputs/apk/debug/app-debug.apk)

## 12. Nettoyage realise

Dans le cadre de la preparation d'evaluation, les actions de nettoyage prudentes suivantes ont ete faites :

- suppression du fichier parasite `frontend/src/app/admin-dashboard/py_test.txt`
- amelioration du log de bootstrap Angular dans [frontend/src/main.ts](/c:/Users/marie/Desktop/freelance_hub/frontend/src/main.ts)
- mise a jour de la documentation admin
- ajout d'une etude technique dediee au projet

## 13. Points forts techniques

- architecture separee frontend/backend claire
- role admin reellement utile et central
- systeme de moderation concret
- business plan integre dans la logique applicative
- application deployable sur web et Android
- schema Mongo flexible pour iterer vite

## 14. Limites actuelles

- pagination, tri et recherche souvent faits cote frontend
- peu de tests automatises visibles dans le depot
- certaines validations metier restent heuristiques
- achat encore simule, sans passerelle de paiement reelle
- configuration sensible par defaut dans `config.py` a securiser avant production

## 15. Recommandations d'amelioration

### Court terme

- ajouter un README principal
- securiser les secrets d'environnement
- ajouter tests backend sur auth, achats, deals et moderation
- ajouter tests frontend sur guards et services critiques

### Moyen terme

- deplacer recherche, pagination et tri vers le backend
- ajouter audit log admin
- ajouter paiement reel
- ajouter alertes sur conversations bloquees ou accords suspects

### Long terme

- tableau de bord analytique avance
- moteur de recommandation freelancers/clients
- workflow de litige
- scoring de risque conversationnel

## 16. Conclusion

Flowlancer est un projet full-stack coherent, avec une logique metier deja riche.
Sa valeur technique ne tient pas seulement a la mise en relation client/freelancer, mais au fait qu'il integre :

- moderation
- controle commercial
- monetisation plateforme
- experience mobile hybride

Pour une evaluation, les points les plus defensables sont :

- la separation nette frontend/backend
- la securisation par roles
- le dashboard admin comme centre de controle
- le business plan implemente directement dans la couche metier
