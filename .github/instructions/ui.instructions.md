---
applyTo: "src/screens/**,src/components/**"
---

# Nexa Hub v2 — UI & Component Rules

- Always read colors and spacing from `src/theme.ts` so both Light Mode (default) and Dark Mode stay consistent. Never hardcode light-only text or backgrounds.
- Respect `react-native-safe-area-context` insets on headers, modals, and the floating bottom navigation pill.
- Avoid generic AI-template card clutter: keep clear typography hierarchy (`@expo-google-fonts/plus-jakarta-sans` when wired), generous whitespace, restrained shadows, and concise labels.
- Use `@expo/vector-icons` (`Ionicons`) for UI icons. On `Profile`, keep the two-line `reorder-two-outline` Settings/Activity icon.
- Use **Stars** (not hearts) for liking listings, plus **Bookmark/Save**.
- Prefer small, reusable components over copying large JSX blocks across screens.
