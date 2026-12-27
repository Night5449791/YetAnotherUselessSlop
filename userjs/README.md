# Universal Auto Unlock

Userscript that automates link-unlock pages: Work.ink, Linkvertise, LootLabs, and similar hosts listed in `@match`.

## Install

1. Install Tampermonkey (or Violentmonkey) in your browser.
2. Add `universal-auto-unlock.user.js` from this folder.
3. Open a supported unlock link. The script runs at `document-start`.

## Language

UI text follows browser language (`navigator.languages` / `navigator.language`). Any `zh`, `cmn`, or `yue` locale uses Chinese; all others use English. No manual switch is needed.

## Configuration

Top-level `CONFIG` object:

| Key | Default | Meaning |
| --- | --- | --- |
| `wait` | `5` | Seconds to wait before requesting the remote bypass. |
| `SecureMode` | `true` | Forces `wait` to `15` seconds. |
| `Patch_UI_Detections` | `false` | Reduces UI visibility on Work.ink. |
| `REFParamtr` | `"UAU_IDENTIFIER"` | `GM_*` key used to pass the unlock result. |
| `verbose_Api` | `true` | Adds `verbose=true` to remote bypass requests. |
| `RUN_IN_VMS` | `false` | Allows execution inside frames / sandboxes. |
| `LootLabs` | `true` | Enables the LootLabs client-side handler. |
| `WorkInk` | `true` | Enables the Work.ink client-side handler. |
| `UVersion` | `"V3.5 MODIFIED"` | Version tag sent to the Work.ink backend. |
| `CS_Workink_HST` | `"https://work-direct.ink"` | Work.ink SSE backend host. |

## How it works

- **Work.ink**: hooks `WebSocket` at document-start to capture the `monocleAssessment` token, redirects to `https://work.ink/cdn-cgi/trace?...`, then relays WebSocket frames through `work-direct.ink` SSE until a destination URL arrives. Requires a work.ink `customerToken` in `localStorage`; if missing or expired, the overlay prompts for email + Turnstile + email code to create one.
- **LootLabs**: intercepts `/tc` responses, handles the captcha iframe, and decrypts the destination returned by the WebSocket.
- **Linkvertise / other remote hosts**: waits `CONFIG.wait` seconds, then calls `https://trw.lat/api/bypass` and walks the returned SSE stream; on success stores the result and finishes on `/cdn-cgi/trace`.
- **Red-Square / kys.linkvertise VM pages**: bridges `GM.xmlHttpRequest` from the page context to `http://de1.bot-hosting.cloud:25742` (`/api/v1/securityFileID`, `/api/brick/BypassVM`) to fetch the VM file and follow the bypass stream, with toast notifications.

## License

MIT. Derived from upstream Work.ink / LootLabs / Linkvertise bypass code by A.J Yates; see source comments for attribution.
