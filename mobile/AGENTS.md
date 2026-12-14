This is an Expo/React Native mobile application written in **JavaScript** (`.js` / `.jsx`, not TypeScript). Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json` (currently SDK 58).
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch `https://docs.expo.dev/llms.txt`.

## Commands

```bash
npx expo install <package>  # ALWAYS use instead of npm add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo export --platform web  # verify web production bundle
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Note: This codebase uses JavaScript (`.js`/`.jsx`), so `npx tsc --noEmit` is not applicable. Unit tests for shared pure utilities run from `../admin` via `npm test`.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `app/` (i.e., `mobile/app/`) — every file there is a screen, and `_layout.js` files define navigators.
- Keep non-route code (components, hooks, services, utils) under `src/` (`mobile/src/`).
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.

## Building with EAS

Use EAS (`npx eas-cli@latest build`, `submit`, `update`) for native cloud builds without local Xcode or Android Studio.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated via Continuous Native Generation (CNG). Configure native behavior in `app.json` and config plugins rather than editing native folders by hand.
- Keep pure helper functions free of React Native imports under `src/shared/utils/` so they remain testable with Vitest.
