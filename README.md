# Comeback — Never Lose Your Streak

The habit tracker that forgives you. Built for people who keep falling off and starting over.

**Live landing page (fake-door test):** https://comeback-habits-5t8j3mlb2pi.qoder.zone/

## The idea

Every habit app uses shame: miss one day → streak resets to zero → you quit. Comeback uses a **forgiving window**: hit your target within the window (e.g. 4 days out of 7) and your streak keeps growing. Miss a day? You get a gentle "welcome back" card, never a red zero.

This targets the ADHD / repeated-relapse segment that every competitor's one-star reviews complain about ("miss one day and I give up").

## Core mechanism

- Each habit has `targetDays` out of `windowDays` (default 4 of 7)
- Streak survives as long as you hit target within the rolling window
- Missing a day triggers a 90-second "reset your intention" card — never a punishment
- Encouraging copy throughout ("Nice. That counts.", "Welcome back.")

## Platforms

- **Android**: Capacitor 8, release APK + AAB built
- **iOS**: Capacitor 8, Xcode project + simulator build verified on V68 (Xcode 27.2)

## Pricing

- Free: 3 habits
- Pro: $19.99 one-time (RevenueCat IAP — iOS StoreKit 2 / Android Play Billing)
- Note: `src/billing.ts` uses placeholder RevenueCat keys; fill in real keys before release

## Validation status

| Item | Status |
|---|---|
| App MVP | ✅ Built and verified in 390×844 viewport |
| Core algorithm (flexible streak) | ✅ Verified: 4/7 = streak survives |
| Restart card | ✅ Verified: auto-triggers on missed day |
| Android release APK/AAB | ✅ Built and signed |
| iOS simulator build | ✅ BUILD SUCCESS on V68 |
| Landing page | ✅ Live, public, with Buy-button click tracking |
| **Fake-door test** | ⏳ Running — measure click-through before full launch |

## Next steps

1. Drive traffic to landing page (r/ADHD, r/getdisciplined, ASO long-tail)
2. Measure: ≥100 visitors, ≥3% Buy clicks, ≥10% email signups
3. Only if validated → configure RevenueCat keys → submit to stores

## Build

```bash
npm install
npm run dev       # browser preview
npm run build     # web build
npm run sync      # sync to native projects
```

## Safety

- Signing key `release/comeback.jks` is gitignored — back it up separately
- No credentials in repo
- No account, no cloud, no ads, works offline
