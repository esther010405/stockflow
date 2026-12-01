# StockFlow

Application web de gestion de stock et de ventes pour les petits commerces, avec des prix en FCFA.

Elle permet à une boutique de savoir ce qu'il lui reste en stock, d'enregistrer ses ventes et de
suivre son chiffre d'affaires et son bénéfice.

![Tableau de bord](docs/tableau-de-bord.png)

## Aperçu

| Connexion | Caisse |
|---|---|
| ![Page de connexion](docs/connexion.png) | ![Caisse avec panier](docs/caisse.png) |

| Reçu de vente | Catalogue des produits |
|---|---|
| ![Reçu après une vente](docs/recu.png) | ![Liste des produits](docs/produits.png) |

Les données visibles sur les captures sont fictives.

## Fonctionnalités

**Comptes et boutiques**
- Inscription : chaque nouvelle boutique est créée avec des catégories de départ
- Données séparées : une boutique ne peut ni voir ni modifier celles d'une autre
- Retrait et réactivation de l'accès d'un vendeur, sans perdre son historique de ventes

**Ventes**
- Caisse avec recherche de produits et panier
- Paiement noté en espèces, Mobile Money ou carte (aucun paiement en ligne n'est effectué)
- Reçu imprimable et historique des ventes
- Vente refusée en entier si le stock d'un produit est insuffisant

**Stock**
- Ajout, modification, suppression et réapprovisionnement des produits
- Recherche, filtre par catégorie et alertes de stock bas

**Pilotage**
- Ventes du jour, chiffre d'affaires et bénéfice sur 30 jours, valeur du stock
- Graphique des ventes et classement des produits les plus vendus

### Droits par rôle

| Action | Gestion | Vente |
|---|:---:|:---:|
| Enregistrer une vente | Oui | Oui |
| Consulter les produits | Oui | Oui |
| Consulter les ventes | Toutes celles de la boutique | Les siennes |
| Gérer les produits et le stock | Oui | Non |
| Voir le tableau de bord | Oui | Non |
| Gérer l'équipe | Oui | Non |

Ces droits sont vérifiés par l'API, et pas seulement masqués dans l'interface.

## Technologies

| Partie | Outils |
|---|---|
| Interface | React, TypeScript, Vite, Tailwind CSS, React Router, Recharts |
| API | Python, FastAPI, SQLAlchemy, Pydantic |
| Authentification | Jetons JWT, mots de passe hachés avec bcrypt |
| Base de données | SQLite |
| Tests | pytest |

## Choix techniques

- **Stock et ventes simultanées :** le stock est diminué par une seule requête conditionnelle
  (`UPDATE ... WHERE quantity >= demande`). Si elle ne modifie aucune ligne, toute la vente est
  annulée. Voir [`sales.py`](backend/app/routers/sales.py).
- **Séparation des boutiques :** les données portent l'identifiant de leur boutique, et les
  requêtes sont filtrées selon la personne connectée. Un test vérifie qu'une boutique ne peut pas
  accéder aux données d'une autre.
- **Historique fiable :** le prix de vente et le prix d'achat sont copiés dans chaque ligne de vente.
  Modifier un produit ne change donc pas les anciens chiffres.
- **Suppression sans perte :** un produit supprimé et un compte retiré sont désactivés, pas effacés.
- **Montants :** le FCFA est stocké en nombres entiers.

## Installation

Prérequis : Python et Node.js. Le projet a été testé sous Windows avec Python 3.14 et Node.js 20.

```bash
git clone https://github.com/esther010405/stockflow.git
cd stockflow
```

Il faut ensuite deux terminaux.

### Terminal 1 : l'API

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m app.seed
.\.venv\Scripts\python -m uvicorn app.main:app --reload
```

> `app.seed` crée les données de démonstration. **Cette commande efface toute la base** :
> à lancer à la première installation, ou pour repartir de zéro.

### Terminal 2 : l'interface

```powershell
cd frontend
npm install
npm run dev
```

Sous Linux ou macOS (non testé), remplacer `.\.venv\Scripts\python` par `./.venv/bin/python`.

| Adresse | Contenu |
|---|---|
| http://localhost:5173 | L'application |
| http://localhost:8000/docs | La documentation interactive de l'API |

Pour les lancements suivants, seules les dernières commandes de chaque terminal sont nécessaires
(`uvicorn` et `npm run dev`).

## Comptes de démonstration

| Rôle | Email | Mot de passe |
|---|---|---|
| Gestion | admin@stockflow.bj | admin123 |
| Vente | vendeur@stockflow.bj | vendeur123 |

Des boutons sur la page de connexion remplissent ces identifiants. Le lien « Créer ma boutique »
permet de partir d'une boutique vide.

## Tests

```powershell
cd backend
.\.venv\Scripts\python -m pytest
```

17 tests couvrent l'authentification, les droits, les ventes et le stock, le tableau de bord,
la séparation des boutiques et le retrait d'un vendeur.

Pour vérifier les types et compiler l'interface :

```powershell
cd frontend
npm run build
```

## Structure du projet

```
stockflow/
├── backend/
│   ├── app/
│   │   ├── routers/     routes : auth, produits, ventes, tableau de bord
│   │   ├── models.py    tables de la base
│   │   ├── schemas.py   validation des données
│   │   ├── security.py  mots de passe et jetons
│   │   ├── deps.py      contrôle des accès
│   │   └── seed.py      données de démonstration
│   └── tests/
├── frontend/
│   └── src/
│       ├── components/
│       └── pages/
└── docs/                captures d'écran
```

## Configuration

Les valeurs par défaut conviennent à un usage local.

| Variable | Où | Rôle |
|---|---|---|
| `SECRET_KEY` | API | Clé de signature des jetons |
| `DATABASE_URL` | API | Adresse de la base de données |
| `CORS_ORIGINS` | API | Adresses autorisées à appeler l'API, séparées par des virgules |
| `VITE_API_URL` | Interface | Adresse de l'API, définie au moment de la compilation |

Les variables de l'API peuvent être placées dans un fichier `backend/.env`, qui est ignoré par Git.

## Limites actuelles

Le projet n'est pas prêt pour un usage en production :

- La clé secrète par défaut doit être remplacée par au moins 32 caractères aléatoires
- Les comptes de démonstration ne doivent pas exister sur une base contenant de vraies données
- Seul SQLite a été testé. PostgreSQL demanderait d'ajouter son pilote et de le tester
- Il n'y a pas d'outil de migration pour faire évoluer le schéma de la base
- Pas de confirmation d'email, de mot de passe oublié ni de limitation des tentatives de connexion
- La « journée » du tableau de bord est calculée en UTC, et non à l'heure du Bénin (UTC+1)

## Auteure

**Esther Winsou**, développeuse fullstack
[GitHub](https://github.com/esther010405) · [LinkedIn](https://www.linkedin.com/in/winsou-esther-4b1331355)

## Crédits

Photo de la page de connexion, également visible sur la capture : « A woman purchasing food stuff
from a provision store » par Umshushima,
[Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_woman_purchasing_food_stuff_from_a_provision_store.jpg),
licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr).
Image redimensionnée et recadrée. Cette licence s'applique à la photo, y compris à sa version modifiée.
