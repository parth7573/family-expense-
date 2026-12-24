import appConfigJson from './app.json';

const appConfig = appConfigJson.expo;

export default function configureApp() {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';
  const googleServiceInfoPlist = process.env.GOOGLE_SERVICE_INFO_PLIST ?? './GoogleService-Info.plist';
  const plugins = appConfig.plugins.filter(
    (plugin) => plugin !== '@react-native-firebase/app',
  ) as unknown[];
  plugins.push([
    '@react-native-firebase/app',
    {
      android: { googleServicesFile },
      ios: { googleServicesFile: googleServiceInfoPlist },
    },
  ]);

  return {
    ...appConfig,
    android: {
      ...appConfig.android,
      googleServicesFile,
    },
    ios: {
      ...appConfig.ios,
      googleServicesFile: googleServiceInfoPlist,
    },
    plugins,
  };
}
