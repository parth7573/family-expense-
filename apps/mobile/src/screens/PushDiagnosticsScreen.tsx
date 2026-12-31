import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import {
  AppCard,
  CompactHero,
  PrimaryButton,
  ScrollScreen,
} from '../components/ui';
import { runPushDiagnostics, type PushDiagnosticResult } from '../hooks/useDeviceRegistration';
import type { ProfileStackParamList } from '../navigation/types';
import { appColors, spacing, typography } from '../theme/theme';

type Props = NativeStackScreenProps<ProfileStackParamList, 'PushDiagnostics'>;

export function PushDiagnosticsScreen({ navigation }: Props) {
  const [result, setResult] = useState<PushDiagnosticResult | null>(null);
  const [running, setRunning] = useState(false);
  const run = useCallback(async () => {
    setRunning(true);
    try {
      setResult(await runPushDiagnostics());
    } finally {
      setRunning(false);
    }
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  return (
    <ScrollScreen
      hero={
        <CompactHero
          title="Push diagnostics"
          subtitle="Temporary preview diagnostic"
          onBack={navigation.goBack}
          backAccessibilityLabel="Back"
        />
      }
      bodyStyle={styles.body}
    >
      <PrimaryButton label={running ? 'Running...' : 'Run again'} onPress={() => void run()} disabled={running} />
      <AppCard>
        <StatusRow label="executionEnvironment" value={String(Constants.executionEnvironment)} />
        <StatusRow label="appOwnership" value={String(Constants.appOwnership)} />
        <StatusRow label="app version" value={String(Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? 'unknown')} />
        <StatusRow label="Updates.updateId" value={String(Updates.updateId)} />
        <StatusRow label="Updates.channel" value={String(Updates.channel)} />
        <StatusRow label="Updates.runtimeVersion" value={String(Updates.runtimeVersion)} />
        <StatusRow label="Updates.isEmbeddedLaunch" value={String(Updates.isEmbeddedLaunch)} />
      </AppCard>
      {result ? (
        <>
          <AppCard>
            <StatusRow label="@react-native-firebase/app loadable" success={result.appModule.loaded} value={result.appModule.error ?? 'loaded'} />
            <StatusRow label="@react-native-firebase/messaging loadable" success={result.messagingModule.loaded} value={result.messagingModule.error ?? 'loaded'} />
            <StatusRow label="expo-notifications loadable" success={result.expoNotificationsModule.loaded} value={result.expoNotificationsModule.error ?? 'loaded'} />
          </AppCard>
          <AppCard>
            <StatusRow label="Current permission" value={result.permissionCurrent} />
            <StatusRow label="Request permission result" success={result.permissionRequest === 'granted'} value={result.permissionRequest} />
            <StatusRow label="Channel creation" success={result.channel.success} value={result.channel.error ?? (result.channel.success ? 'created' : 'not created')} />
          </AppCard>
          <AppCard>
            <StatusRow label="Native FCM token" success={result.nativeToken.success} value={result.nativeToken.error ?? (result.nativeToken.success ? 'obtained' : 'not obtained')} />
            {result.rnfbError ? <StatusRow label="RNFB getToken error (truncated)" success={false} value={result.rnfbError} /> : null}
            {result.nativeToken.success ? (
              <>
                <StatusRow label="Native token length" value={String(result.nativeToken.tokenLength)} />
                <StatusRow label="Native token prefix" value={result.nativeToken.tokenPrefix ?? ''} />
              </>
            ) : null}
            <StatusRow label="Expo device push token" success={result.expoToken.success} value={result.expoToken.error ?? (result.expoToken.success ? 'obtained' : 'not obtained')} />
            {result.expoToken.success ? (
              <>
                <StatusRow label="Expo token length" value={String(result.expoToken.tokenLength)} />
                <StatusRow label="Expo token prefix" value={result.expoToken.tokenPrefix ?? ''} />
              </>
            ) : null}
          </AppCard>
          <AppCard>
            <StatusRow label="Token source" value={result.tokenSource ?? 'none'} />
            <StatusRow label="API attempted" value={String(result.api.attempted)} />
            <StatusRow label="HTTP status" success={result.api.status !== undefined && result.api.status >= 200 && result.api.status < 300} value={String(result.api.status ?? 'none')} />
            <StatusRow label="Response body" value={JSON.stringify(result.api.body ?? null)} />
            {result.api.error ? <StatusRow label="Network/API error" success={false} value={result.api.error} /> : null}
          </AppCard>
        </>
      ) : (
        <AppCard><Text selectable style={styles.value}>Running diagnostics...</Text></AppCard>
      )}
    </ScrollScreen>
  );
}

function StatusRow({
  label,
  value,
  success,
}: {
  label: string;
  value: string;
  success?: boolean;
}) {
  return (
    <View style={styles.row}>
      <Text selectable style={styles.label}>{label}</Text>
      <Text
        selectable
        style={[
          styles.value,
          success === true ? styles.success : success === false ? styles.error : null,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, paddingBottom: spacing.xxl },
  row: { gap: spacing.xs, paddingVertical: spacing.sm },
  label: { color: appColors.secondaryText, fontSize: typography.caption },
  value: { color: appColors.text, fontSize: typography.body },
  success: { color: appColors.success },
  error: { color: appColors.danger },
});
