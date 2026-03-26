import React, { useRef } from 'react';
import {
  Modal, View, StyleSheet, TouchableOpacity,
  Text, ActivityIndicator, Alert,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { supabase } from '../lib/supabase';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

// ─── Replace with your Razorpay TEST Key ID (safe to be in client code) ───────
const RAZORPAY_KEY_ID = 'rzp_test_STEElLuxYQEBdL';
// ──────────────────────────────────────────────────────────────────────────────

function buildCheckoutHTML({ orderId, amount, phone, name }) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body style="margin:0;background:#0D0D14;">
<script>
  var options = {
    key: '${RAZORPAY_KEY_ID}',
    amount: ${amount * 100},
    currency: 'INR',
    name: 'Phantom',
    description: 'Credits Purchase',
    order_id: '${orderId}',
    prefill: {
      contact: '${phone}',
      name: '${name}',
    },
    theme: { color: '#8B5CF6' },
    modal: {
      ondismiss: function() {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'dismissed' }));
      }
    },
    handler: function(response) {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'success',
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_order_id: response.razorpay_order_id,
        razorpay_signature: response.razorpay_signature,
      }));
    }
  };
  var rzp = new Razorpay(options);
  rzp.on('payment.failed', function(response) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'failed',
      error: response.error.description,
    }));
  });
  // Auto-open on load
  window.onload = function() { rzp.open(); };
</script>
</body>
</html>`;
}

export function PaymentWebViewModal({ visible, pkg, userId, phone, onSuccess, onClose }) {
  const webviewRef = useRef(null);

  if (!pkg) return null;

  async function handleMessage(event) {
    try {
      const data = JSON.parse(event.nativeEvent.data);

      if (data.type === 'dismissed' || data.type === 'failed') {
        if (data.type === 'failed') {
          Alert.alert('Payment Failed', data.error ?? 'Something went wrong.');
        }
        onClose();
        return;
      }

      if (data.type === 'success') {
        // Verify on backend — never trust client alone
        const { data: result, error } = await supabase.functions.invoke('verify-payment', {
          body: {
            razorpay_order_id: data.razorpay_order_id,
            razorpay_payment_id: data.razorpay_payment_id,
            razorpay_signature: data.razorpay_signature,
            userId,
            credits: pkg.credits,
          },
        });

        if (error || !result?.success) {
          Alert.alert('Verification Failed', 'Payment received but could not verify. Contact support.');
          onClose();
          return;
        }

        onSuccess(result.newCredits);
        onClose();
      }
    } catch (e) {
      console.error('WebView message error:', e);
    }
  }

  const html = buildCheckoutHTML({
    orderId: pkg.orderId,
    amount: pkg.priceINR,
    phone: phone ?? '',
    name: 'Phantom User',
  });

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Complete Payment</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* WebView */}
        <WebView
          ref={webviewRef}
          source={{ html }}
          onMessage={handleMessage}
          startInLoadingState
          renderLoading={() => (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color={colors.purple} />
              <Text style={styles.loadingText}>Opening checkout…</Text>
            </View>
          )}
          style={styles.webview}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D14' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 16,
    backgroundColor: colors.bgCard,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: { ...typography.bodyMedium, color: colors.textPrimary, fontSize: 16 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { color: colors.textSecondary, fontSize: 14 },
  webview: { flex: 1 },
  loadingOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: '#0D0D14',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  loadingText: { ...typography.body, color: colors.textSecondary },
});
