const MESSAGES = {
  "auth/invalid-email": "That email address does not look right. Check it and try again.",
  "auth/invalid-credential": "Email or password is incorrect.",
  "auth/user-not-found": "Email or password is incorrect.",
  "auth/wrong-password": "Email or password is incorrect.",
  "auth/email-already-in-use": "An account with this email already exists. Try logging in instead.",
  "auth/weak-password": "That password is too weak. Use at least 8 characters.",
  "auth/too-many-requests": "Too many tries. Wait a little while and try again.",
  "auth/network-request-failed": "The network request failed. Check your connection and try again.",
  "permission-denied": "You do not have permission to do that. Sign in and try again.",
  "unavailable": "The service is unavailable right now. Try again in a little while."
};

export function friendlyError(error, fallback) {
  return MESSAGES[error?.code] || fallback;
}

export function showStatus(element, message, kind = "") {
  element.textContent = message;
  element.className = kind ? `status ${kind}` : "status";
  element.hidden = !message;
}
