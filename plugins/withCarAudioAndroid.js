const { withAndroidManifest } = require('expo/config-plugins');

/**
 * Configures AndroidManifest.xml for car & background music playback:
 * - Enables cleartext HTTP traffic so http:// online radio streams work.
 * - Sets launchMode="singleTask" so notification/lockscreen taps resume cleanly.
 */
module.exports = function withCarAudioAndroid(config) {
  return withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application?.[0];
    if (application) {
      application.$['android:usesCleartextTraffic'] = 'true';
      const mainActivity = application.activity?.find(
        (act) => act.$?.['android:name'] === '.MainActivity'
      );
      if (mainActivity) {
        mainActivity.$['android:launchMode'] = 'singleTask';
      }
    }
    return mod;
  });
};
