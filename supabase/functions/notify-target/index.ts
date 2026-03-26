import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SMS_MESSAGE =
  `Someone is trying to avoid you, don't worry, you can get paid for it.\n\n` +
  `Download (Android): https://expo.dev/artifacts/eas/tZBm5A2CkiZ3G5KeQwskoF.apk\n\n` +
  `iOS: Download Expo Go from App Store, then enter: ` +
  `exp://u.expo.dev/0e84880a-5309-4d45-b9e7-9154d13decde?channel-name=production`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { targetPhone } = await req.json();

    if (!targetPhone) {
      return new Response(JSON.stringify({ error: 'targetPhone is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Initialize Supabase with service role (bypasses RLS for lookup)
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Check if target is registered and has a push token
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, push_token')
      .eq('phone', targetPhone)
      .single();

    let channel = 'none';

    if (profile?.push_token) {
      // ── Path 1: Registered → Expo push notification (free, instant) ──
      const pushRes = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: profile.push_token,
          title: '👻 Someone is avoiding you',
          body: 'An anonymous user placed a bounty on you. Go Visible in Phantom to earn 8 credits.',
          data: { type: 'bounty_placed' },
        }),
      });
      if (pushRes.ok) channel = 'push';

    } else {
      // ── Path 2: Not on app → Vonage SMS (international, no India DLT required) ──
      const vonageKey = Deno.env.get('VONAGE_API_KEY');
      const vonageSecret = Deno.env.get('VONAGE_API_SECRET');
      const vonageFrom = Deno.env.get('VONAGE_FROM') ?? 'Phantom';

      if (!vonageKey || !vonageSecret) {
        console.warn('Vonage credentials not configured');
        // Return 'none' silently — frontend will NOT show share sheet
        return new Response(
          JSON.stringify({ channel: 'none', reason: 'sms_not_configured' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Vonage needs E.164 format: +919876543210
      const e164 = targetPhone.replace(/\s+/g, '');

      const smsRes = await fetch('https://rest.nexmo.com/sms/json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          api_key: vonageKey,
          api_secret: vonageSecret,
          from: vonageFrom,
          to: e164,
          text: SMS_MESSAGE,
        }).toString(),
      });

      const smsJson = await smsRes.json();
      console.log('Vonage response:', JSON.stringify(smsJson));

      // Vonage returns messages array; status "0" means success
      const msgStatus = smsJson?.messages?.[0]?.status;
      if (msgStatus === '0') {
        channel = 'sms';
      } else {
        const errText = smsJson?.messages?.[0]?.['error-text'] ?? 'Vonage failed';
        console.error('Vonage error:', errText);
        // Don't throw — return 'none' so frontend shows a neutral message
        return new Response(
          JSON.stringify({ channel: 'none', error: errText }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    return new Response(JSON.stringify({ channel }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (err) {
    console.error('notify-target error:', err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
