import { auth } from "../firebase.mjs";
import { signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { friendlyError, showStatus } from "../messages.js";

const status = document.getElementById("status");
const button = document.getElementById("btn1");

document.getElementById("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.getElementById("email").value.trim();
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
