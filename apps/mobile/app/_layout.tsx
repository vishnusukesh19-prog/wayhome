import React from 'react';
import { Stack } from 'expo-router';
import { useFonts, Figtree_400Regular, Figtree_600SemiBold, Figtree_700Bold } from '@expo-google-fonts/figtree';
import { ActivityIndicator, View, useColorScheme } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { palette } from '../theme/tokens';
import { openLocalDatabase } from '../lib/local-db';
import { Text } from '../components/ui';

export default function Layout() {
  const [loaded] = useFonts({ Figtree_400Regular, Figtree_600SemiBold, Figtree_700Bold });
  const [databaseReady, setDatabaseReady] = React.useState(false);
  const [databaseError, setDatabaseError] = React.useState(false);
  const dark = useColorScheme() === 'dark';

  React.useEffect(() => {
    let active = true;
    openLocalDatabase().then(() => { if (active) setDatabaseReady(true); }).catch(() => { if (active) setDatabaseError(true); });
    return () => { active = false; };
  }, []);

  if (!loaded || (!databaseReady && !databaseError)) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? palette.dark.surface : palette.light.surface }}><ActivityIndicator color={dark ? palette.dark.base : palette.light.base} /></View>;
  if (databaseError) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: dark ? palette.dark.surface : palette.light.surface }}><Text style={{ color: dark ? palette.dark.ink : palette.light.ink }}>Wayhome could not open its local storage. Restart the app to try again.</Text></View>;
  return <><StatusBar style={dark ? 'light' : 'dark'} /><Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: dark ? palette.dark.surface : palette.light.surface } }} /></>;
}

