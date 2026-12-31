# Universal Auto Unlock

Userscript that automates link-unlock pages: Rekonise, Work.ink, Linkvertise, LootLabs, and similar hosts listed in `@match`.

## Install

1. Install Tampermonkey (or Violentmonkey) in your browser.
2. Add `universal-auto-unlock.user.js` from this folder.
3. Open a supported unlock link. The script runs at `document-start`.

## Language

UI text follows browser language (`navigator.languages` / `navigator.language`). Any `zh`, `cmn`, or `yue` locale uses Chinese; all others use English. No manual switch is needed.

## UI

Rekonise, Work.ink, LootLabs, Linkvertise, and the remote bypass flow use the centered, auto-sized status panel (`universal-auto-unlock-panel`, max 560px wide, never fullscreen): provider title, progress badge, status line, step list, inline captcha area when needed, and result links. It can be closed with `×`. The VM bridge keeps its compact toast notifications.

## Configuration

Top-level `CONFIG` object:

| Key | Default | Meaning |
| --- | --- | --- |
| `wait` | `0` | Seconds to wait before requesting the remote bypass. |
| `interval` | `500` | Legacy polling interval value. |
| `Patch_UI_Detections` | `false` | Legacy Work.ink UI visibility flag. |
| `REFParamtr` | `"UAU_IDENTIFIER"` | Legacy `GM_*` value key. |
| `verbose_Api` | `true` | Adds `verbose=true` to remote bypass requests. |
| `RUN_IN_VMS` | `false` | Allows execution inside frames / sandboxes. |
| `LootLabs` | `true` | Enables the LootLabs client-side handler. |
| `WorkInk` | `true` | Enables the Work.ink client-side handler. |
| `localLinkvertise` | `true` | Uses local Linkvertise GraphQL auto-complete and skips remote bypass. Set `false` to use the remote service. |
| `UVersion` | `"V3.5 MODIFIED"` | Version tag sent to the Work.ink backend. |
| `CS_Workink_HST` | `"https://work-direct.ink"` | Work.ink SSE backend host. |

## How it works

- **Rekonise**: watches the unlock detail page steps, moves/hovers/clicks action buttons with human-like timing, opens/solves the final CTA, captures the result link or snippet, and shows progress in the status panel.
- **Work.ink**: reads the `monocle` token from the hidden `form.monocle-enriched input[name="monocle"]` field (with a `WebSocket` hook as fallback), resolves the user ID from the page HTML or the base62 path segment, builds the `wss://work.ink/_api/v2/ws` URL, redirects to `https://work.ink/cdn-cgi/trace?...`, then relays WebSocket frames through `work-direct.ink` SSE until a destination URL arrives. Requires a work.ink `customerToken` in `localStorage`; if missing or expired, a login dialog prompts for email + Turnstile + email code.
- **Linkvertise**: when `localLinkvertise` is `true`, calls the local GraphQL `getContent` / `completeTask` flow, finds the page's GraphQL endpoint, displays steps in the status panel, and navigates straight to the result when done.
- **LootLabs**: intercepts `/tc` responses, handles the captcha iframe inside the status panel, and decrypts the destination returned by the WebSocket, then shows a Continue button.
- **Other remote hosts**: waits `CONFIG.wait` seconds, calls `https://trw.lat/api/bypass` and reads the SSE stream, showing progress/result in the status panel and opening the result in a new tab.
- **Red-Square / kys.linkvertise VM pages**: bridges `GM.xmlHttpRequest` from the page context to `https://trw.lat` (`/api/v1/securityFileID`, `/api/brick/BypassVM`) to fetch the VM file and follow the bypass stream.

## License

MIT. Derived from upstream Work.ink / LootLabs / Linkvertise bypass code by A.J Yates; see source comments for attribution.
