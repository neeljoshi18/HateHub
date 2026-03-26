import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { supabase } from '../lib/supabase';

export const BACKGROUND_LOCATION_TASK = 'PHANTOM_BACKGROUND_LOCATION';

TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    console.error('[BG Location Task Error]', error);
    return;
  }

  if (data) {
    const { locations } = data;
    const location = locations[0];

    if (!location) return;

    const { latitude, longitude } = location.coords;

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session?.user) return;

      const userId = sessionData.session.user.id;

      await supabase.from('locations').upsert(
        {
          user_id: userId,
          lat: latitude,
          lng: longitude,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
    } catch (e) {
      console.error('[BG Location Task] Supabase error:', e);
    }
  }
});

export async function startBackgroundLocationTracking() {
  const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();
  if (bgStatus !== 'granted') {
    throw new Error('Background location permission not granted');
  }

  const isRunning = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  if (!isRunning) {
    await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      distanceInterval: 20, // update every 20 meters
      timeInterval: 15000,  // or every 15 seconds
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'Phantom is tracking you 👻',
        notificationBody: 'You are visible. Earning credits.',
        notificationColor: '#8B5CF6',
      },
    });
  }
}

export async function stopBackgroundLocationTracking() {
  const isRunning = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  if (isRunning) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  }
}
