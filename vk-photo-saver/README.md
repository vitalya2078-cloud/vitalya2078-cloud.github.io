# VK Photo Saver — backend edition

The browser page no longer uses JSONP. It sends POST requests to a small Cloudflare Worker, which calls VK API server-to-server.

## Files
- `index.html` — GitHub Pages interface.
- `worker.js` — Cloudflare Worker backend.

## Required deployment step
GitHub Pages is static hosting and cannot execute `worker.js`. Deploy the Worker separately:

1. Sign in to Cloudflare and open **Workers & Pages**.
2. Create a Worker named `vk-photo-saver-api`.
3. Replace its starter code with the contents of `worker.js` from this folder.
4. In Worker settings, add the variable `ALLOWED_ORIGIN` with value `https://vitalya2078-cloud.github.io`.
5. Deploy. The endpoint will look like `https://vk-photo-saver-api.<your-subdomain>.workers.dev/api`.
6. Open the GitHub Pages app and paste that full endpoint into **Адрес серверной функции**.

## Use
1. Paste a user access token or the complete OAuth URL into the token field. The page extracts `access_token`.
2. Click **Проверить токен**.
3. Enter the community ID, load albums, choose one, and start copying.
4. The Worker permits only `users.get`, `photos.getAlbums`, `photos.get`, and `photos.copy`.

## Token handling
- The token is sent in the POST body over HTTPS, not in the browser URL or query string.
- The Worker does not store or log the token and does not forward VK `request_params`.
- The token exists in memory only for the request. Do not use a token from a service you do not trust.
- The Worker CORS policy accepts only the configured GitHub Pages origin.
- Do not share screenshots of the token field or network request details.

## Important
The Worker must be deployed before the page can call VK. A GitHub commit alone cannot create a running backend. Cloudflare deployment and a Worker URL are required. No VK token is needed in GitHub or Cloudflare settings.
