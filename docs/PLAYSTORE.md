# Google Play release checklist

## Release checklist

- [ ] Publish the HTTPS privacy policy at `/privacy` and enter that URL in Play Console.
- [ ] Publish the account deletion information page at `/account-deletion` and enter its URL in Play Console's account deletion section.
- [ ] Complete the Data safety form from the shipped build's actual behavior (summary below); review again if analytics, crash reporting, or another SDK is added.
- [ ] Complete content rating and target audience declarations accurately. The app is a general family finance utility; do not describe it as a child-directed/kids app.
- [ ] Upload an Android App Bundle from the EAS production profile and configure Play App Signing.
- [ ] Provide phone screenshots and a 7-inch tablet screenshot if tablet support is enabled. Capture Home, expense entry, reports, documents, and profile/settings. Do not use real family/financial/document data.
- [ ] Provide a 512x512 store icon and 1024x500 feature graphic in Play Console.
- [ ] Test install, sign-in, notifications, deep links, PDF export, document uploads, and account deletion on physical devices.
- [ ] Confirm the release build points to the production API and `PUSH_ENABLED` is intentional.

## Data safety notes (confirm against the final Play build)

The app and backend process:

- Account identifiers and personal information: Firebase UID, email, display name, and optional phone/profile image.
- Financial information: expenses, paid-by member, family budget limits, reports, categories, and related audit entries.
- User-generated content: family document and receipt files, names, notes, and expiry/reminder metadata.
- App activity/preferences: family membership/role, language, notification preferences, and in-app notification read state.
- Device or other IDs: a device's FCM registration token when push registration is enabled.

Data is used to authenticate users, provide shared family expense and document features, generate reports, and deliver notifications. Family expense/document content is shared with authorized members of that family. Firebase Authentication, MongoDB Atlas, Cloudinary, and Firebase Cloud Messaging are service providers used to deliver those features. Data is transmitted over HTTPS. There is no analytics or advertising SDK configured in this repository. Do not claim that every data category is automatically deleted: shared financial history is retained with the user's profile anonymized; the account deletion endpoint removes Firebase identity, profile contact details, notification preferences, notifications, device tokens, and membership. Update the form if implementation or providers change.

## Asset files to replace before store submission

Existing artwork files are placeholders and already exist at these paths:

- `apps/mobile/assets/icon.png` — 1024x1024 app icon.
- `apps/mobile/assets/android-icon-foreground.png` — replace with a 1024x1024 transparent adaptive-icon foreground (the current file is 512x512).
- `apps/mobile/assets/android-icon-background.png` — adaptive icon background layer.
- `apps/mobile/assets/android-icon-monochrome.png` — monochrome notification/adaptive icon.
- `apps/mobile/assets/splash-icon.png` — 1024x1024 splash artwork.

Replace the named files in place, keeping transparent padding/safe zones for adaptive icons. `app.json` points to those assets; do not commit Firebase credential files.

## Firebase Console and EAS FCM setup

1. In Firebase Console, open the production project and add an Android app with package name `com.gharkhata.app`. Download that app's `google-services.json` and supply it as the EAS file variable `GOOGLE_SERVICES_JSON` (local development path: `apps/mobile/google-services.json`). The Expo config plugin consumes this file; it is ignored by Git.
2. Add the iOS app with bundle ID `com.gharkhata.app`. Download `GoogleService-Info.plist` and supply it as the EAS file variable `GOOGLE_SERVICE_INFO_PLIST` (local development path: `apps/mobile/GoogleService-Info.plist`).
3. In Firebase Console > Project settings > Cloud Messaging, configure credentials for the registered apps. For iOS, upload an APNs authentication key (or valid APNs certificates) and enable Push Notifications capability through the EAS iOS build credentials. For Android, ensure Firebase Cloud Messaging is enabled for the project.
4. Create a Firebase service account for the backend. Put `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` only in Render's secret environment. The backend sends FCM only when `PUSH_ENABLED` is true.
5. Add the mobile client environment names listed in `DEPLOY.md` to the relevant EAS environments. The API URL and `EXPO_PUBLIC_FIREBASE_*` client values are public configuration; do not put the Admin SDK private key in EAS/mobile.
6. Run an EAS development build (`eas build --profile development --platform android` or `ios`) and test receipt, foreground display, background delivery, and notification tap navigation on physical devices. Expo Go is intentionally excluded.

