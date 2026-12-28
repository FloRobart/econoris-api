# Econoris

# Table des matières

<details>
<summary>Expand contents</summary>

- [Econoris](#econoris)
- [Table des matières](#table-des-matières)
- [Presentation](#presentation)
- [Fonctionnalites](#fonctionnalites)
- [Technologies utilisees](#technologies-utilisees)
- [Installation](#installation)
  - [Configuration](#configuration)
  - [Pour le développement](#pour-le-développement)
  - [Pour la production](#pour-la-production)
- [Autheur](#autheur)
- [Report de bug et suggestions](#report-de-bug-et-suggestions)
- [License](#license)

</details>

# Presentation

Econoris est une API web de gestion de finances personnelles. Elle permet de suivre ses depenses, ses revenus, ses investissements, ses horaires et bien d'autre chose.

Toute-fois, cette API n'est pas destinee à remplacer un logiciel de comptabilite professionel ni même l'application de votre banque. Elle est plutôt destinee à vous aider à mieux gerer vos finances personnelles, à suivre vos depenses, vos revenus, vos abonnements, vos investissements et autres.

# Fonctionnalites

- [x] Gestion des depenses
- [x] Gestion des revenus
- [x] Gestion des investissements
- [x] Gestion des abonnements
- [x] Gestion des horaires
- [x] Gestion automatique des revenues en fonction des horaires et du taux horaire
- [x] Gestion automatique des depenses en fonction des abonnements
- [x] Indice de satisfaction financière
- [x] Conseils financiers
- [x] Gestion des objectifs financiers
- [x] Gestion des prêts
- [x] Notifications push des navigateurs (rappels pour noter ses dépenses, argent disponible avant la fin du mois financier)

# Technologies utilisees

Econoris est une application web developpee avec les technologies suivantes :

- Langages :
  - [JavaScript (TypeScript)](https://developer.mozilla.org/fr/docs/Web/JavaScript)
  - [*HTML*](https://developer.mozilla.org/fr/docs/Web/HTML)
  - [*CSS*](https://developer.mozilla.org/fr/docs/Web/CSS)
- Frameworks et librairies :
  - [ExpressJS](https://www.npmjs.com/package/express)
  - [dotenv](https://www.npmjs.com/package/dotenv)
  - [node postgres](https://www.npmjs.com/package/pg)
- Base de donnees :
  - [PostgreSQL](https://www.postgresql.org/)
- Deployement :
  - [Docker](https://www.docker.com/)

# Installation

## Configuration

La configuration est dans le fichier `.env`, créé à partir de `.env.example`. Il a la même structure en développement et en production, et il ne contient **aucune valeur privée**.

La **configuration publique** est préremplie avec les valeurs de production d'Éconoris. Elle se change sans reconstruire l'image :

| Variable | Rôle |
| --- | --- |
| `APP_ENV` | `prod` ou `dev` : `dev` affiche plus de logs et expose Swagger. Forcé à `prod` par `docker-compose.yml`. |
| `LOG_FORMAT` | Format des logs de [morgan](https://www.npmjs.com/package/morgan) (`combined`, `dev`, `short`...). |
| `REQUEST_LIMIT_PER_SECOND` | Nombre de requêtes autorisées par seconde et par adresse IP, en moyenne sur la durée ci-dessous : un nombre entier. |
| `REQUEST_LIMIT_TIME` | Durée sur laquelle ces requêtes sont comptées, par exemple `15min` ou `1h`. |
| `AUTH_APP_URL` | Adresse du serveur d'authentification, FlorAccess. |
| `CORS_ALLOWED_ORIGINS` | Adresses des sites qui ont le droit d'appeler l'API depuis un navigateur, séparées par des virgules. |
| `VAPID_SUBJECT` | Contact donné aux services de notifications des navigateurs : une adresse `mailto:` ou `https:`. |
| `APP_PORT` | Facultatif, à ajouter au besoin : le port de l'API, `80` par défaut. |

Les **valeurs privées** sont chacune seule dans son fichier. Le `.env` ne contient que le chemin de ces fichiers :

| Variable | Contenu du fichier |
| --- | --- |
| `DB_URI_FILE` | L'adresse de la base : `postgresql://user:password@host:5432/database`. Les caractères spéciaux du mot de passe doivent être encodés (`@` s'écrit `%40`). |
| `VAPID_PRIVATE_KEY_FILE` | La clé privée VAPID, qui signe les notifications des navigateurs. Facultative : sans elle, seules ces notifications sont désactivées. ⚠️ Ne jamais la changer : tous les navigateurs déjà abonnés cesseraient de recevoir les notifications. |

L'API ne démarre pas si une valeur obligatoire manque, si un fichier est introuvable ou si son contenu est invalide : le message d'erreur donne le nom de la variable en cause, jamais la valeur.

## Pour le développement

1. Démarrer la base de données, depuis le dépôt [econoris-database](https://github.com/FloRobart/econoris-database) (voir son README) :

    ```bash
    docker compose -f docker-compose.dev.yml up -d
    ```

2. Démarrer le serveur d'authentification [FlorAccess](https://github.com/FloRobart/floraccess-api), sur le port `26001`.

3. Créer le fichier `.env` :

    ```bash
    cp .env.example .env
    ```

    Puis y mettre les valeurs de développement :

    ```bash
    APP_ENV=dev
    APP_PORT=26002
    AUTH_APP_URL=http://localhost:26001
    CORS_ALLOWED_ORIGINS=http://localhost:26003

    DB_URI_FILE=./secrets/db_uri
    ```

4. Créer le fichier de l'adresse de la base dans le dossier `secrets/`, ignoré par git :

    ```bash
    mkdir -p -m 700 secrets
    ```

    ```bash
    echo 'postgresql://econoris:postgres@localhost:5432/econoris' > secrets/db_uri
    ```

5. Démarrer l'API, qui redémarre ensuite à chaque modification des sources. Soit directement sur la machine :

    ```bash
    npm install
    ```

    ```bash
    npm run dev
    ```

    Soit dans Docker, qui installe lui-même les dépendances. Dans un conteneur, `localhost` désigne le conteneur lui-même : deux adresses changent, `econoris-database` à la place de `localhost` dans `secrets/db_uri`, et `AUTH_APP_URL=http://host.docker.internal:26001` dans le `.env`. Si `id -u` et `id -g` ne répondent pas `1000`, ajouter aussi leurs résultats au `.env`, dans `HOST_UID` et `HOST_GID` :

    ```bash
    npm run dev-docker
    ```

6. L'API est accessible à l'adresse `http://localhost:26002`, et sa documentation Swagger à l'adresse `http://localhost:26002/api-docs`.

Vérifier le typage et lancer les tests, qui n'ont besoin ni du `.env` ni de la base :

```bash
npm run typecheck
```

```bash
npm test
```

## Pour la production

En production, [econoris-wrapper](https://github.com/FloRobart/econoris-wrapper) déploie l'API avec le reste de l'écosystème : il remplit le `.env`, crée les valeurs privées, applique les migrations de la base, puis démarre l'API. Voir son README.

Pour lancer ce dépôt seul, une fois la base déployée :

1. Créer le `.env` à partir de `.env.example`. Les chemins des fichiers sont relatifs au dossier de `docker-compose.yml`, par exemple `DB_URI_FILE=./secrets/db_uri`.

2. Créer les deux fichiers. L'API se connecte à la base avec le rôle `econoris_api`, créé par `econoris-database`. Pour ne pas utiliser les notifications des navigateurs, laisser le fichier de la clé VAPID vide. Le dossier protège les fichiers sur l'hôte ; les fichiers restent lisibles, car le conteneur les lit avec un utilisateur non-root :

    ```bash
    chmod 700 secrets
    ```

    ```bash
    chmod 644 secrets/*
    ```

3. Récupérer l'image, puis démarrer. L'API ne publie aucun port : elle est joignable à travers le reverse proxy, par le réseau `econoris-api-net` :

    ```bash
    docker compose pull
    ```

    ```bash
    docker compose up -d
    ```

# Autheur

Econoris est un projet open-source developpe uniquement par [Floris Robart](https://florobart.github.io/)

# Report de bug et suggestions

Si vous decouvrez une erreur, quelquelle soit, cela peut êgre une faute de frappe ou d'orthographe, une erreur de calcul, une erreur de conception, un bug qui empêche le bon fonctionnement de l'application, ou tout autre problème, Merci de me le signaler par mail à l'adresse [contact@econoris.fr](mailto:contact@econoris.fr). Toutes les erreurs, quelque soit leur nature ou leur importance, seront traitees le plus rapidement possible.

Si vous avez une une **suggestion**, une **idee**, une **amelioration**, ou une **demande de fonctionnalite**, merci de me la communiquer par mail à l'adresse [contact@econoris.fr](mailto:contact@econoris.fr). Toutes les suggestions, quelque soit leur nature ou leur importance, seront etudiees et prises en compte dans la mesure du possible.

# License

Econoris est un projet open-source sous licence [GNU General Public License v3.0](https://opensource.org/licenses/GPL-3.0).
