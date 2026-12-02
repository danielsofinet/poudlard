# Choixpeau & Chocogrenouilles

Invitation au marathon Harry Potter. Mobile first, 100% français.

- `index.html` — le site entier (pas de build, pas de dépendances)
- `img/` — les quatre portraits, WebP
- `worker/` — le petit backend Cloudflare qui partage les réponses

## Données

`index.html` cherche un backend dans cet ordre :

1. `ENDPOINT` (le Worker Cloudflare) — réponses partagées entre tout le monde
2. `claude.use("db")` — quand la page tourne comme artifact Claude
3. `localStorage` — mode solo, la page le dit clairement

## Déployer le backend

```sh
npx wrangler login
cd worker
npx wrangler d1 create poudlard          # copier le database_id dans wrangler.toml
npx wrangler d1 execute poudlard --remote --file=schema.sql
npx wrangler deploy
```
Puis coller l'URL du Worker dans `ENDPOINT`, en haut du `<script>` de `index.html`.
