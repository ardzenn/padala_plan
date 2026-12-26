# Put PadalaPlan online for free (Cloudflare Pages)

The app is only static files, so it needs no server and no paid plan.

## Option A: connect GitHub (updates itself)

1. Push the `no-server` branch to GitHub.
2. In the Cloudflare dashboard, create a **Pages** project and connect this repository.
3. Set the production branch to `no-server`, the build command to `npm run build`, and the output folder to `dist`.
4. Deploy. You get a free `your-project.pages.dev` address.

## Option B: upload by hand

1. Run `npm run build`.
2. Create a Pages project with **direct upload** and drop in the `dist` folder.

Do not add a `404.html`. Without one, Pages opens the app for addresses such as `/help` and `/privacy`.

## Before moving padalaplan.asia

- The current site runs on Railway and has accounts. Export any real records first. This version cannot read them.
- **Do not merge `no-server` into `main` while Railway deploys from `main`.** This branch has no Dockerfile or server, so that deployment would fail.
- Pick the final address before inviting families. Notebooks belong to one web address, so changing it later means each person must restore from a backup file.
