import appConfigJson from './app.json';
import fs from 'node:fs';
import path from 'node:path';

const appConfig = appConfigJson.expo;

export default ({ config }: { config?: Record<string, unknown> }) => {
  const incomingConfig = config ?? {};
  const incomingExpo =
    typeof incomingConfig.expo === 'object' && incomingConfig.expo !== null
      ? (incomingConfig.expo as Record<string, unknown>)
      : incomingConfig;
  const incomingExtra =
    typeof incomingExpo.extra === 'object' && incomingExpo.extra !== null
      ? (incomingExpo.extra as Record<string, unknown>)
      : {};
  const projectDir = __dirname;
  const resolveProjectFile = (file: string) =>
    path.isAbsolute(file) ? file : path.resolve(projectDir, file);
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON
    ? resolveProjectFile(process.env.GOOGLE_SERVICES_JSON)
    : resolveProjectFile('./google-services.json');
  const googleServiceInfoPlist = process.env.GOOGLE_SERVICE_INFO_PLIST
    ? resolveProjectFile(process.env.GOOGLE_SERVICE_INFO_PLIST)
    : resolveProjectFile('./GoogleService-Info.plist');
  const hasGoogleServicesFile = fs.existsSync(googleServicesFile);
  const hasGoogleServiceInfoPlist = fs.existsSync(googleServiceInfoPlist);

  const plugins = (appConfig.plugins ?? []).filter(
    (plugin) =>
      plugin !== '@react-native-firebase/app' &&
      plugin !== 'expo-notifications' &&
      !(
        Array.isArray(plugin) &&
        (plugin[0] === '@react-native-firebase/app' ||
          plugin[0] === 'expo-notifications')
      ),
  ) as unknown[];
  plugins.push([
    'expo-notifications',
    {
      icon: './assets/android-icon-monochrome.png',
      color: '#FFFFFF',
      defaultChannel: 'default',
    },
  ]);

  const firebasePluginOptions: {
    android?: { googleServicesFile: string };
    ios?: { googleServicesFile: string };
  } = {};
  if (hasGoogleServicesFile) {
    firebasePluginOptions.android = { googleServicesFile };
  }
  if (hasGoogleServiceInfoPlist) {
    firebasePluginOptions.ios = { googleServicesFile: googleServiceInfoPlist };
  }
  plugins.push(['@react-native-firebase/app', firebasePluginOptions]);
  plugins.push('./plugins/withFirebaseManifestFix');
  const iosUrlScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME;
  plugins.push(
    iosUrlScheme
      ? ['@react-native-google-signin/google-signin', { iosUrlScheme }]
      : '@react-native-google-signin/google-signin',
  );

  const android = {
    ...appConfig.android,
  } as Record<string, unknown>;
  if (hasGoogleServicesFile) {
    android.googleServicesFile = googleServicesFile;
  } else {
    delete android.googleServicesFile;
  }

  const ios = {
    ...appConfig.ios,
  } as Record<string, unknown>;
  delete ios.googleServicesFile;
  if (hasGoogleServiceInfoPlist) {
    ios.googleServicesFile = googleServiceInfoPlist;
  }

  return {
    ...incomingExpo,
    ...appConfig,
    owner: 'parthnagpara',
    slug: 'spendoc',
    android,
    ios,
    plugins,
    extra: {
      ...incomingExtra,
      eas: {
        projectId: '0c1b49ff-fe6c-4f93-a02c-d0af5b778f97',
      },
    },
  };
};
