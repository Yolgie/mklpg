# MKL·PW — Multi-Keyboard-Layout Password Generator

A single-file, fully offline-capable password generator that only uses characters which produce the **same output on the same physical key** across two keyboard layouts simultaneously.

Useful when you need a password you can type correctly regardless of which layout your system or muscle memory is set to — for example on a machine that may be configured with a different layout than your own, or when switching between QWERTY and Dvorak, or on machine startup LUKS password entry where only QWERTY is available.

**Live:** [yolgie.github.io/mklpg/](https://yolgie.github.io/mklpg/)

---

## How it works

Every keyboard layout maps physical keys to characters differently. This tool computes the **intersection**: characters where pressing the same physical key in the same shift state produces the same output on both the primary layout (US QWERTY) and the chosen secondary layout.

Example — the physical `A` key on a US Qwerty Keyboard:
| Layout | Unshifted | Shifted |
|---|---|---|
| US QWERTY | `a` | `A` |
| Dvorak | `a` | `A` |
| QWERTZ | `a` | `A` |
| AZERTY | `q` | `Q` |

`a` / `A` survive the QWERTY ∩ Dvorak and QWERTY ∩ QWERTZ intersections, but not QWERTY ∩ AZERTY.

The resulting charset is shown as coloured pills before the password list and updates live whenever the secondary layout changes.

---

## Features

- **Configurable secondary layout** — Dvorak, Colemak, Colemak-DH, Workman, legacy French AZERTY, AFNOR French AZERTY, and German QWERTZ
- **Computed charset** — intersection is calculated at runtime, not hardcoded
- **Shell-safe toggle** — off by default. When on, it excludes `` ` ~ \ | `` which cause issues in shells, `.env` files, and config parsers; automatically disabled and explained when the current layout pair contains none of those characters
- **Entropy display** — live bit count and colour-coded bar (red < 60 bits · amber < 80 bits · green ≥ 80 bits · bar fills at 128 bits / AES-128 equivalent)
- **Configurable length** — default 20, range 4–128, adjustable via buttons, keyboard arrows, mousewheel on the input field, or direct typing
- **Character group toggles** — lowercase, uppercase, digits, and symbols are enabled by default. Each button shows how many characters are available with the current layout and shell-safe setting. Groups with zero available characters are disabled.
- **20 passwords generated at once** when the selected groups contain shared characters, regenerated automatically on any change
- **One-click copy** per password with fallback for older browsers
- **Character class colouring** in rendered passwords: white = lowercase · amber = uppercase · green = digit · purple = symbol
- **Fully offline** — fonts embedded as base64 woff2, zero external requests, no backend, no analytics, no cookies

---

## Supported layouts

| Layout | Notes |
|---|---|
| **Dvorak** | Standard US Dvorak (ANSI). Smallest intersection with QWERTY — only `a`, `m`, digits, and number-row shifted symbols. |
| **Colemak** | Only letter keys differ from QWERTY; all symbol keys are identical, giving the largest letter overlap. |
| **Colemak-DH** | Mod-DH (DHm matrix) variant of Colemak. Slightly smaller overlap than plain Colemak. |
| **Workman** | Designed to reduce lateral finger movement. Moderate overlap with QWERTY. |
| **AZERTY (French, legacy)** | Traditional French AZERTY, based on XKB `fr(azerty)`. Shares `=` and `+` with US QWERTY. |
| **AZERTY (French, AFNOR)** | Standard French AZERTY (NF Z71-300), based on XKB `fr(afnor)`. Shares `,` with US QWERTY. |
| **QWERTZ** | Standard German layout (DIN 2137). Only `y`/`z` are swapped; most symbol keys differ. Largest overall intersection. |

> **Note on AZERTY and QWERTZ:** Symbol-key mappings vary between hardware manufacturers and OS versions. For maximum portability with these layouts, prefer passwords from the letter/digit subset.

If you want any more Layouts, create a pull request or a ticket :)

---

## Security

- All randomness comes from [`crypto.getRandomValues()`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues) — the browser's cryptographically secure RNG
- Rejection sampling is used to avoid modulo bias; bytes that would skew the distribution are discarded
- Random bytes are generated in buffered chunks rather than one syscall per character
- No password ever leaves the browser — there is no network traffic of any kind after the page loads

### Entropy reference

At the default length of 20 characters:

| Secondary layout | Charset | Charset (Shell Safe) | Entropy |
|---|---|---|---|
| Dvorak | 28 chars | 24 chars | ~96-92 bits |
| Colemak | 60 chars | 56 chars | ~118-116 bits |
| Colemak-DH | 54 chars | 50 chars | ~115-112 bits |
| Workman | 52 chars | 48 chars | ~114-111 bits |
| AZERTY (French, legacy) | 44 chars | - | ~109 bits |
| AZERTY (French, AFNOR) | 43 chars | - | ~109 bits |
| QWERTZ | 63 chars | - | ~119 bits |

Increase the length to compensate when using a layout with a small intersection.

---

## Deployment

The app is a single `index.html` file with embedded JavaScript, no runtime dependencies, and no server-side logic.

GitHub Pages serves it directly. The npm dependencies are for tests only.

---

## Development

Run the browser checks with Node.js 24.

```sh
npm ci
npx playwright install chromium firefox
npm test
```

GitHub Actions runs the same checks on pull requests and pushes to `main`.
The tests exercise the shipped HTML against reference keyboard fixtures, including both French variants, and check offline operation, randomness handling, and clipboard success and failure.

The entire application lives in `index.html`. The structure is:

```
index.html
├── <style>          Embedded @font-face (JetBrains Mono + Syne, latin, base64 woff2)
├── <style>          Application CSS (CSS custom properties, layout, components)
├── <body>           Static HTML shell
└── <script>
    ├── QWERTY        Primary layout map (physicalKeyId → [unshifted, shifted])
    ├── LAYOUTS       Secondary layout definitions (deltas from QWERTY via spread)
    ├── computeCharset   Keyboard-layout intersection
    ├── secureRandom     Bias-free RNG with Uint8/Uint16 buffer
    ├── generatePassword Buffered generation with rejection sampling
    ├── generate()       Applies character filters and renders the results
    └── Event listeners  Length input, layout select, shell-safe toggle, group toggles, regen button
```

Layout definitions inherit shared key positions and override the keys that differ. When adding a layout, add a `LAYOUTS` entry, a matching `<option>`, and an independent overlap fixture in `tests/keyboard-fixtures.mjs`.

---
