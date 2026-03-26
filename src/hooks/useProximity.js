import { useState, useEffect, useRef, useCallback } from 'react';
import * as Notifications from 'expo-notifications';
import { supabase } from '../lib/supabase';
import { getDistance, PROXIMITY_ALERT_METERS, STALKER_ALERT_METERS, STALKER_TIME_MS } from '../lib/haversine';

/**
 * useProximity — subscribes to realtime location updates for a target user
 * and runs the proximity / stalker guard logic.
 *
 * @param {string|null} myUserId          - current user's id
 * @param {string|null} targetUserId      - the paired user's id
 * @param {object|null} myLocation        - {lat, lng} of current user
 * @param {function}    onStopTracking    - called when stalker guard fires
 */
export function useProximity(myUserId, targetUserId, myLocation, onStopTracking) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'safe' | 'warning'
  const [distance, setDistance] = useState(null);
  const stalkerStartRef = useRef(null);
  const channelRef = useRef(null);

  const checkStalker = useCallback(
    (dist) => {
      if (dist <= STALKER_ALERT_METERS) {
        if (!stalkerStartRef.current) {
          stalkerStartRef.current = Date.now();
        } else if (Date.now() - stalkerStartRef.current >= STALKER_TIME_MS) {
          // 3 minutes under 20m — fire safety guardrail
          onStopTracking?.();
          Notifications.scheduleNotificationAsync({
            content: {
              title: '⚠️ Safety Alert',
              body: "Someone has been within 20m of you for 3+ minutes. Location sharing has been stopped.",
              data: { type: 'stalker_alert' },
            },
            trigger: null,
          });
          stalkerStartRef.current = null;
        }
      } else {
        stalkerStartRef.current = null;
      }
    },
    [onStopTracking]
  );

  useEffect(() => {
    if (!myUserId || !targetUserId) return;

    // Subscribe to realtime updates for the target's location row
    channelRef.current = supabase
      .channel(`location:${targetUserId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'locations',
          filter: `user_id=eq.${targetUserId}`,
        },
        async (payload) => {
          const targetLoc = payload.new;
          if (!targetLoc || !myLocation) return;

          const dist = getDistance(myLocation.lat, myLocation.lng, targetLoc.lat, targetLoc.lng);
          setDistance(Math.round(dist));

          if (dist <= PROXIMITY_ALERT_METERS) {
            setStatus('warning');
            // Notify both users
            await Notifications.scheduleNotificationAsync({
              content: {
                title: '👻 Proximity Alert!',
                body: `Someone you're avoiding is within ${Math.round(dist)}m. Stay aware.`,
                data: { type: 'proximity_alert', distance: dist },
              },
              trigger: null,
            });
            checkStalker(dist);
          } else {
            setStatus('safe');
          }
        }
      )
      .subscribe();

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [myUserId, targetUserId, myLocation, checkStalker]);

  return { status, distance };
}
