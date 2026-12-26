# Security and privacy notes

PadalaPlan has no server, account, or database. Each phone keeps its own notebook in browser storage.

## Where data goes

| Data | Where it is |
| --- | --- |
| Notebook and receipt photos | `localStorage` on that device (`padalaplan.notebook.v2`) |
| Update links | In the URL after `#`, which browsers do not send to the web host. The chat app does see the full link. |
| Backup files | Wherever the user saves them. Not encrypted. |
| Exchange rates | Fetched from `open.er-api.com`. No household data is sent. |

## Known limits

- Anyone who has an update link can read it. Links cannot be revoked and do not expire.
- Updates are not signed. Someone who has a household's link could make a fake one. The app always shows the changes before saving, and never calls records "verified".
- Losing the phone or clearing browser data loses the records unless there is a backup file.
- Anyone who can unlock the phone can open the notebook.

## Protections in the code

- Links, backups, and stored data are checked field by field in `src/utils/notebook.ts`. Bad rows are dropped.
- Links have a size limit after decompression.
- `public/_headers` sets a Content Security Policy that only allows this site and the exchange-rate service.
- Merge rules are in `src/utils/mergeUpdate.ts` and are covered by `npm test`.
