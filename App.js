import 'react-native-gesture-handler';
import './src/tasks/backgroundLocation'; // Register BG task before anything else
import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar, Text, View, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { useFonts, SpaceGrotesk_400Regular, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { Inter_400Regular, Inter_500Medium } from '@expo-google-fonts/inter';

// Screens
import { PhoneScreen } from './src/screens/auth/PhoneScreen';
import { OTPScreen } from './src/screens/auth/OTPScreen';
import { AvoiderScreen } from './src/screens/AvoiderScreen';
import { AvoideeScreen } from './src/screens/AvoideeScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';

// Auth
import { AuthProvider, useAuth } from './src/hooks/useAuth';
import { supabase } from './src/lib/supabase';
import { colors } from './src/theme/colors';

const EAS_PROJECT_ID = '0e84880a-5309-4d45-b9e7-9154d13decde';

async function ensurePushToken(userId) {
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return;
    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId: EAS_PROJECT_ID });

    // Also normalize phone format while we're here (strip spaces from existing profiles)
    const { data: profile } = await supabase
      .from('profiles')
      .select('phone')
      .eq('id', userId)
      .single();

    const updates = { push_token: tokenData.data };
    if (profile?.phone) {
      updates.phone = profile.phone.replace(/\s+/g, '');
    }

    await supabase.from('profiles').update(updates).eq('id', userId);
    console.log('Push token + phone normalized:', tokenData.data);
  } catch (e) {
    console.log('Push token ensure failed:', e.message);
  }
}

// Configure how notifications are displayed while app is open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Phone" component={PhoneScreen} />
      <Stack.Screen name="OTP" component={OTPScreen} />
    </Stack.Navigator>
  );
}

function TabIcon({ emoji, label, focused }) {
  return (
    <View style={tabStyles.iconWrap}>
      <Text style={[tabStyles.emoji, focused && tabStyles.emojiActive]}>{emoji}</Text>
      <Text style={[tabStyles.label, focused && tabStyles.labelActive]}>{label}</Text>
    </View>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: tabStyles.tabBar,
        tabBarShowLabel: false,
      }}
    >
      <Tab.Screen
        name="Avoider"
        component={AvoiderScreen}
        options={{
          tabBarIcon: ({ focused }) => <TabIcon emoji="👻" label="Avoid" focused={focused} />,
        }}
      />
      <Tab.Screen
        name="Avoidee"
        component={AvoideeScreen}
        options={{
          tabBarIcon: ({ focused }) => <TabIcon emoji="💰" label="Earn" focused={focused} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarIcon: ({ focused }) => <TabIcon emoji="⚙️" label="Profile" focused={focused} />,
        }}
      />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();

  // Ensure push token is saved every time user opens app while logged in
  useEffect(() => {
    if (user) ensurePushToken(user.id);
  }, [user?.id]);

  if (loading) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingGhost}>👻</Text>
        <ActivityIndicator color={colors.purple} style={{ marginTop: 20 }} />
      </View>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animationEnabled: true }}>
      {user ? (
        <Stack.Screen name="Main" component={MainTabs} />
      ) : (
        <Stack.Screen name="Auth" component={AuthStack} />
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    SpaceGrotesk_400Regular,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    Inter_400Regular,
    Inter_500Medium,
  });

  if (!fontsLoaded) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.purple} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer
          theme={{
            dark: true,
            colors: {
              primary: colors.purple,
              background: colors.bg,
              card: colors.bgCard,
              text: colors.textPrimary,
              border: colors.border,
              notification: colors.purple,
            },
          }}
        >
          <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
          <RootNavigator />
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingGhost: { fontSize: 72 },
});

const tabStyles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.bgCard,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    height: 72,
    paddingBottom: 8,
  },
  iconWrap: { alignItems: 'center', paddingTop: 6 },
  emoji: { fontSize: 22, opacity: 0.4 },
  emojiActive: { opacity: 1 },
  label: {
    fontSize: 10,
    fontFamily: 'SpaceGrotesk_600SemiBold',
    color: colors.textMuted,
    marginTop: 3,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  labelActive: { color: colors.purple },
});
