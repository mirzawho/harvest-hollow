# Persian localization glossary

Use natural Iranian Persian (`fa-IR`): warm, concise and friendly, without gendering the player.
Prefer clear verbs over literal English phrasing. Technical identifiers and catalog keys stay unchanged.
See [localization.md](localization.md) for the loading and fallback contract.

## Core terminology

| English | Persian |
|---|---|
| farm / farmer | مزرعه / کشاورز |
| partner | هم‌بازی |
| level | سطح |
| XP / experience | تجربه |
| coin / Acorn / heart | سکه / بلوط / قلب |
| barn | انبار |
| farmhouse | خانهٔ مزرعه |
| market / Market Stand | بازار / غرفهٔ بازار |
| order / orders | سفارش / سفارش‌ها |
| journal | دفتر |
| goal / quest | هدف / مأموریت |
| seed / crop | بذر / محصول زراعی |
| plot | کرت |
| plant / harvest / water | کاشتن / برداشت کردن / آبیاری کردن |
| workshop / recipe | کارگاه / دستور ساخت |
| feed / Feed Mill | خوراک / آسیاب خوراک |
| compost / fertilizer | کمپوست / کود |
| ribbon / blue ribbon | روبان / روبان آبی |
| County Fair | نمایشگاه شهرستان |
| River Barge | بارج رودخانه |
| Golden Hour | ساعت طلایی |
| build / upgrade | ساخت‌وساز / ارتقا |
| settings / language | تنظیمات / زبان |
| save / load | ذخیره / بارگذاری |
| ready / locked | آماده / هنوز باز نشده |
| finish now | تکمیل فوری |
| invite link / personal farm link | پیوند دعوت / پیوند شخصی مزرعه |
| Mabel / Grandma Hazel / Harvey | میبل / مادربزرگ هیزل / هاروی |

Keep proper names consistent across catalogs, letters and content overlays. The **Harness Hollow**
brand and its illustrated wordmark remain original. Do not translate player-written names or messages.

## Writing and punctuation

- Use Persian **ی** and **ک**, not Arabic **ي** and **ك**.
- Use a real half-space, **U+200C (ZWNJ)**: `می‌شود`، `نمی‌توانی`، `هم‌بازی`، `سفارش‌ها`،
  `ساخت‌وساز`. Do not substitute spaces, hyphens or invisible direction marks for half-spaces.
- Use Persian punctuation in prose: `،` (comma), `؛` (semicolon), `؟` (question mark),
  `«…»` (quotation marks), and `…` (ellipsis). No space before punctuation; one space after it.
  A full stop and colon are appropriate where needed.
- Write ezafe after ه as in `خانهٔ مزرعه` and `ذخیرهٔ قبلی`. Avoid unnecessary diacritics.
- Keep labels short without sacrificing meaning; let Persian words wrap normally rather than splitting their letters.
- Preserve placeholder names and syntax, including `{n}`, `{item}` and `{q:float}`.
  Reorder whole phrases naturally; never translate a key, URL, code or keyboard shortcut.

## Counts, numbers and dates

- **Count nouns stay singular with quantities**, including zero and large values:
  `۰ سکه`، `۱ سکه`، `۱۲ سکه`؛ `۳ تخم‌مرغ`، not `۳ تخم‌مرغ‌ها`.
  Plural category headings such as `سفارش‌ها` are still natural. Persian has no grammatical gender.
- Format runtime values through the shared `Intl`-based helpers (`fmtNum`, `fmtDec`, `fmtShort`,
  `fmtPct`, `fmtDuration`, `fmtDate`), not digit replacement or string parsing. Use Persian digits
  `۰۱۲۳۴۵۶۷۸۹` for localized display; locale-aware grouping and decimal separators come from `fa-IR`.
- Persian prose uses `٪` for percentages. Keep signs, quantities, ratios and their units readable
  in RTL; prefer structured, isolated runs rather than reversing characters.
- Durations use `ثانیه`، `دقیقه`، `ساعت`، `روز`; keep a number with its unit using a non-breaking
  space where appropriate. A duration is elapsed time, not a calendar conversion.
- Dates use **`fa-IR` and its default Persian (Solar Hijri) calendar for display**.
  Honor the supplied farm time zone. Do not force Gregorian display merely because timestamps are Gregorian-based.
  This does **not** change the farm scheduler, week/day boundaries, event times, timestamps or save format.
- URLs, invite tokens, protocol IDs, port numbers, command examples and user-authored text retain their
  original characters. Never parse a displayed Persian date or number back into game logic.

## RTL and font

Use native RTL layout only on interface surfaces, with scoped CSS and logical properties.
Keep mixed Latin/Persian text, player names and links directionally isolated as needed;
do not add bidi controls throughout catalog strings to compensate for layout defects.
The farm world, camera, controls and original artwork do not mirror.

Use the self-hosted **Vazirmatn v33.003 variable WOFF2**, licensed under **SIL OFL 1.1**.
Check connected letter shaping, half-spaces and punctuation at phone sizes as well as desktop.
No external translation or font service is part of Persian localization.
