import { auth } from "../firebase.mjs";
import { createUserWithEmailAndPassword, updateProfile } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { friendlyError, showStatus } from "../messages.js";

const status = document.getElementById("status");
const button = document.getElementById("btn2");
const value = (id) => document.getElementById(id).value.trim();

document.getElementById("signup-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const firstName = value("F-name"), lastName = value("L-name");
  const email = value("C-Email"), password = document.getElementById("C-password").value;
  if (!firstName || !lastName) return showStatus(status, "Write your first and last name.", "error");
  if (!email) return showStatus(status, "Write your email first.", "error");
  if (password.length < 8) return showStatus(status, "Use a password of at least 8 characters.", "error");
  button.disabled = true;
  showStatus(status, "Creating your account.");
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    try {
      await updateProfile(credential.user, { displayName: `${firstName} ${lastName}` });
    } catch {
      // The account exists even if the display name could not be saved.
    }
    showStatus(status, "Account created. Taking you to log in.", "ok");
    window.location.href = "../Login/login.html";
  } catch (error) {
    button.disabled = false;
    showStatus(status, friendlyError(error, "The account could not be created. Check your details and try again."), "error");
  }
});
