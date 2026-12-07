'use client';

/** In-app browsers (LinkedIn, Instagram, Facebook...) often block the microphone. */
function inAppBrowserName(): string | null {
  const ua = navigator.userAgent;
  if (/LinkedInApp/i.test(ua)) return 'LinkedIn';
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook';
  if (/\bLine\//i.test(ua)) return 'LINE';
  if (/Snapchat/i.test(ua)) return 'Snapchat';
  return null;
}

/**
 * Asks for the microphone before connecting the call and explains what to do if it isn't available.
 * Call it first thing in a click handler: mobile browsers only show the permission prompt for a user gesture.
 * Returns an error message for the user, or null when the microphone works.
 */
export async function checkMicrophone(): Promise<string | null> {
  const inApp = inAppBrowserName();

  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    return inApp
      ? `The ${inApp} in-app browser can't use your microphone. Open this page in Chrome or Safari.`
      : 'The microphone only works on a secure (https) page. Open the live site address instead of a local network address.';
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach(track => track.stop());
    return null;
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    if (inApp) return `The ${inApp} in-app browser blocked the microphone. Open this page in Chrome or Safari.`;
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return 'Microphone access is blocked. Allow it for this site in your browser settings (tap the icon next to the address), then try again.';
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No microphone was found on this device.';
    if (name === 'NotReadableError' || name === 'AbortError') {
      return 'Your microphone is busy in another app, such as a phone or video call. Close it and try again.';
    }
    return 'Could not access your microphone. Check the permission and try again.';
  }
}
