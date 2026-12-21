# Deploy Iwasea

Iwasea uses one OpenAI-compatible Chat Completions endpoint, configured entirely on the server. Exact parallels and covered compositions do not call the model. With no API settings the documented reading layer remains available.

## 1. Set the API details

Use the host's secret manager or copy `.env.example` to the ignored `.env` on the server. Set these three values:

| Variable | Meaning |
| :--- | :--- |
| `TANGUT_LLM_BASE_URL` | HTTPS API base, without `/chat/completions`. Loopback HTTP also works for local service. |
| `TANGUT_LLM_MODEL` | Exact model ID returned by this gateway, not a UI display label. |
| `TANGUT_LLM_API_KEY` | Bearer credential for that gateway; omit only for a service that does not require authorization. |

By default, a preview password gates the site. With `IWASEA_PUBLIC_READING=1`, offline reading is public and a model-backed sentence requires that password unless you explicitly enable anonymous model use.\n\nKeys belong in environment secrets, never in browser code, command-line arguments, Git or chat. On Unix, use owner-only permissions for a secret file (`chmod 600 .env`). Choose an independent login password with at least 16 characters for `IWASEA_PREVIEW_PASSWORD`; the preview username is `iwasea`. Do not reuse the gateway key here.

**Example server configuration.** Replace the placeholder URL and model ID with values from your gateway.

```dotenv
TANGUT_LLM_BASE_URL=https://gateway.example/v1
TANGUT_LLM_MODEL=your-model-id
TANGUT_LLM_API_KEY=
IWASEA_PREVIEW_PASSWORD=
```

Add credentials only in the server environment. A preview password is only for private deployments.

For gateways that support a model catalogue, verify the key and model ID without sending a translation:

```sh
npm run check:provider
```

This calls authenticated `GET /models` only and prints no key. If another compatible gateway provides completions without a list endpoint, configure an exact model ID from that gateway's documentation and use a model-assisted translation check instead.

## 2. Run a private preview

**Node.js 22+ host:** `npm start`. No package installs or local inference processes are needed. Set `HOST=0.0.0.0` only for a managed HTTPS ingress; let the host supply `PORT` or use port 3000. On a VPS use the default loopback bind behind an HTTPS reverse proxy on the same machine, preserving the original Host header. Allow 90 seconds for the translation request. For a loopback application behind a trusted HTTPS reverse proxy, set `IWASEA_HTTPS_HOST` to the exact public hostname (no scheme or path) and have the proxy overwrite `X-Forwarded-Proto`. Iwasea will redirect that hostname’s HTTP requests to HTTPS and leave the loopback health check alone. Do not trust an Internet-facing client to set this header.

**Docker on a VPS:** leave `HOST` unset in the env file; the container listens on all interfaces internally. Expose the host port only on loopback and terminate HTTPS at a reverse proxy.

```sh
docker build -t iwasea:preview .
docker run -d --name iwasea --restart unless-stopped \
  -p 127.0.0.1:3000:3000 --env-file .env iwasea:preview
docker exec iwasea node scripts/check-provider.mjs
```

The unauthenticated `GET /healthz` is for server health only, not model inference. A model-enabled application may not bind outside loopback without a preview password. A reverse proxy in front of a loopback app should still preserve the preview login, and Basic authentication must be carried over HTTPS, not public plaintext HTTP.

## 3. Optional: anonymous model use

To publish AI translation with no visitor sign-in, keep the key server-side and add `IWASEA_PUBLIC_MODEL=1`. This mode requires `IWASEA_PUBLIC_READING=1`, a loopback bind and an exact `IWASEA_HTTPS_HOST` behind a trusted local Cloudflare ingress. The proxy must set `X-Forwarded-Proto` and `CF-Connecting-IP`; direct loopback requests and unverified clients can still read locally but cannot trigger model calls. A preview password, if left in the environment, is ignored in this mode.

Use a single Iwasea process with a persistent private state directory. With systemd, add `StateDirectory=iwasea` and `StateDirectoryMode=0700` to the service. Systemd then supplies `STATE_DIRECTORY`. On a non-systemd host that implements the same loopback and trusted proxy boundary, set `STATE_DIRECTORY` to an existing writable private directory. Do not share a provider grant across multiple independent public instances without an overall upstream quota. An accounting failure disables only model calls.

The site allows up to **60 provider attempts per UTC day** across all visitors, including failures and retries. Each client network is limited to **12 attempts per UTC day** and **three new drafts per 15-minute window**; the whole site admits **10 new drafts per window** and two simultaneous drafts. A client may run one at a time. IPv6 clients share a bucket by /64. The counters persist across restarts; raw addresses and translation inputs are not stored in them. Offline passages and known compositions do not use these limits. For a public release, check the provider's terms and let visitors know that unrecognized text and supporting dictionary context are sent to the configured provider.

## 4. Check the translation path

1. Run `npm test`. The tests use simulated completions and a real local HTTP mock, not the configured API key.
2. After authorization to send an input, test **Tangut → English** with `𘌽𗍊𗔘𗧓：`. An inferred answer should display **Model-assisted translation**. Compare it to *Thus have I heard:* rather than counting any HTTP success as a translation.
3. Exercise the other three directions with independent unstored sentences. Verify an offline control such as **母亲不骑马。**, which must not consume model quota.

Iwasea requests a JSON object and can fall back to a plain chat prompt if a compatible API does not implement JSON mode. It only uses the final response content, not a reasoning trace or tool call. Authentication, unknown models, quota exhaustion, timeouts and unreadable answers get distinct statuses. The private preview permits two concurrent drafts and 24 model-starting requests per 15 minutes; offline results remain available. An unrecognized source and the selected evidence are sent to your configured gateway. Before allowing public use, review the gateway's terms and add explicit visitor consent and per-user usage limits.
