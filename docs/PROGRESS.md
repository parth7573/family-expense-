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

- Phase 4: Dashboard summary and trend APIs (IST, aggregation), Home dashboard (hero, stats, category/member, charts, recent), History filter sheet and chips
- Pending: Phase 5 Documents, Phase 6 Budget + Monthly PDF report, then UI redesign pass

## Known bugs (fix before Phase 7)
- Documents: tapping the photo does not open full screen viewer (detail/list tap)
- Documents: PDF upload shows an error (check multer file type, mobile document picker mime, Cloudinary resource_type "raw"/"image" for PDFs)

## Pending (user feedback, do in UI redesign pass)
- Home: remove duplicate charts (monthly + daily). Charts live only in Reports. Home gets: Budget card, Insight card, Expiring documents card, Recent transactions
- BUG: Tapping Profile tab sometimes opens Family Documents instead of Profile home (reset Profile stack on tab press)
- BUG: Document photo tap does not open full screen viewer
- BUG: PDF upload in Documents shows error
- UI: Amount shows 0 placeholder, save bar solid background, headers need structure (title/subtitle/action), consistent spacing/type scale, section grouping, icon-text padding
- Quick stats labels truncated, "Paid by" repeated, Documents search icon/selected chip/floating add button, Profile family card spacing
- Hindi/Gujarati overflow check everywhere