# Interface languages in 2.0.0

The registry recognizes 61 locale identifiers. Recognition does **not** mean complete translation. Bosnian, Croatian and Serbian Latin/Cyrillic cover all 3,177 currently indexed keys. The 58 additional commercial-interface keys are also translated in German and Russian. Other non-English catalogues remain partial. All translations still need native-speaker linguistic review. Missing strings use the original English text. Builder PHP screens and JavaScript share the same local catalogue. The surrounding WordPress dashboard follows WordPress's own language rules. Authored documents, field values and starter-page content are not translated.

Automatic follows the WordPress user profile; the profile's site-default choice follows the site language. Follow site language ignores the profile language. Explicit language overrides both. The preference is saved per user and per site, across devices. Valid legacy browser choices migrate only when no account preference exists. Failed migration remains recoverable and displays a warning.

No translation service is called at runtime. `data/languages.json` defines identifiers, exclusions and aliases. Serbian supports Cyrillic (`sr`) and Latin (`sr_latn`). Albanian, Ukrainian, Latvian and Lithuanian resolve to English, as do unsupported identifiers. English uses source strings plus deliberate wording overrides.

## Audit and release check

Run from the plugin directory with Python 3:

```sh
python3 tools/check-localization.py --report coverage.json
python3 tools/check-localization.py --strict --report coverage.json
python3 tools/check-localization.py --strict --languages bs,hr,sr,sr_latn --report coverage-bcs.json
```

The ordinary audit reports missing strings; structural/placeholder errors return failure. Strict mode also fails for missing translations, unapproved unchanged strings and newly discovered unindexed keys. **Strict mode passes for `bs,hr,sr,sr_latn`; the all-language strict check still fails because other catalogues are incomplete.** Do not advertise complete translation of all recognized languages. `--refresh` updates the source-key index after interface changes; it does not generate translations. Add legitimate identical terms (for example brand names) to `data/translation-identities.json` after review. Never fill missing entries with English merely to make the audit pass.

The index combines historical keys with statically discovered JavaScript/PHP labels, tool descriptions, typography choices, module/style options, template metadata and reviewed dynamic keys in `data/language-dynamic-keys.json`. It is not an exhaustive visual inventory, and some historical/sample descriptors may be included. Counts below are coverage of this index, not a verified percentage of every interface screen. Dynamic strings may still need manual extraction. Automated checks do not certify translation quality.

## Translation sources and licence

Catalogues combine existing Digiter translations, new Digiter translations and matching strings from the official WordPress translation project, under GPL-2.0-or-later. WordPress translation contributors are credited for shared interface strings. Source: https://translate.wordpress.org/projects/wp/dev/ . Earlier imports were retrieved 2026-09-24 from `https://translate.wordpress.org/projects/wp/dev/{locale}/default/export-translations/?format=po`; only matching singular, non-contextual, non-fuzzy strings were imported. Some matches ignored case. Raw PO downloads are not bundled. Serbian Latin shares a Bosnian/Croatian base with Serbian wording; Cyrillic includes transliteration. Native-speaker review remains necessary.

## Indexed catalogue inventory

The current index contains 3,177 keys. English uses original source strings. “Review” means unchanged source wording not yet approved as a valid identical translation. Proper names, currency codes and reviewed loanwords may legitimately be identical. Bundled entries also include historical keys outside the current index.

| Locale | Bundled entries | Missing indexed keys | Unchanged needing review |
|---|---:|---:|---:|
| `en` | 162 | 0 | 0 |
| `ast` | 165 | 3012 | 1 |
| `az` | 162 | 3017 | 6 |
| `be` | 40 | 3139 | 0 |
| `bg` | 276 | 2903 | 0 |
| `br` | 77 | 3100 | 3 |
| `bs` | 3233 | 0 | 0 |
| `ca` | 295 | 2884 | 11 |
| `co` | 11 | 3166 | 0 |
| `cs` | 295 | 2884 | 6 |
| `cy` | 293 | 2886 | 3 |
| `da` | 289 | 2890 | 23 |
| `de` | 1117 | 2069 | 23 |
| `dsb` | 209 | 2968 | 5 |
| `el` | 288 | 2891 | 1 |
| `eo` | 286 | 2893 | 0 |
| `es` | 306 | 2875 | 4 |
| `et` | 287 | 2892 | 5 |
| `eu` | 265 | 2914 | 4 |
| `fi` | 295 | 2884 | 3 |
| `fo` | 107 | 3070 | 0 |
| `fr` | 317 | 2864 | 19 |
| `fur` | 133 | 3044 | 13 |
| `fy` | 272 | 2905 | 11 |
| `ga` | 161 | 3018 | 0 |
| `gd` | 134 | 3043 | 1 |
| `gl` | 293 | 2886 | 5 |
| `hr` | 3233 | 0 | 0 |
| `hsb` | 209 | 2968 | 5 |
| `hu` | 287 | 2892 | 2 |
| `hy` | 146 | 3033 | 1 |
| `ia` | 0 | 3177 | 0 |
| `is` | 179 | 3000 | 0 |
| `it` | 460 | 2730 | 16 |
| `ka` | 286 | 2893 | 0 |
| `lb` | 128 | 3051 | 6 |
| `lij` | 6 | 3171 | 0 |
| `mk` | 233 | 2946 | 0 |
| `mt` | 40 | 3139 | 2 |
| `nb` | 295 | 2884 | 8 |
| `nds` | 0 | 3177 | 0 |
| `nl` | 306 | 2875 | 24 |
| `nn` | 223 | 2956 | 5 |
| `oc` | 0 | 3177 | 0 |
| `pl` | 306 | 2875 | 7 |
| `pt` | 306 | 2875 | 13 |
| `rm` | 0 | 3177 | 0 |
| `ro` | 295 | 2884 | 17 |
| `ru` | 668 | 2522 | 1 |
| `rue` | 0 | 3177 | 0 |
| `sc` | 0 | 3177 | 0 |
| `sco` | 0 | 3177 | 0 |
| `sk` | 288 | 2891 | 10 |
| `sl` | 288 | 2891 | 3 |
| `sr` | 3233 | 0 | 0 |
| `sr_latn` | 3233 | 0 | 0 |
| `sv` | 295 | 2884 | 19 |
| `szl` | 103 | 3074 | 2 |
| `tr` | 295 | 2884 | 4 |
| `csb` | 0 | 3177 | 0 |
| `an` | 203 | 2974 | 6 |
