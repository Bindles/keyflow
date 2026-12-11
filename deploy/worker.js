/**
 * Sites entry point for the Keyflow release.
 *
 * The release is a static tree (the project site at `/`, the built app under
 * `/app/`). The assets binding already resolves directory indexes and `.html`
 * files, and it redirects a path like `/blog/index.html` to `/blog/`, so this
 * Worker must not rewrite those: a rewrite is a redirect loop.
 *
 * It does three things only:
 *   1. passes every normal request straight to the assets binding;
 *   2. on a 404 under `/app/`, answers with the app shell, so a deep link or a
 *      stale bookmarked path still boots the app;
 *   3. answers everything else with the binding's own 404.
 *
 * There is no server code, no database and no session: the app keeps its data
 * in the browser. Nothing here reads a request body or a header.
 */

export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request)
    if (response.status !== 404) return response

    const url = new URL(request.url)
    if (request.method !== 'GET' && request.method !== 'HEAD') return response
    if (!url.pathname.startsWith('/app/')) return response

    return env.ASSETS.fetch(new Request(new URL('/app/', url).toString(), request))
  },
}
