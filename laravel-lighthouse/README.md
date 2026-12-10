# API Blog avec Laravel Lighthouse

Ce sous-projet est autonome : il ne partage ni le code Node.js ni la base
MongoDB. Il recree le schema du blog avec Laravel 13, Lighthouse 6, Eloquent et
SQLite.

## 1. Prerequis et installation

- PHP 8.3 ou plus recent
- Composer
- Extensions PHP `pdo_sqlite` et `sqlite3`

Le projet et ses dependances sont deja installes. Pour le reinstaller depuis un
clone :

```powershell
cd "D:\Technologies pour les applications client _ serveur\ApiApollo\laravel-lighthouse"
composer install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if (-not (Test-Path database\database.sqlite)) {
    New-Item -ItemType File -Path database\database.sqlite | Out-Null
}
```

Genere la cle Laravel une seule fois pour une nouvelle installation, puis cree
les tables :

```powershell
php artisan key:generate
php artisan migrate
```

La cle `APP_KEY` sert aussi a signer les JWT de cette application. La regenerer
invalide les tokens emis precedemment. Elle est differente des secrets du
backend Node.js.

## 2. Base de donnees

La configuration utilise SQLite (`DB_CONNECTION=sqlite`) et le fichier
`database/database.sqlite`. La base Laravel est independante de la base MongoDB
du backend Node.

Les migrations definissent :

- `users` : `username`, `email`, `password`
- `posts` : `title`, `content`, `author_id`
- `comments` : `content`, `author_id`, `post_id`

Les cles etrangeres suppriment les articles ou commentaires lies lorsqu'un
utilisateur ou un article est supprime.

## 3. Schema GraphQL et resolvers

Le schema Lighthouse se trouve dans `graphql/schema.graphql`. Il expose les
types `User`, `Post`, `Comment`, `AuthPayload`, les requetes de lecture et les
mutations `register`, `login`, `createPost`, `updatePost` et `deletePost`.

Les resolvers personalises sont dans `app/GraphQL/Queries` et
`app/GraphQL/Mutations`. Les relations Eloquent sont definies dans
`app/Models`. Les requetes `posts` sont triees par date decroissante et
acceptent `page` (minimum 1) et `limit` (de 1 a 50).

L'authentification lit `Authorization: Bearer <JWT>`. Les champs `me`,
`createPost`, `updatePost` et `deletePost` utilisent l'utilisateur fourni par
le guard JWT Laravel. Seul l'auteur peut modifier ou supprimer son article.

## 4. Valider et tester

```powershell
php artisan lighthouse:validate-schema
php artisan test
```

Les tests utilisent une base SQLite en memoire et `RefreshDatabase`; les
utilisateurs, articles et commentaires de test ne restent pas dans la base.
Ils couvrent l'inscription, la connexion, la creation protegee, les relations,
la pagination et les permissions de modification/suppression.

## 5. Lancer et tester avec Apollo Sandbox

```powershell
php artisan serve --port=8000
```

Dans Apollo Sandbox, choisis `http://127.0.0.1:8000/graphql`. Ce port distinct
permet de garder le serveur Node sur `http://localhost:4000/graphql`.

Inscription :

```graphql
mutation Register($input: RegisterInput!) {
  register(input: $input) {
    token
    user {
      id
      username
      email
    }
  }
}
```

Variables :

```json
{
  "input": {
    "username": "demo",
    "email": "demo@example.com",
    "password": "<mot de passe de test>"
  }
}
```

La reponse contient un token; pour les requetes protegees, utilise
`Authorization: Bearer <token>` dans les headers Sandbox. Exemple de connexion :

```graphql
mutation Login($email: String!, $password: String!) {
  login(email: $email, password: $password) {
    token
    user {
      username
    }
  }
}
```

Exemple de lecture avec relations :

```graphql
query {
  posts(page: 1, limit: 5) {
    title
    author {
      username
    }
    comments {
      content
      author {
        username
      }
    }
  }
}
```

## Erreurs courantes

- **Base SQLite introuvable :** cree `database\database.sqlite`, puis lance
  `php artisan migrate`.
- **Schema invalide :** lance `php artisan lighthouse:validate-schema` et
  corrige le champ ou la directive indiquee.
- **`UNAUTHENTICATED` :** refais `login` et envoie le token retourne avec le
  prefixe exact `Bearer `.
- **Token invalide apres une nouvelle cle :** reconnecte-toi; un token signe
  avec une ancienne `APP_KEY` ne peut plus etre verifie.
- **Port deja utilise :** lance `php artisan serve --port=8001` et change
  l'endpoint Sandbox en consequence.
