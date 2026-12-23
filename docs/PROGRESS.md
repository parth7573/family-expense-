# Progress Notes

## Done

- Phase 1: Monorepo, backend foundation, 8 models, mobile foundation
- Phase 2: Firebase Auth (email/password), family create/join, roles, invite code
- UI foundation: theme, reusable UI kit, Profile and auth screens polished
- Phase 3: Expense categories, family-scoped expense APIs, Add Expense, transactions, detail/edit/delete
- Phase 4: Family-scoped dashboard summaries and monthly trend, Home dashboard, History filters and grouped totals
- Member budget limits and inclusive IST report ranges with zero-filled chart periods
- In-app notifications, notification preferences, budget-impact previews, and scheduled document/report reminders

## Decisions

- Auth: Firebase Email/Password (Google and Phone OTP later)
- Money stored as integer paise, month grouping in IST, soft delete
- Legacy expense documents may retain removed fields; queries treat all non-deleted family expenses as normal expenses and do not delete stored rows
- Category display names for defaults are localized from keys; stored category names remain canonical
- Languages: English, Hindi, Gujarati

## Lessons learned

- Mobile .env needs port and path: http://<IP>:3000/api/v1
- Firebase pinned to 12.5.0 (two @firebase/app versions caused auth crash)
- Gear icon in the top-right corner belongs to Expo Go, not our app

## Pending UI polish (later)

- Verify long Hindi/Gujarati text and narrow-screen layouts on device

## Next

- Remaining work: final UI polish and device validation.

- Phase 4: Dashboard summary and trend APIs (IST, aggregation), Home dashboard (hero, stats, category/member, charts, recent), History filter sheet and chips
- Completed: Documents, budgets, and monthly report export. Pending: final UI redesign and device validation.

## Known bugs (fix before Phase 7)
- Resolved: Profile tab now returns to `ProfileHome`; the Documents shortcut still opens `FamilyDocuments` through the Profile stack.
- Resolved: document detail images and expense receipts open in a shared full-screen viewer; expired image URLs are refetched once.
- Resolved: PDF uploads normalize mobile MIME/filename, copy Android `content://` files into app cache, let Axios set the multipart boundary, validate PDF magic bytes, and store as authenticated Cloudinary `raw` assets with matching signing/deletion resource types.
- Resolved: upload failures now include safe backend diagnostics (URLs/credentials redacted); backend error codes are returned, and mobile surfaces code `4000` as a document-upload failure.
- Resolved: notification unread-count polling is centralized, foreground/focus gated, deduplicated and backed off on 429; general API limits are keyed per authenticated identity and raised to 600 requests per 15 minutes.

## Pending (user feedback, do in UI redesign pass)
- Home: remove duplicate charts (monthly + daily). Charts live only in Reports. Home gets: Budget card, Insight card, Expiring documents card, Recent transactions
- Profile, documents, auth, and family-onboarding UI pass: updated navigation reset, image viewer, PDF handling, screen headers, cards, and localized onboarding/profile links. Header variants now share the same gradient and wave background; compact headers cover Profile/Auth/Family/Documents/Budget and slim headers cover Add/Edit Expense, History, and Expense Detail. Home and Reports retain their scrolling behavior.
- UI: Amount shows 0 placeholder, save bar solid background, headers need structure (title/subtitle/action), consistent spacing/type scale, section grouping, icon-text padding
- Quick stats labels truncated, "Paid by" repeated, Documents search icon/selected chip/floating add button, Profile family card spacing
- Hindi/Gujarati overflow check everywhere