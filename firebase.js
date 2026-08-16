const firebaseConfig = {
  apiKey: "AIzaSyAlJWmrWVJev_gI0tsGbXKQJfvCqjxnymk",
  authDomain: "chat-app-fa683.firebaseapp.com",
  projectId: "chat-app-fa683",
  storageBucket: "chat-app-fa683.firebasestorage.app",
  messagingSenderId: "722687966363",
  appId: "1:722687966363:web:e468a927f7cf5d4d7bda3e",
  measurementId: "G-L5HZ35EEJV"
};

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);

console.log('Firebase initialized');