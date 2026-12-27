/* eslint-disable @typescript-eslint/no-require-imports, no-undef */
const { withAndroidManifest } = require('@expo/config-plugins');

const CHANNEL_ID = 'com.google.firebase.messaging.default_notification_channel_id';
const ICON = 'com.google.firebase.messaging.default_notification_icon';
const COLOR = 'com.google.firebase.messaging.default_notification_color';

function findOrAddMetaData(metaData, name) {
  let entry = metaData.find((item) => item.$ && item.$['android:name'] === name);
  if (!entry) {
    entry = { $: { 'android:name': name } };
    metaData.push(entry);
  }
  return entry;
}

module.exports = function withFirebaseManifestFix(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    manifest.$ = manifest.$ || {};
    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';

    manifest.application = manifest.application || [];
    const application = manifest.application[0] || (manifest.application[0] = {});
    application['meta-data'] = application['meta-data'] || [];

    const channel = findOrAddMetaData(application['meta-data'], CHANNEL_ID);
    channel.$['android:value'] = 'default';
    channel.$['tools:replace'] = 'android:value';

    const icon = findOrAddMetaData(application['meta-data'], ICON);
    icon.$['android:resource'] = '@drawable/notification_icon';
    icon.$['tools:replace'] = 'android:resource';

    const color = findOrAddMetaData(application['meta-data'], COLOR);
    color.$['android:resource'] = '@color/notification_icon_color';
    color.$['tools:replace'] = 'android:resource';

    return config;
  });
};
