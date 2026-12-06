# 胡庆余堂 Voice Advisor — UI Design System

**Date:** 2026-12-06 (Asia/Shanghai)  
**Status:** Implementation-ready for Next.js — **v3 庆余新潮 / Guochao Now**  
**Companion research:** [`huqingyutang-brand-research.md`](./huqingyutang-brand-research.md)  
**Product context:** AI-native private-domain Web App — Xiaozhi voice + advisor agent + mock catalog ([spec](../specs/2026-12-06-huqingyutang-voice-advisor-design.md))

Heritage-inspired tokens pending official brand kit. Not a museum reconstruction.

---

## Changelog — visual pivots (2026-12-06)

| Version | Direction | Why |
|---------|-----------|-----|
| v1 | 「吴山昼光 · 药局」 | Too traditional / conservative |
| v2 | 「庆余信号 · Signal Atelier」 | Broke costume, but felt sterile clinical AI |
| **v3 (current)** | **「庆余新潮 · Guochao Now」** | **更国潮当代** — bold Chinese display energy, ink/lacquer high contrast, graphic motifs sparingly; not pharmacy cosplay, not sterile SaaS |

**Kept across pivots:** 胡庆余堂 wordmark as hero; quiet **戒欺**; lacquer as primary action; disclaimer + cautions; ban purple-AI / cream+terracotta / broadsheet / dark-neon.  
**v3 adds:** oversized Chinese rhythm, geometric ink frames, vermillion confidence, warmer stone (not cream lifestyle), selective serif brand + bold modern sans.

---

## 1. Design principles

1. **Brand first, one composition.** First viewport = 胡庆余堂. Brand test still hard.  
2. **戒欺 UI.** Benefits + cautions together; disclaimer near answers.  
3. **国潮当代, not costume / not clinic.** Cultural confidence in *type and contrast*—not stickers (八卦/龙/印章乱贴), not late-Qing hall cosplay, not gray medical OS.  
4. **Voice is the hero interaction.** PTT primary; products are consultation results.  
5. **Cards only when interactive.**  
6. **One job per section.**  
7. **Light by default.** High-key stone + ink. No dark-neon default.  
8. **Graphic motifs sparingly.** One ink-frame / seal-square / stroke rhythm max in a viewport—geometry, not decoration pile.

### Dual hard tests

- **Brand:** competitor logo swap feels wrong.  
- **Guochao:** removing Chinese display energy leaves generic clinical AI → failed.

---

## 2. Visual direction — 「庆余新潮 · Guochao Now」

**Name:** *Guochao Now / 庆余新潮*  
**Mood:** Contemporary Chinese brand energy—ink black, vermillion lacquer, bold字号, graphic rhythm. Fashion-forward private-domain advisor, Hangzhou pride without museum glass.  
**Not:** cream+terracotta lifestyle TCM; purple AI; broadsheet; cyber neon; pharmacy diorama; sterile hospital gray.

### Material metaphors

| Metaphor | Digital expression |
|----------|--------------------|
| 新潮石面 | Light stone `#F5F2EC` → elevated `#FFFCFA` (cool enough to dodge cream-lifestyle cliché) |
| 浓墨 | Ink `#121212`; secondary `#4A4742` |
| 朱红当代 | Lacquer `#E11D2E` — confident, fashion-red, not antique plaque |
| 墨线几何 | 2–3px ink rules, L-frames, truncated character watermark at low opacity |
| 印色点缀 | Deep jade `#0B6B5A` for suitable/success only |
| 戒欺 | Small square “seal-meta” (modern, one instance)—ethic, not stamp spam |

---

## 3. Color tokens

