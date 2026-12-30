
  // Import the functions you need from the SDKs you need
  import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
  import { getAuth} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
  // TODO: Add SDKs for Firebase products that you want to use
  // https://firebase.google.com/docs/web/setup#available-libraries

  // Your web app's Firebase configuration
  // For Firebase JS SDK v7.20.0 and later, measurementId is optional
  const firebaseConfig = {
    apiKey: "AIzaSyCXHPrsyIt4WAuyH0HHJgjxvZVkjcC2t-g",
    authDomain: "blogging-web-c9487.firebaseapp.com",
    projectId: "blogging-web-c9487",
    storageBucket: "blogging-web-c9487.firebasestorage.app",
    messagingSenderId: "784835894618",
    appId: "1:784835894618:web:de658ae03eca81c1b9e763"
  };

  // Initialize Firebase
export  const app = initializeApp(firebaseConfig);
 export const auth = getAuth(app);