This project uses Firebase Admin FCM registration tokens, not Expo Push Service tokens. The native Firebase Messaging module obtains the FCM token for both Android and iOS, while `expo-notifications` handles foreground presentation and response/tap events.

## Store listing copy

### English

**Short description:** Family expenses, budgets, reports and documents in one place.

**Full description:**  
GharKhata helps your family keep everyday money organized together.

- Add expenses, choose who paid, and review shared family spending.
- Set a monthly family budget and member limits.
- See monthly and yearly reports and export them as PDF or CSV.
- Keep important family documents and receipts together with expiry reminders.
- Receive in-app updates and, when enabled, push notifications.
- Use the app in English, Hindi, or Gujarati.

Sign in to create a family or join one with an invite code. Family information is available only to signed-in members of that family according to their role. Review the privacy policy and account deletion instructions at the links provided in the app listing.

### हिन्दी

**संक्षिप्त विवरण:** परिवार के खर्च, बजट, रिपोर्ट और दस्तावेज़ एक ही जगह पर।

**पूरा विवरण:**  
GharKhata पूरे परिवार के रोज़मर्रा के खर्चों को साथ में व्यवस्थित रखने में मदद करता है।

- खर्च जोड़ें, भुगतान करने वाले सदस्य को चुनें और परिवार का कुल खर्च देखें।
- मासिक पारिवारिक बजट और सदस्य-वार सीमाएँ तय करें।
- मासिक और वार्षिक रिपोर्ट देखें और PDF या CSV में साझा करें।
- ज़रूरी पारिवारिक दस्तावेज़ और रसीदें रखें तथा समाप्ति की याद दिलाएँ।
- ऐप के अंदर अपडेट पाएँ और सुविधा चालू होने पर पुश सूचनाएँ पाएँ।
- ऐप का उपयोग अंग्रेज़ी, हिंदी या गुजराती में करें।

साइन इन करके परिवार बनाएँ या आमंत्रण कोड से जुड़ें। परिवार की जानकारी केवल उसी परिवार के साइन-इन सदस्यों को उनकी भूमिका के अनुसार दिखाई जाती है। गोपनीयता नीति और खाता हटाने की जानकारी ऐप सूची में दिए गए लिंक पर उपलब्ध है।

### ગુજરાતી

**ટૂંકું વર્ણન:** પરિવારના ખર્ચ, બજેટ, અહેવાલ અને દસ્તાવેજો એક જ જગ્યાએ.

**પૂર્ણ વર્ણન:**  
GharKhata તમારા પરિવારના રોજિંદા ખર્ચને સાથે મળીને ગોઠવવામાં મદદ કરે છે.

- ખર્ચ ઉમેરો, કોણે ચૂકવ્યું તે પસંદ કરો અને પરિવારનો કુલ ખર્ચ જુઓ.
- માસિક પરિવાર બજેટ અને સભ્ય મુજબની મર્યાદા નક્કી કરો.
- માસિક અને વાર્ષિક અહેવાલ જુઓ અને PDF અથવા CSV તરીકે નિકાસ કરો.
- જરૂરી પરિવાર દસ્તાવેજો અને રસીદો સાચવો તથા સમાપ્તિની યાદ અપાવો.
- એપમાં અપડેટ મેળવો અને સુવિધા સક્રિય હોય ત્યારે પુશ સૂચનાઓ મેળવો.
- એપનો ઉપયોગ અંગ્રેજી, હિન્દી અથવા ગુજરાતીમાં કરો.

સાઇન ઇન કરીને પરિવાર બનાવો અથવા આમંત્રણ કોડથી જોડાઓ. પરિવારની માહિતી માત્ર તે પરિવારના સાઇન-ઇન સભ્યોને તેમની ભૂમિકા પ્રમાણે દેખાય છે. ગોપનીયતા નીતિ અને એકાઉન્ટ કાઢી નાખવાની માહિતી એપ લિસ્ટિંગમાં આપેલી લિંક પર મળશે.
