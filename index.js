import { app, auth } from "./firebase.mjs";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  addDoc, collection, deleteDoc, doc, getDocs, getFirestore, serverTimestamp, updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { friendlyError, showStatus } from "./messages.js";

const db = getFirestore(app);
const $ = (id) => document.getElementById(id);
const titleInput = $("title"), contentInput = $("post_content"), status = $("status");
const postBtn = $("post_btn"), updateBtn = $("update_btn"), cancelBtn = $("cancel_btn");
const list = $("post-list");
let user = null, editingId = null;

function setBusy(busy) {
  postBtn.disabled = updateBtn.disabled = cancelBtn.disabled = busy;
}

function resetForm() {
  editingId = null;
  titleInput.value = "";
  contentInput.value = "";
  postBtn.hidden = false;
  updateBtn.hidden = cancelBtn.hidden = true;
  $("write-heading").textContent = "Write a post";
}

function readPost() {
  const Title = titleInput.value.trim();
  const Post_Content = contentInput.value.trim();
  if (!Title) return showStatus(status, "Write a title first.", "error"), null;
  if (Title.length > 120) return showStatus(status, "The title is too long. Keep it within 120 characters.", "error"), null;
  if (!Post_Content) return showStatus(status, "Write something in your post first.", "error"), null;
  if (Post_Content.length > 5000) return showStatus(status, "The post is too long. Keep it within 5,000 characters.", "error"), null;
  return { Title, Post_Content };
}

function emptyMessage(text) {
  const p = document.createElement("p");
  p.className = "empty";
  p.textContent = text;
  list.replaceChildren(p);
}

function renderPost(id, data) {
  const article = document.createElement("article");
  article.className = "post";
  const heading = document.createElement("h3");
  heading.textContent = String(data.Title ?? "Untitled");
  const body = document.createElement("p");
  body.textContent = String(data.Post_Content ?? "");
  const actions = document.createElement("div");
  actions.className = "actions";

  const edit = document.createElement("button");
  edit.className = "btn secondary";
  edit.type = "button";
  edit.textContent = "Edit";
  edit.addEventListener("click", () => {
    editingId = id;
    titleInput.value = String(data.Title ?? "");
    contentInput.value = String(data.Post_Content ?? "");
    postBtn.hidden = true;
    updateBtn.hidden = cancelBtn.hidden = false;
    $("write-heading").textContent = "Update your post";
    showStatus(status, "Change the text, then choose Update post.");
    titleInput.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  const remove = document.createElement("button");
  remove.className = "btn danger";
  remove.type = "button";
  remove.textContent = "Delete";
  remove.addEventListener("click", async () => {
    if (!window.confirm("Delete this post? This cannot be undone.")) return;
    remove.disabled = true;
    try {
      await deleteDoc(doc(db, "user", id));
      if (editingId === id) resetForm();
      showStatus(status, "Post deleted.", "ok");
      await loadPosts();
    } catch (error) {
      remove.disabled = false;
      showStatus(status, friendlyError(error, "The post could not be deleted. Try again."), "error");
    }
  });

  // Only the writer who owns a post can change it. Older posts saved
  // without an owner stay readable for everyone, with no buttons.
  if (user && data.uid === user.uid) actions.append(edit, remove);
  article.append(heading, body, actions);
  return article;
}

async function loadPosts() {
  emptyMessage("Loading posts.");
  try {
    const snapshot = await getDocs(collection(db, "user"));
    // Everyone's posts show in one feed, signed in or not. Only the
    // Edit and Delete buttons are limited to the post's own writer.
    const posts = [];
    snapshot.forEach((item) => posts.push({ id: item.id, data: item.data() }));
    // Newest first. Older posts saved without a date stay at the
    // bottom instead of disappearing.
    const postedAt = (data) => (data.createdAt?.seconds ?? 0) * 1e9 + (data.createdAt?.nanoseconds ?? 0);
    posts.sort((a, b) => postedAt(b.data) - postedAt(a.data));
    if (!posts.length) return emptyMessage("No posts yet. The first post will appear here.");
    list.replaceChildren(...posts.map(({ id, data }) => renderPost(id, data)));
  } catch (error) {
    emptyMessage("Posts could not be loaded.");
    showStatus(status, friendlyError(error, "Posts could not be loaded. Try again."), "error");
  }
}

$("post-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!user) return showStatus(status, "Please log in first. You need an account to post.", "error");
  const post = readPost();
  if (!post) return;
  setBusy(true);
  try {
    await addDoc(collection(db, "user"), { ...post, uid: user.uid, createdAt: serverTimestamp() });
    resetForm();
    showStatus(status, "Your post is published.", "ok");
    await loadPosts();
  } catch (error) {
    showStatus(status, friendlyError(error, "Your post could not be saved. Try again."), "error");
  } finally {
    setBusy(false);
  }
});

updateBtn.addEventListener("click", async () => {
  if (!user) return showStatus(status, "Please log in first. You need an account to update a post.", "error");
  if (!editingId) return showStatus(status, "Choose Edit on a post first.", "error");
  const post = readPost();
  if (!post) return;
  setBusy(true);
  try {
    await updateDoc(doc(db, "user", editingId), { ...post, uid: user.uid, updatedAt: serverTimestamp() });
    resetForm();
    showStatus(status, "Your post is updated.", "ok");
    await loadPosts();
  } catch (error) {
    showStatus(status, friendlyError(error, "Your post could not be updated. Try again."), "error");
  } finally {
    setBusy(false);
  }
});

cancelBtn.addEventListener("click", () => {
  resetForm();
  showStatus(status, "");
});

$("logout").addEventListener("click", async () => {
  try {
    await signOut(auth);
    window.location.href = "Login/login.html";
  } catch (error) {
    showStatus(status, friendlyError(error, "Log out failed. Try again."), "error");
  }
});

onAuthStateChanged(auth, (currentUser) => {
  user = currentUser;
  $("logout").hidden = !user;
  $("login-link").hidden = Boolean(user);
  if (!user) {
    resetForm();
    showStatus(status, "Please log in first. You need an account to post.", "error");
    // Visitors can read everyone's posts. Login is only needed to
    // write, update or delete a post.
    loadPosts();
    return;
  }
  showStatus(status, "");
  loadPosts();
});
