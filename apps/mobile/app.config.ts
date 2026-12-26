import appConfigJson from './app.json';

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
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';
  const googleServiceInfoPlist = process.env.GOOGLE_SERVICE_INFO_PLIST ?? './GoogleService-Info.plist';
  const plugins = (appConfig.plugins ?? []).filter(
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
    ...incomingExpo,
    ...appConfig,
    owner: 'parthnagpara',
    slug: 'spendoc',
    android: {
      ...appConfig.android,
      googleServicesFile,
    },
    ios: {
      ...appConfig.ios,
      googleServicesFile: googleServiceInfoPlist,
    },
    plugins,
    extra: {
      ...incomingExtra,
      eas: {
        projectId: '0c1b49ff-fe6c-4f93-a02c-d0af5b778f97',
      },
    },
  };
};
