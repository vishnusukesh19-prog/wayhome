import { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, View, useColorScheme } from 'react-native';
import * as Location from 'expo-location';
import * as SMS from 'expo-sms';
import { router, useFocusEffect } from 'expo-router';
import { Divider, Screen, Text } from '../components/ui';
import { copy } from '../copy';
import { getLocalReadiness } from '../lib/local-db';
import { palette } from '../theme/tokens';

type Checks = {
  location: string;
  smsApp: string;
  contacts: number;
  queued: number;
  fixAge: string;
  hasFix: boolean;
};

function ageText(recordedAt: string | null) {
  if (!recordedAt) return 'No location saved yet. Open Settings and allow location, then use Wayhome outdoors.';
  const seconds = Math.max(0, Math.floor((Date.now() - Date.parse(recordedAt)) / 1000));
  if (seconds < 60) return `Updated ${seconds} seconds ago.`;
  if (seconds < 3600) return `Updated ${Math.floor(seconds / 60)} minutes ago.`;
  return `Updated ${Math.floor(seconds / 3600)} hours ago. Refresh location while using the app.`;
}

export default function Settings() {
  const dark = useColorScheme() === 'dark';
  const colors = dark ? palette.dark : palette.light;
  const [checks, setChecks] = useState<Checks | null>(null);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState('');

  const refresh = useCallback(async () => {
    setWorking(true);
    try {
      const [foreground, background, smsAvailable, local] = await Promise.all([
        Location.getForegroundPermissionsAsync(),
        Location.getBackgroundPermissionsAsync(),
        SMS.isAvailableAsync(),
        getLocalReadiness(),
      ]);
      const alwaysGranted = background.granted && foreground.granted;
      const smsLabel = smsAvailable ? 'Available' : 'Unavailable';
      setChecks({
        location: alwaysGranted ? 'Always allowed' : foreground.granted ? 'While using the app only' : 'Not allowed',
        smsApp: smsLabel,
        contacts: local.contactsCached,
        queued: local.messagesQueued,
        fixAge: ageText(local.lastFix?.recorded_at ?? null),
        hasFix: Boolean(local.lastFix),
      });
    } catch {
      setMessage('Some checks could not run. Check app permissions and try again.');
    } finally {
      setWorking(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  const requestAlwaysLocation = async () => {
    setMessage('Wayhome uses background location to save a recent fix for an SOS. You control when sharing starts.');
    try {
      let foreground = await Location.getForegroundPermissionsAsync();
      if (!foreground.granted) foreground = await Location.requestForegroundPermissionsAsync();
      if (!foreground.granted) {
        setMessage('Location is off. Allow location while using Wayhome, then choose Allow all the time in your phone settings.');
        await refresh();
        return;
      }
      const background = await Location.requestBackgroundPermissionsAsync();
      if (!background.granted) setMessage('Background location is off. Choose Allow all the time in your phone settings to keep a recent fix.');
      else setMessage('Background location is allowed. A saved fix appears after Wayhome records one.');
      await refresh();
    } catch {
      setMessage('Location permission could not be requested. Check your phone settings and try again.');
    }
  };

  const row = (title: string, status: string, detail: string, color: string = colors.muted) => <View style={{ paddingVertical: 12 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}>
      <Text variant="title" style={{ flex: 1 }}>{title}</Text>
      <Text style={{ color, fontFamily: 'Figtree_600SemiBold' }}>{status}</Text>
    </View>
    <Text muted style={{ marginTop: 4 }}>{detail}</Text>
  </View>;

  return <Screen>
    <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ paddingVertical: 8, alignSelf: 'flex-start' }}><Text style={{ color: colors.base }}>← {copy.settingsBack}</Text></Pressable>
    <Text variant="display" style={{ fontFamily: 'Figtree_700Bold', marginTop: 24 }}>{copy.settingsTitle}</Text>
    <Text muted style={{ marginTop: 8 }}>{copy.settingsIntro}</Text>
    <Divider />
    {working && !checks ? <ActivityIndicator color={colors.base} /> : null}
    {checks && <>
      {row('Location access', checks.location === 'Always allowed' ? 'Ready' : 'Needs attention', checks.location === 'Always allowed' ? 'Wayhome can keep a recent location fix in the background.' : 'Allow location all the time to keep a recent fix for an SOS.', checks.location === 'Always allowed' ? colors.base : colors.urgent)}
      {checks.location !== 'Always allowed' && <Pressable accessibilityRole="button" onPress={() => void requestAlwaysLocation()} style={{ paddingVertical: 8 }}><Text style={{ color: colors.base, fontFamily: 'Figtree_600SemiBold' }}>{copy.allowLocation}</Text></Pressable>}
      <Divider />
      {row('SMS app', checks.smsApp === 'Available' ? 'Ready' : 'Needs attention', checks.smsApp === 'Available' ? 'The phone can open its text message app. This does not confirm direct sending.' : 'Check that a messaging app is installed and configured.', checks.smsApp === 'Available' ? colors.base : colors.urgent)}
      {row('SIM and direct SMS permission', Platform.OS === 'android' ? 'Not checked yet' : 'Not available on iPhone', Platform.OS === 'ios' ? 'On iPhone, Wayhome can’t send texts by itself. It opens the message ready to send.' : 'Direct SIM sending and SEND_SMS checks arrive with the native Android SMS step.')}
      <Divider />
      {row('Contacts saved on this phone', checks.contacts > 0 ? 'Ready' : 'None saved', checks.contacts > 0 ? `${checks.contacts} saved contacts are available without internet.` : 'Add contacts when contact setup is available; they will be saved here.', checks.contacts > 0 ? colors.base : colors.urgent)}
      {row('Last saved location', checks.hasFix ? 'Saved' : 'No fix yet', checks.fixAge, checks.hasFix ? colors.base : colors.muted)}
      {row('Messages waiting to send', `${checks.queued}`, 'Messages are saved locally before a sender is connected.')}
    </>}
    {!!message && <Text muted style={{ marginTop: 16 }}>{message}</Text>}
    <Pressable accessibilityRole="button" onPress={() => void refresh()} style={{ marginTop: 24, paddingVertical: 12 }}><Text style={{ textAlign: 'center', color: colors.base, fontFamily: 'Figtree_600SemiBold' }}>{copy.refreshChecks}</Text></Pressable>
    <Text muted style={{ marginTop: 18 }}>{copy.iphoneSmsNote}</Text>
  </Screen>;
}