```css
:root {
  --hqyt-color-bg: #f5f2ec;
  --hqyt-color-bg-elevated: #fffcfa;
  --hqyt-color-bg-sunken: #ebe6de;
  --hqyt-color-bg-hero-wash: #efeae2;
  --hqyt-color-overlay: rgba(18, 18, 18, 0.5);

  --hqyt-color-text: #121212;
  --hqyt-color-text-secondary: #4a4742;
  --hqyt-color-text-muted: #8a857c;
  --hqyt-color-text-inverse: #fffcfa;
  --hqyt-color-text-on-accent: #fff8f7;

  --hqyt-color-lacquer: #e11d2e;
  --hqyt-color-lacquer-hover: #c41626;
  --hqyt-color-lacquer-soft: #fce6e8;
  --hqyt-color-ink: #121212;
  --hqyt-color-jade: #0b6b5a;
  --hqyt-color-jade-soft: #dcefea;
  --hqyt-color-signal: #0b6b5a;
  --hqyt-color-signal-soft: #dcefea;
  --hqyt-color-celadon: #0b6b5a;
  --hqyt-color-celadon-soft: #dcefea;
  --hqyt-color-gold: #e11d2e; /* alias → lacquer; no antique gold fills */
  --hqyt-color-timber: #3d3934;

  --hqyt-color-border: #ddd6cb;
  --hqyt-color-border-strong: #b8b0a4;
  --hqyt-color-focus-ring: #e11d2e;

  --hqyt-color-danger: #c0392b;
  --hqyt-color-danger-soft: #fdecea;
  --hqyt-color-warning: #a65d12;
  --hqyt-color-warning-soft: #f8ead8;
  --hqyt-color-info: #3d5a73;
  --hqyt-color-info-soft: #e7eef4;

  --hqyt-gradient-hero:
    radial-gradient(90% 70% at 100% 0%, rgba(225, 29, 46, 0.12) 0%, transparent 55%),
    radial-gradient(70% 50% at 0% 100%, rgba(11, 107, 90, 0.08) 0%, transparent 50%),
    linear-gradient(165deg, #faf7f2 0%, #f5f2ec 45%, #efeae3 100%);
  --hqyt-gradient-voice-idle: linear-gradient(180deg, #fffcfa 0%, #f0ebe3 100%);
  --hqyt-gradient-voice-active: linear-gradient(180deg, #fff0f1 0%, #fce6e8 100%);

  --hqyt-shadow-soft: 0 14px 36px rgba(18, 18, 18, 0.08);
  --hqyt-shadow-sheet: 0 -12px 36px rgba(18, 18, 18, 0.12);
}
```

**Usage:** Lacquer = CTA + listening + graphic bars. Jade = suitable chips only. Ink = type + frames. No purple, no antique gold fills, no terracotta washes.

---

## 4. Typography

| Role | Font | Notes |
|------|------|-------|
| Brand lockup | **Noto Serif SC** 700 | Huge; tracking ~0.04–0.08em; optional vertical on desktop |
| Display / hero | **IBM Plex Sans SC** 600–700 | Bold contemporary Chinese energy |
| Body / UI | **IBM Plex Sans SC** 400–500 | |
| Ethic meta | Sans/Mono small | `戒欺` in modern seal-square |

```css
:root {
  --hqyt-font-brand: "Noto Serif SC", "Songti SC", serif;
  --hqyt-font-sans: "IBM Plex Sans SC", "PingFang SC", sans-serif;
  --hqyt-font-mono: "IBM Plex Mono", ui-monospace, monospace;
  --hqyt-text-4xl: 3.75rem;
  --hqyt-tracking-brand: 0.05em;
  --hqyt-tracking-display: -0.025em;
}
```

Hero line is **sans bold**, not calligraphy costume.

---

## 5. Spacing / radius / layout

Radius 8 / 14 / 24 / pill. Content max 720. Home can be asymmetric with oversized type + one ink L-frame. Conversation single column.

---

## 6. Motion (3)

1. **M1 Enter** — type + frame `translateY(18px)` + opacity, 480ms snappy.  
2. **M2 Pulse** — lacquer ring on PTT while listening.  
3. **M3 Reveal** — advice/products stagger 50ms.

---

## 7. Components (v3 deltas)

- **Brand:** wordmark dominant; thin lacquer underline or ink corner frame—not gold plaque.  
- **戒欺:** one small square badge (ink border / lacquer fill text)—never stamp cluster.  
- **PTT:** large circle; idle elevated; active lacquer; optional ink outer square crop motif.  
- **Products:** elevated row + left lacquer bar; jade benefit chips; warning cautions; disabled list/repurchase.  
- **Motifs:** max one watermark character (e.g. giant faded `余`) or L-frame per screen.

---

## 8. Layout — home budget

1. 戒欺 seal-meta  
2. 胡庆余堂 hero wordmark  
3. One bold sans headline  
4. One support line  
5. PTT CTA group  
6. Atmosphere: gradient + sparse geometry (not heritage photo required)

---

## 9. Do / Don’t

**Do:** bold Chinese; ink + lacquer contrast; graphic restraint; voice-first.  
**Don’t:** purple AI; cream+terracotta cliché; broadsheet; dark neon; pharmacy cosplay; sterile gray clinic; sticker heritage.

---

## 10. Microcopy samples

| Spot | Copy |
|------|------|
| Hero | 把身体的信号，说给庆余 |
| Support | 国潮新声，戒欺问养——说清楚，再听建议。 |
| PTT | 点击说话 |
| Processing | 庆余整理中… |
| Ready | 建议已备好 |

---

## 11. Handoff

Rebuild mock against **v3 Guochao Now**. Ethics from research stay; visual costume does not. Update research §8 to point here.
