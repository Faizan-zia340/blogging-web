import { auth } from "../firebase.mjs";
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { friendlyError, showStatus } from "../messages.js";

const status = document.getElementById("status");
const button = document.getElementById("btn1");
const forgotButton = document.getElementById("forgot");
const emailInput = document.getElementById("email");

document.getElementById("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = emailInput.value.trim();
  const password = document.getElementById("password").value;
  if (!email) return showStatus(status, "Write your email first.", "error");
  if (!password) return showStatus(status, "Write your password first.", "error");
  button.disabled = true;
  showStatus(status, "Logging you in.");
  try {
    await signInWithEmailAndPassword(auth, email, password);
    showStatus(status, "Logged in. Taking you to your posts.", "ok");
    window.location.href = "../index.html";
  } catch (error) {
    button.disabled = false;
    showStatus(status, friendlyError(error, "Log in failed. Check your details and try again."), "error");
  }
});

forgotButton.addEventListener("click", async () => {
  const email = emailInput.value.trim();
  if (!email) {
    showStatus(status, "Write your email first, then choose Forgot password.", "error");
    emailInput.focus();
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showStatus(status, "That email address does not look right. Check it and try again.", "error");
    emailInput.focus();
    return;
  }
  forgotButton.disabled = true;
  showStatus(status, "Sending the password reset email.");
  try {
    await sendPasswordResetEmail(auth, email);
    showStatus(status, "Password reset email sent. Check your inbox.", "ok");
  } catch (error) {
    showStatus(status, friendlyError(error, "Could not send the reset email. Check your email address and try again."), "error");
  } finally {
    forgotButton.disabled = false;
  }
});
