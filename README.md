# movrax60

A small CTF team site with server-rendered results and profiles. The [implementation plan](design/plan.md) covers the layout, team logo, data sources and release checks.

## Run locally

```sh
npm ci
npm run dev
```

Use `npm run build` and `npm start` for the production build. The repository uses the Vercel Next.js preset. Run `npm test` for the browser checks with Google Chrome installed.

## Edit the design and content

### Homepage

The intro, ranked finishes, roster and contact links are in [app/page.tsx](app/page.tsx). The homepage takes the best ten finishes in the top 50 from [app/results.tsx](app/results.tsx). The full archive supports event search and year filtering. Old Field notes links lead to the archive.

The header and introduction share [the flat logo](public/scenes/team-logo.webp). The original mascot artwork is in [design/original.png](design/original.png).

### Content

- Edit `records.json` for results, member details, and contacts. Add URLs to enable the Telegram, Discord, and email links. The spotlight supplies the featured Hack The Box result. Keep other Hack The Box competitions in `htb.competitions` and practice, playgrounds and after parties in `htb.sessions`. Omit missing years and scores. The archive records team finishes.

### Add a member

Add an object to the `members` array in `records.json`. For a local photo, put the file in `public/members/` and use its site-relative URL.

```json
{
  "name": "Vera Tide",
  "bio": "I enjoy reversing challenges.",
  "image": "/members/vera-tide.webp"
}
```

Use `handle` by itself to display a handle, or add it alongside `name` to keep the profile URL stable if the display name changes. Give members distinct handles if their names would produce the same URL. Without a photo, the site generates a pixel portrait from the player ID. The `profile` field can point to the member’s CTFtime page.

Edit your entry in the `members` array of [records.json](records.json). Use `name`, `bio` and `image` for your display name, biography and avatar. Set `specialities` to a list such as `["Web", "Rev"]`. Add HTTPS addresses to `links` under any label, such as `"Portfolio": "https://example.org"`. Blank links stay hidden. On sites with published admin content, edit the regular roster fields in the admin panel. Specialities and links always come from the matching handle in `records.json` after deployment.

## Credits

The admin paper texture uses [Grey Plaster 02 by Poly Haven](https://polyhaven.com/a/grey_plaster_02), released under CC0. Artwork, asset credits and build recipes for the retired cinematic designs are preserved in Git at `eef26b0`.

## Site administration

Open `/admin/` to manage the team, roster, competition archive, spotlight, contact links, share image, and per-page search metadata. Edits across sections form one draft. **Publish changes** validates and saves them together. Other visitors see the published version on their next page load. Concurrent editors receive a conflict message if their starting version is stale.

Set `ADMIN_PASSWORD` to a long, randomly generated secret in the server environment (or in `.env.local` locally). Restart the app after changing it. Changing the password invalidates existing sessions. Production sessions use HTTPS cookies.

On a persistent Node server, published revisions are stored in `.site-content/`. Set `CONTENT_DIRECTORY` to a persistent volume when running in a container. On Vercel, configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` with write access. Use separate databases or set `CONTENT_REDIS_KEY` for preview and production environments. Until the first publish, the site uses the bundled records and defaults.
