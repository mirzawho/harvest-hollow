# Telegram Mini App SDK — third-party artifact

Container distribution excludes `telegram-web-app.js` via `.dockerignore`; this notice alone is included.
An operator-supplied local SDK may be mounted read-only before startup, subject to its applicable rights.
Private GHCR hosting and removing a workflow gate do not establish redistribution permission.

`telegram-web-app.js` is an unmodified official download from:
https://telegram.org/js/telegram-web-app.js

Downloaded 2026-12-16; HTTP 200, application/javascript; 127,770 bytes.
SHA-256: baa788a6f686f4238db1b82ce8e76470930af7411b18b521ebb95a2c1480a267

The upstream artifact has no embedded copyright or license notice. Its original bytes/comments are retained.
This is Telegram's third-party code, not automatically covered by the game's MIT license. No standalone
redistribution permission has been established; owner clearance and any required notices remain necessary
before integration/release. This notice does not grant a license or replace Telegram's terms.

Follow-up review found an MIT license in Telegram's official SDK repository:
https://github.com/TelegramMessenger/TGMiniAppsJsSDK/blob/e086c60734519ff816c3af5cf95def3edd7d12fc/LICENSE
That commit's SDK is 56,926 bytes (SHA-256 fd5e505fa90dba9312fdc2fa679f5e340c2f38a7fddbf1db8b53b26b32139159),
not the 127,770-byte artifact packaged here. The connection of that license grant to this newer artifact
has not been established; no full-artifact MIT license or redistribution clearance is asserted by this notice.
CAT-013 remains open pending attributable permission/scope evidence and required notices for the current bytes.

Official terms reviewed: https://telegram.org/tos/bot-developers (especially sections 8 and 8.3).
Detailed provenance, terms review, runtime network audit and update instructions:
`docs/cat/telegram-sdk.md` in the source repository.
