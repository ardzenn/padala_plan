# PadalaPlan by ZENYX

A free, private padala notebook for OFWs and their families. No server, no accounts, no running cost.

## How it works

1. The sender logs a padala, or pastes a Wise, Remitly, or GCash message.
2. The app splits it into bills, ipon, and allowance.
3. The sender shares an update link on Messenger or Viber. The link itself carries the data.
4. The family opens it, marks bills paid, and sends a link back. The sender's app shows the changes and adds them.

Each phone keeps its own copy. Updates are not automatic, so someone has to send the link. PadalaPlan does not move money, connect to banks, or verify payments.

## Run it

Requires Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the static site into `dist/` |
| `npm run preview` | Serves the build locally |
| `npm test` | Tests links, merging, and backups |
| `npm run test:e2e` | Tests two phones in real Chrome (build first) |

Set `VITE_PUBLIC_URL` at build time if shared links should use a different address from the one the app is opened on.

## More

- [Put it online for free](docs/DEPLOY-FREE.md)
- [Security and privacy notes](docs/SECURITY.md)
- [Native Android and iOS builds](docs/MOBILE-RELEASE.md) (optional, untested with this version)

`docs/beta/` was written for a different, account-based version and does not match this app.
