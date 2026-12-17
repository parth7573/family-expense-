# Progress Notes

## Done

- Phase 1: Monorepo, backend foundation, 8 models, mobile foundation
- Phase 2: Firebase Auth (email/password), family create/join, roles, invite code
- UI foundation: theme, reusable UI kit, Profile and auth screens polished
- Phase 3: Expense categories, family-scoped expense APIs, Add Expense, transactions, detail/edit/delete
- Phase 4: Family-scoped dashboard summaries and monthly trend, Home dashboard, History filters and grouped totals

## Decisions

- Auth: Firebase Email/Password (Google and Phone OTP later)
- Money stored as integer paise, month grouping in IST, soft delete
- Category display names for defaults are localized from keys; stored category names remain canonical
- Languages: English, Hindi, Gujarati

## Lessons learned

- Mobile .env needs port and path: http://<IP>:3000/api/v1
- Firebase pinned to 12.5.0 (two @firebase/app versions caused auth crash)
- Gear icon in the top-right corner belongs to Expo Go, not our app

## Pending UI polish (later)

- Profile: Family card spacing/structure (gap between members list, invite box, buttons; align badge and "..." menu)
- Check long email handling, Hindi/Gujarati text overflow

## Next

- Reports/PDF, budgets, and family documents remain pending.
