import { app, auth } from "./firebase.mjs";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  addDoc, collection, deleteDoc, doc, getDocs, getFirestore, serverTimestamp, setDoc, updateDoc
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


const COMMENT_LIMIT = 500;

function postLink(id) {
  return `${window.location.origin}${window.location.pathname}#post-${id}`;
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const box = document.createElement("textarea");
  box.value = text;
  box.style.position = "fixed";
  box.style.opacity = "0";
  document.body.append(box);
  box.select();
  document.execCommand("copy");
  box.remove();
}

function smallButton(label, className = "social-btn") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  return button;
}

// Like, comment and share under every post.
// Likes live at user/{postId}/likes/{uid}, one document per person, so
// one account can only like a post once. Comments live at
// user/{postId}/comments/{commentId} with text, uid, authorName and
// createdAt. Only the comment writer sees Delete on their own comment.
function socialSection(id, data) {
  const title = String(data.Title ?? "Untitled");
  const wrap = document.createElement("div");
  wrap.className = "social";

  const bar = document.createElement("div");
  bar.className = "social-bar";
  const likeBtn = smallButton("Like");
  likeBtn.setAttribute("aria-pressed", "false");
  const commentBtn = smallButton("Comments");
  commentBtn.setAttribute("aria-expanded", "false");
  const shareBtn = smallButton("Share");
  shareBtn.setAttribute("aria-expanded", "false");
  bar.append(likeBtn, commentBtn, shareBtn);

  const note = document.createElement("p");
  note.className = "social-note";
  note.setAttribute("role", "status");
  note.setAttribute("aria-live", "polite");
  note.hidden = true;
  const say = (message) => { note.textContent = message; note.hidden = !message; };

  let likeCount = 0, liked = false, commentCount = 0;
  const paintLike = () => {
    likeBtn.textContent = likeCount ? `Like · ${likeCount}` : "Like";
    likeBtn.classList.toggle("liked", liked);
    likeBtn.setAttribute("aria-pressed", String(liked));
  };
  const paintComments = () => {
    commentBtn.textContent = commentCount ? `Comments · ${commentCount}` : "Comments";
  };

  const likesRef = collection(db, "user", id, "likes");
  const commentsRef = collection(db, "user", id, "comments");

  async function loadCounts() {
    try {
      const likes = await getDocs(likesRef);
      likeCount = likes.size;
      liked = Boolean(user) && likes.docs.some((item) => item.id === user.uid);
      paintLike();
    } catch { /* Counts stay hidden until the rules allow reading. */ }
    try {
      commentCount = (await getDocs(commentsRef)).size;
      paintComments();
    } catch { /* Same as above. */ }
  }

  likeBtn.addEventListener("click", async () => {
    if (!user) return say("Please log in first. You need an account to like a post.");
    likeBtn.disabled = true;
    try {
      if (liked) {
        await deleteDoc(doc(db, "user", id, "likes", user.uid));
        liked = false;
        likeCount = Math.max(0, likeCount - 1);
      } else {
        await setDoc(doc(db, "user", id, "likes", user.uid), { uid: user.uid, createdAt: serverTimestamp() });
        liked = true;
        likeCount += 1;
      }
      paintLike();
      say("");
    } catch (error) {
      say(friendlyError(error, "Your like could not be saved. Try again."));
    } finally {
      likeBtn.disabled = false;
    }
  });

  const shareMenu = document.createElement("div");
  shareMenu.className = "share-menu";
  shareMenu.hidden = true;
  const link = postLink(id);
  const shareText = `${title} on Blogging Web`;
  const shareTargets = [
    ["WhatsApp", `https://wa.me/?text=${encodeURIComponent(`${shareText} ${link}`)}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`],
    ["X", `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(link)}`],
    ["Threads", `https://www.threads.net/intent/post?text=${encodeURIComponent(`${shareText} ${link}`)}`]
  ];
  for (const [label, href] of shareTargets) {
    const item = document.createElement("a");
    item.className = "share-item";
    item.href = href;
    item.target = "_blank";
    item.rel = "noopener noreferrer";
    item.textContent = label;
    shareMenu.append(item);
  }
  const instagramBtn = smallButton("Instagram", "share-item");
  instagramBtn.addEventListener("click", async () => {
    try {
      await copyText(link);
      say("Link copied. Paste it on Instagram to share this post.");
    } catch {
      say("The link could not be copied. Copy it from the address bar instead.");
    }
  });
  const copyBtn = smallButton("Copy link", "share-item");
  copyBtn.addEventListener("click", async () => {
    try {
      await copyText(link);
      say("Link copied.");
    } catch {
      say("The link could not be copied. Copy it from the address bar instead.");
    }
  });
  shareMenu.append(instagramBtn, copyBtn);
  if (navigator.share) {
    const moreBtn = smallButton("More ways to share", "share-item");
    moreBtn.addEventListener("click", async () => {
      try {
        await navigator.share({ title: shareText, text: shareText, url: link });
      } catch { /* The reader closed the share sheet. */ }
    });
    shareMenu.append(moreBtn);
  }
  shareBtn.addEventListener("click", () => {
    shareMenu.hidden = !shareMenu.hidden;
    shareBtn.setAttribute("aria-expanded", String(!shareMenu.hidden));
  });

  const commentsBox = document.createElement("div");
  commentsBox.className = "comments";
  commentsBox.hidden = true;
  const commentList = document.createElement("div");
  commentList.className = "comment-list";

  function renderComment(commentId, comment) {
    const item = document.createElement("div");
    item.className = "comment";
    const name = String(comment.authorName ?? "Reader");
    const initial = document.createElement("span");
    initial.className = "comment-initial";
    initial.setAttribute("aria-hidden", "true");
    initial.textContent = name.trim().charAt(0).toUpperCase() || "R";
    const main = document.createElement("div");
    const who = document.createElement("p");
    who.className = "comment-who";
    who.textContent = name;
    const text = document.createElement("p");
    text.className = "comment-text";
    text.textContent = String(comment.text ?? "");
    main.append(who, text);
    item.append(initial, main);
    if (user && comment.uid === user.uid) {
      const remove = smallButton("Delete comment", "comment-delete");
      remove.addEventListener("click", async () => {
        if (!window.confirm("Delete this comment? This cannot be undone.")) return;
        remove.disabled = true;
        try {
          await deleteDoc(doc(db, "user", id, "comments", commentId));
          item.remove();
          commentCount = Math.max(0, commentCount - 1);
          paintComments();
          say("Comment deleted.");
        } catch (error) {
          remove.disabled = false;
          say(friendlyError(error, "The comment could not be deleted. Try again."));
        }
      });
      main.append(remove);
    }
    return item;
  }

  let commentsLoaded = false;
  async function loadComments() {
    commentList.replaceChildren(Object.assign(document.createElement("p"), { className: "comment-empty", textContent: "Loading comments." }));
    try {
      const snapshot = await getDocs(commentsRef);
      const comments = [];
      snapshot.forEach((item) => comments.push({ id: item.id, data: item.data() }));
      const at = (c) => (c.createdAt?.seconds ?? 0) * 1e9 + (c.createdAt?.nanoseconds ?? 0);
      comments.sort((a, b) => at(a.data) - at(b.data));
      commentCount = comments.length;
      paintComments();
      if (!comments.length) {
        commentList.replaceChildren(Object.assign(document.createElement("p"), { className: "comment-empty", textContent: "No comments yet. Be the first to write one." }));
      } else {
        commentList.replaceChildren(...comments.map((c) => renderComment(c.id, c.data)));
      }
      commentsLoaded = true;
    } catch (error) {
      commentList.replaceChildren(Object.assign(document.createElement("p"), { className: "comment-empty", textContent: "Comments could not be loaded." }));
      say(friendlyError(error, "Comments could not be loaded. Try again."));
    }
  }

  commentsBox.append(commentList);
  if (user) {
    const form = document.createElement("form");
    form.className = "comment-form";
    form.noValidate = true;
    const label = document.createElement("label");
    label.textContent = "Write a comment";
    const input = document.createElement("textarea");
    input.className = "comment-input";
    input.maxLength = COMMENT_LIMIT;
    input.placeholder = "Write your comment here";
    input.setAttribute("aria-label", "Write a comment");
    label.htmlFor = input.id = `comment-${id}`;
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = `Up to ${COMMENT_LIMIT} characters.`;
    const send = smallButton("Comment", "btn comment-send");
    send.type = "submit";
    form.append(label, input, hint, send);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return say("Write something first, then choose Comment.");
      if (text.length > COMMENT_LIMIT) return say(`Keep your comment within ${COMMENT_LIMIT} characters.`);
      send.disabled = true;
      try {
        const authorName = String(user.displayName || "Reader").slice(0, 60);
        const saved = await addDoc(commentsRef, { text, uid: user.uid, authorName, createdAt: serverTimestamp() });
        input.value = "";
        commentList.querySelector(".comment-empty")?.remove();
        commentList.append(renderComment(saved.id, { text, uid: user.uid, authorName }));
        commentCount += 1;
        paintComments();
        say("Your comment is published.");
      } catch (error) {
        say(friendlyError(error, "Your comment could not be saved. Try again."));
      } finally {
        send.disabled = false;
      }
    });
    commentsBox.append(form);
  } else {
    const prompt = document.createElement("p");
    prompt.className = "comment-login";
    prompt.append("Log in to write a comment. ");
    const loginLink = document.createElement("a");
    loginLink.href = "Login/login.html";
    loginLink.textContent = "Log in";
    prompt.append(loginLink);
    commentsBox.append(prompt);
  }

  commentBtn.addEventListener("click", () => {
    commentsBox.hidden = !commentsBox.hidden;
    commentBtn.setAttribute("aria-expanded", String(!commentsBox.hidden));
    if (!commentsBox.hidden && !commentsLoaded) loadComments();
  });

  wrap.append(bar, shareMenu, note, commentsBox);
  loadCounts();
  return wrap;
}

function renderPost(id, data) {
  const article = document.createElement("article");
  article.className = "post";
  article.id = `post-${id}`;
  const heading = document.createElement("h3");
  heading.textContent = String(data.Title ?? "Untitled");
  const body = document.createElement("p");
  body.textContent = String(data.Post_Content ?? "");
  const meta = document.createElement("p");
  meta.className = "post-meta";
  const words = body.textContent.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  const parts = [];
  if (data.createdAt?.seconds) {
    parts.push(new Date(data.createdAt.seconds * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }));
  }
  parts.push(minutes === 1 ? "1 minute read" : `${minutes} minutes read`);
  meta.textContent = parts.join(" · ");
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
  article.append(heading, meta, body, actions, socialSection(id, data));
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
