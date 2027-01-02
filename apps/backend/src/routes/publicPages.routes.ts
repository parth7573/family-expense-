import { Router } from 'express';
import { validate } from '../middlewares/validate.middleware';
import { emptyParamsSchema, emptyQuerySchema } from '../validators/auth.validators';

export const publicPagesRouter = Router();

publicPagesRouter.get('/account-deletion', validate({ params: emptyParamsSchema, query: emptyQuerySchema }), (_request, response) => {
  response.type('html').send(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Delete your Spendoc account</title></head>
<body>
<main>
<h1>Delete your Spendoc account</h1>
<p>To delete your account, sign in to Spendoc, open Profile, choose Delete account, and confirm. If you cannot access the app, reinstall it or restore access to your sign-in account and submit the request from Profile.</p>
<p>Deletion removes your Firebase sign-in account, profile contact details, notification preferences, device tokens, notifications, and active family membership. Your profile is anonymized in retained family financial records so shared expense history remains consistent. If you are the only active family member, the family is also marked deleted. An admin must transfer admin access before deleting an account when other members remain.</p>
<p>Deletion requests are processed when confirmed in the app. For assistance, use the contact information published on the Spendoc store listing.</p>
<p><a href="/privacy">Privacy policy</a></p>
</main>
</body>
</html>`);
});

publicPagesRouter.get('/privacy', validate({ params: emptyParamsSchema, query: emptyQuerySchema }), (_request, response) => {
  response.type('html').send(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Spendoc privacy policy</title></head>
<body>
<main>
<h1>Spendoc privacy policy</h1>
<p>Spendoc stores account identifiers and profile information, family membership and settings, expenses and budgets, documents and receipts that members upload, notification preferences, and device tokens when notification delivery is enabled.</p>
<p>Firebase Authentication is used to sign in, including email/password and Google Sign-In. Google Sign-In provides your Google name, email address, and profile photo when available. App data is stored by the Spendoc service in MongoDB, and uploaded images and documents are stored by Cloudinary. Data is used to provide family expense tracking, reports, document storage, and notifications. Family members can see data shared within their family according to their app role.</p>
<p>Uploaded documents and financial records can contain sensitive information. Do not upload information you do not want shared with your family. Access is limited by authenticated account and family membership.</p>
<p>You can request account deletion from Profile in the app. See <a href="/account-deletion">account deletion instructions</a>. Shared financial records may be retained in anonymized form to preserve the family's history.</p>
<p>This policy applies to the Spendoc mobile app and its API. The service does not sell personal information.</p>
</main>
</body>
</html>`);
});
