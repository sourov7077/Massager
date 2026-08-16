// ==================== DOM এলিমেন্টস ====================
const authScreen = document.getElementById('authScreen');
const splashScreen = document.getElementById('splashScreen');
const messengerApp = document.getElementById('messengerApp');
const authError = document.getElementById('authError');
const privateChatList = document.getElementById('privateChatList');
const groupChatList = document.getElementById('groupChatList');
const requestList = document.getElementById('requestList');
const postsListPanel = document.getElementById('postsListPanel');
const postsFeed = document.getElementById('postsFeed');
const postsPanel = document.getElementById('postsPanel');
const profileImage = document.getElementById('profileImage');
const profileFullName = document.getElementById('profileFullName');
const profileUsername = document.getElementById('profileUsername');
const noChatSelectedView = document.getElementById('noChatSelectedView');
const chatHeaderView = document.getElementById('chatHeaderView');
const chatHeaderAvatar = document.getElementById('chatHeaderAvatar');
const chatHeaderName = document.getElementById('chatHeaderName');
const chatHeaderStatus = document.getElementById('chatHeaderStatus');
const messagesContainer = document.getElementById('messagesContainer');
const messageInputArea = document.getElementById('messageInputArea');
const messageInput = document.getElementById('messageInput');
const typingIndicator = document.getElementById('typingIndicator');
const infoSidebar = document.getElementById('infoSidebar');
const bottomNav = document.getElementById('bottomNav');

// ==================== গ্লোবাল ভেরিয়েবল ====================
let currentUser = null;
let currentUserData = null;
let currentChat = null;
let currentChatType = null;
let messagesUnsubscribe = null;
let typingTimeout = null;
let selectedGroupMembers = new Set();
let chatListUnsubscribe = null;
let friendRequestsUnsubscribe = null;
let groupsUnsubscribe = null;
let postsUnsubscribe = null;
let currentSelectedMessageId = null;
let currentSelectedChatType = null;
let forwardMessageText = '';
let currentPostImageFile = null;
let currentViewingPostId = null;
let currentViewingProfileUserId = null;

// মডাল রেফারেন্স
const postModal = document.getElementById('postModal');
const groupModal = document.getElementById('groupModal');
const postViewModal = document.getElementById('postViewModal');
const commentModal = document.getElementById('commentModal');
const profileViewModal = document.getElementById('profileViewModal');

// স্প্ল্যাশ স্ক্রিন অটো হাইড
setTimeout(() => {
  if (splashScreen) splashScreen.style.display = 'none';
  if (authScreen) authScreen.style.display = 'flex';
}, 3000);

// ==================== হেল্পার ফাংশন ====================
function showToast(message, type = 'success') {
  const toast = document.getElementById('toastNotification');
  if (!toast) return;
  const icon = toast.querySelector('i');
  icon.className = type === 'success' ? 'fas fa-check-circle' : 'fas fa-exclamation-circle';
  toast.querySelector('span').textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatTime(timestamp) {
  if (!timestamp) return '';
  let date;
  if (timestamp?.toDate) {
    date = timestamp.toDate();
  } else if (timestamp?.seconds) {
    date = new Date(timestamp.seconds * 1000);
  } else {
    date = new Date(timestamp);
  }
  
  const now = new Date();
  const diff = now - date;
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  
  if (hours < 1) {
    const mins = Math.floor(diff / (1000 * 60));
    return mins === 0 ? 'এখনই' : `${mins} মিনিট আগে`;
  } else if (hours < 24) {
    return `${hours} ঘন্টা আগে`;
  } else {
    return `${days} দিন আগে`;
  }
}

function generateUniqueUsername(fullName, email) {
  let base = fullName || email.split('@')[0];
  base = base.toLowerCase().replace(/[^a-z0-9]/g, '');
  const randomNum = Math.floor(Math.random() * 9999);
  return `${base}_${randomNum}`;
}

// ==================== ইমেজ আপলোড ফাংশন ====================
async function uploadImage(file, path = 'posts') {
  if (!file) return null;
  
  if (file.size > 5 * 1024 * 1024) {
    showToast('ছবির সাইজ 5MB এর কম হতে হবে', 'error');
    return null;
  }
  
  if (!file.type.startsWith('image/')) {
    showToast('শুধু ইমেজ ফাইল সাপোর্ট করে', 'error');
    return null;
  }
  
  const fileName = `${path}/${currentUser.uid}_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`;
  const storageRef = storage.ref(fileName);
  
  try {
    showToast('ছবি আপলোড হচ্ছে...', 'info');
    await storageRef.put(file);
    const downloadURL = await storageRef.getDownloadURL();
    showToast('ছবি আপলোড সম্পূর্ণ!', 'success');
    return downloadURL;
  } catch (error) {
    console.error('Upload error:', error);
    showToast('ছবি আপলোড ব্যর্থ! Firebase Storage চেক করুন', 'error');
    return null;
  }
}

// ==================== ইউজার প্রোফাইল ফাংশন ====================
async function createOrUpdateUserProfile(user, fullName = null) {
  const userRef = db.collection('users').doc(user.uid);
  const userDoc = await userRef.get();
  
  const displayName = fullName || user.displayName || user.email.split('@')[0];
  
  if (!userDoc.exists) {
    const username = generateUniqueUsername(displayName, user.email);
    await userRef.set({
      uid: user.uid,
      displayName: displayName,
      username: username,
      email: user.email,
      bio: '',
      photoURL: `https://ui-avatars.com/api/?background=6366f1&color=fff&name=${encodeURIComponent(displayName[0])}`,
      coverPhoto: '',
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      isOnline: true,
      lastSeen: firebase.firestore.FieldValue.serverTimestamp(),
      friends: [],
      followers: [],
      following: [],
      postCount: 0
    });
    return { displayName, username, photoURL: `https://ui-avatars.com/api/?background=6366f1&color=fff&name=${encodeURIComponent(displayName[0])}` };
  } else {
    await userRef.update({
      isOnline: true,
      lastSeen: firebase.firestore.FieldValue.serverTimestamp()
    });
    const data = userDoc.data();
    if (!data.friends) await userRef.update({ friends: [] });
    if (!data.followers) await userRef.update({ followers: [] });
    if (!data.following) await userRef.update({ following: [] });
    if (!data.postCount) await userRef.update({ postCount: 0 });
    return data;
  }
}

async function updateUserProfile(updates) {
  if (!currentUser) return;
  const userRef = db.collection('users').doc(currentUser.uid);
  await userRef.update(updates);
  currentUserData = { ...currentUserData, ...updates };
  profileFullName.textContent = currentUserData.displayName;
  profileUsername.textContent = `@${currentUserData.username}`;
  if (updates.photoURL) profileImage.src = updates.photoURL;
  showToast('প্রোফাইল আপডেট হয়েছে!');
}

// ==================== অথ ফাংশন ====================
document.getElementById('loginBtn').addEventListener('click', async () => {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  
  if (!email || !password) {
    authError.textContent = 'ইমেইল এবং পাসওয়ার্ড দিন';
    authError.style.display = 'block';
    return;
  }
  
  authError.style.display = 'none';
  const btn = document.getElementById('loginBtn');
  btn.innerHTML = '<div class="loading-spinner"></div>';
  btn.disabled = true;
  
  try {
    await auth.signInWithEmailAndPassword(email, password);
    showToast('লগইন সফল!');
  } catch (error) {
    let message = error.code === 'auth/user-not-found' ? 'ইউজার পাওয়া যায়নি' :
                  error.code === 'auth/wrong-password' ? 'ভুল পাসওয়ার্ড' :
                  error.code === 'auth/invalid-email' ? 'ইনভ্যালিড ইমেইল' : error.message;
    authError.textContent = message;
    authError.style.display = 'block';
  } finally {
    btn.innerHTML = 'লগইন করুন';
    btn.disabled = false;
  }
});

document.getElementById('registerBtn').addEventListener('click', async () => {
  const fullName = document.getElementById('regFullName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  
  if (!fullName || !email || !password) {
    authError.textContent = 'সব তথ্য পূরণ করুন';
    authError.style.display = 'block';
    return;
  }
  
  if (password.length < 6) {
    authError.textContent = 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষর হতে হবে';
    authError.style.display = 'block';
    return;
  }
  
  authError.style.display = 'none';
  const btn = document.getElementById('registerBtn');
  btn.innerHTML = '<div class="loading-spinner"></div>';
  btn.disabled = true;
  
  try {
    const result = await auth.createUserWithEmailAndPassword(email, password);
    await result.user.updateProfile({ displayName: fullName });
    await createOrUpdateUserProfile(result.user, fullName);
    showToast('অ্যাকাউন্ট তৈরি সফল!');
  } catch (error) {
    let message = error.code === 'auth/email-already-in-use' ? 'এই ইমেইল ইতিমধ্যে ব্যবহার হচ্ছে' : error.message;
    authError.textContent = message;
    authError.style.display = 'block';
  } finally {
    btn.innerHTML = 'অ্যাকাউন্ট তৈরি করুন';
    btn.disabled = false;
  }
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  if (currentUser) {
    await db.collection('users').doc(currentUser.uid).update({
      isOnline: false,
      lastSeen: firebase.firestore.FieldValue.serverTimestamp()
    });
  }
  if (chatListUnsubscribe) chatListUnsubscribe();
  if (friendRequestsUnsubscribe) friendRequestsUnsubscribe();
  if (groupsUnsubscribe) groupsUnsubscribe();
  if (messagesUnsubscribe) messagesUnsubscribe();
  if (postsUnsubscribe) postsUnsubscribe();
  await auth.signOut();
  showToast('লগআউট হয়েছে');
});

document.querySelectorAll('.auth-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const tabName = tab.dataset.authTab;
    document.getElementById('loginForm').classList.toggle('active', tabName === 'login');
    document.getElementById('registerForm').classList.toggle('active', tabName === 'register');
    authError.style.display = 'none';
  });
});

// ==================== অথ স্টেট মনিটর ====================
auth.onAuthStateChanged(async (user) => {
  if (user) {
    currentUser = user;
    const userData = await createOrUpdateUserProfile(user);
    currentUserData = userData;
    
    profileFullName.textContent = currentUserData.displayName;
    profileUsername.textContent = `@${currentUserData.username}`;
    profileImage.src = currentUserData.photoURL;
    
    authScreen.style.display = 'none';
    messengerApp.style.display = 'flex';
    messageInput.disabled = false;
    
    showToast(`স্বাগতম ${currentUserData.displayName}! 👋`);
    
    loadPrivateChats();
    loadGroups();
    listenForFriendRequests();
    loadPosts();
    loadSuggestedUsers();
    
    document.getElementById('profileSection').addEventListener('click', (e) => {
      if (!e.target.closest('.logout-button')) {
        toggleProfileEditSection();
      }
    });
    
    profileUsername.addEventListener('click', () => {
      toggleProfileEditSection();
    });
    
  } else {
    currentUser = null;
    currentUserData = null;
    authScreen.style.display = 'flex';
    messengerApp.style.display = 'none';
    messageInput.disabled = true;
    
    if (chatListUnsubscribe) chatListUnsubscribe();
    if (friendRequestsUnsubscribe) friendRequestsUnsubscribe();
    if (groupsUnsubscribe) groupsUnsubscribe();
    if (messagesUnsubscribe) messagesUnsubscribe();
    if (postsUnsubscribe) postsUnsubscribe();
  }
});

// ==================== প্রোফাইল এডিট সেকশন ====================
function toggleProfileEditSection() {
  const editSection = document.getElementById('profileEditSection');
  const profileSection = document.getElementById('profileSection');
  const groupCreateSection = document.getElementById('groupCreateSection');
  
  groupCreateSection.style.display = 'none';
  
  if (editSection.style.display === 'none') {
    document.getElementById('editProfileAvatar').src = currentUserData.photoURL;
    document.getElementById('editFullName').value = currentUserData.displayName;
    document.getElementById('editUsername').value = currentUserData.username;
    document.getElementById('editEmail').value = currentUserData.email;
    document.getElementById('editBio').value = currentUserData.bio || '';
    document.getElementById('editCoverPhoto').value = currentUserData.coverPhoto || '';
    editSection.style.display = 'block';
    profileSection.style.display = 'none';
  } else {
    editSection.style.display = 'none';
    profileSection.style.display = 'flex';
  }
}

document.getElementById('closeProfileEdit').addEventListener('click', () => {
  document.getElementById('profileEditSection').style.display = 'none';
  document.getElementById('profileSection').style.display = 'flex';
});

document.getElementById('updateProfileBtn').addEventListener('click', async () => {
  const newFullName = document.getElementById('editFullName').value.trim();
  const newUsername = document.getElementById('editUsername').value.trim();
  const newBio = document.getElementById('editBio').value.trim();
  const newCoverPhoto = document.getElementById('editCoverPhoto').value.trim();
  
  const updates = {};
  if (newFullName && newFullName !== currentUserData.displayName) updates.displayName = newFullName;
  if (newUsername && newUsername !== currentUserData.username) {
    const existingUser = await db.collection('users').where('username', '==', newUsername).get();
    if (!existingUser.empty && existingUser.docs[0].id !== currentUser.uid) {
      showToast('এই ইউজারনেমটি ইতিমধ্যে নেওয়া হয়েছে', 'error');
      return;
    }
    updates.username = newUsername;
  }
  if (newBio !== currentUserData.bio) updates.bio = newBio;
  if (newCoverPhoto !== currentUserData.coverPhoto) updates.coverPhoto = newCoverPhoto;
  
  if (Object.keys(updates).length > 0) {
    await updateUserProfile(updates);
  } else {
    showToast('কোনো পরিবর্তন নেই');
  }
  
  document.getElementById('profileEditSection').style.display = 'none';
  document.getElementById('profileSection').style.display = 'flex';
});

document.getElementById('changeAvatarBtn').addEventListener('click', () => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const imageUrl = await uploadImage(file, 'avatars');
      if (imageUrl) {
        await updateUserProfile({ photoURL: imageUrl });
        document.getElementById('editProfileAvatar').src = imageUrl;
      }
    }
  };
  input.click();
});

// ==================== প্রোফাইল ভিউ ফাংশন (Index ছাড়া) ====================
window.viewProfile = async function(userId) {
  currentViewingProfileUserId = userId;
  
  try {
    // ইউজার ডাটা লোড
    const userDoc = await db.collection('users').doc(userId).get();
    if (!userDoc.exists) {
      showToast('ইউজার পাওয়া যায়নি', 'error');
      return;
    }
    
    const userData = userDoc.data();
    const isOwnProfile = userId === currentUser.uid;
    const isFollowing = currentUserData?.following?.includes(userId) || false;
    
    // ইউজারের পোস্ট লোড করুন (Index ছাড়া - শুধু userId দিয়ে, orderBy ছাড়া)
    const postsSnapshot = await db.collection('posts')
      .where('userId', '==', userId)
      .get();  // orderBy সরানো হয়েছে
    
    const userPosts = [];
    postsSnapshot.forEach(doc => {
      userPosts.push({ id: doc.id, ...doc.data() });
    });
    // ম্যানুয়ালি সাজান (ক্লায়েন্ট সাইড)
    userPosts.sort((a, b) => {
      const dateA = a.createdAt?.toDate?.() || new Date(0);
      const dateB = b.createdAt?.toDate?.() || new Date(0);
      return dateB - dateA;
    });
    
    const content = document.getElementById('profileViewContent');
    content.innerHTML = `
      <div style="position: relative;">
        ${userData.coverPhoto ? 
          `<img src="${userData.coverPhoto}" class="profile-cover" onerror="this.style.display='none'">` : 
          '<div class="profile-cover" style="background: var(--gradient);"></div>'
        }
        <img src="${userData.photoURL}" class="profile-view-avatar" 
             onerror="this.src='https://ui-avatars.com/api/?background=6366f1&color=fff&name=${userData.displayName[0]}'"
             onclick="viewProfile('${userId}')">
      </div>
      <div class="profile-view-info">
        <div class="profile-view-name">${escapeHtml(userData.displayName)}</div>
        <div class="profile-view-username">@${escapeHtml(userData.username)}</div>
        <div class="profile-view-bio">
          <i class="fas fa-quote-left" style="margin-right: 8px; opacity: 0.5;"></i>
          ${escapeHtml(userData.bio || 'কোনো বায়ো নেই')}
        </div>
        
        <div class="profile-stats">
          <div class="profile-stat">
            <div class="profile-stat-number">${userData.postCount || userPosts.length}</div>
            <div class="profile-stat-label">পোস্ট</div>
          </div>
          <div class="profile-stat">
            <div class="profile-stat-number">${userData.followers?.length || 0}</div>
            <div class="profile-stat-label">ফলোয়ার</div>
          </div>
          <div class="profile-stat">
            <div class="profile-stat-number">${userData.following?.length || 0}</div>
            <div class="profile-stat-label">ফলোইং</div>
          </div>
        </div>
        
        ${!isOwnProfile ? `
          <button class="follow-btn ${isFollowing ? 'following' : ''}" id="profileFollowBtn">
            ${isFollowing ? '<i class="fas fa-check"></i> ফলোইং' : '<i class="fas fa-user-plus"></i> ফলো করুন'}
          </button>
          <button class="message-from-profile-btn" id="profileMessageBtn">
            <i class="fas fa-comment"></i> মেসেজ পাঠান
          </button>
        ` : ''}
        
        <div class="profile-posts-section">
          <div class="profile-posts-title">
            <i class="fas fa-newspaper"></i> পোস্টসমূহ
          </div>
          <div class="profile-posts-grid" id="profilePostsGrid">
            ${userPosts.length === 0 ? 
              '<div style="text-align: center; padding: 30px; color: var(--text-light);"><i class="fas fa-image" style="font-size: 40px; margin-bottom: 10px; opacity: 0.5;"></i><p>কোনো পোস্ট নেই</p></div>' : 
              userPosts.map(post => `
                <div class="profile-post-item" onclick="viewPostDetails('${post.id}')">
                  <div class="profile-post-content">
                    <i class="fas fa-align-left" style="margin-right: 6px; opacity: 0.5;"></i>
                    ${escapeHtml(post.content?.substring(0, 100) || '')}${(post.content?.length || 0) > 100 ? '...' : ''}
                  </div>
                  ${post.imageUrl ? `<img src="${post.imageUrl}" class="profile-post-image" onerror="this.style.display='none'">` : ''}
                  <div class="profile-post-stats">
                    <span><i class="fas fa-heart"></i> ${post.likes?.length || 0}</span>
                    <span><i class="fas fa-comment"></i> ${post.comments?.length || 0}</span>
                  </div>
                </div>
              `).join('')
            }
          </div>
        </div>
      </div>
    `;
    
    if (!isOwnProfile) {
      const followBtn = document.getElementById('profileFollowBtn');
      const messageBtn = document.getElementById('profileMessageBtn');
      
      if (followBtn) {
        followBtn.onclick = async () => {
          const userRef = db.collection('users').doc(currentUser.uid);
          const targetRef = db.collection('users').doc(userId);
          
          if (isFollowing) {
            await userRef.update({ following: firebase.firestore.FieldValue.arrayRemove(userId) });
            await targetRef.update({ followers: firebase.firestore.FieldValue.arrayRemove(currentUser.uid) });
            showToast(`${userData.displayName} কে আনফলো করা হয়েছে`);
          } else {
            await userRef.update({ following: firebase.firestore.FieldValue.arrayUnion(userId) });
            await targetRef.update({ followers: firebase.firestore.FieldValue.arrayUnion(currentUser.uid) });
            showToast(`${userData.displayName} কে ফলো করা হয়েছে`);
          }
          
          currentUserData = await (await db.collection('users').doc(currentUser.uid).get()).data();
          viewProfile(userId);
        };
      }
      
      if (messageBtn) {
        messageBtn.onclick = () => {
          profileViewModal.classList.remove('open');
          openPrivateChat(null, userData);
        };
      }
    }
    
    profileViewModal.classList.add('open');
    
  } catch (error) {
    console.error('Profile view error:', error);
    showToast('প্রোফাইল লোড করতে ব্যর্থ!', 'error');
  }
};

// ==================== পোস্ট লোড ফাংশন (Index ছাড়া) ====================
function loadPosts() {
  if (!currentUser) return;
  
  if (postsUnsubscribe) postsUnsubscribe();
  
  // orderBy ছাড়া শুধু পোস্ট লোড
  const postsRef = db.collection('posts');
  
  postsUnsubscribe = postsRef.onSnapshot((snapshot) => {
    const posts = [];
    snapshot.forEach(doc => {
      posts.push({ id: doc.id, ...doc.data() });
    });
    // ক্লায়েন্ট সাইডে সাজান
    posts.sort((a, b) => {
      const dateA = a.createdAt?.toDate?.() || new Date(0);
      const dateB = b.createdAt?.toDate?.() || new Date(0);
      return dateB - dateA;
    });
    
    if (postsFeed) {
      postsFeed.innerHTML = '';
      
      if (posts.length === 0) {
        postsFeed.innerHTML = '<div style="text-align: center; padding: 60px; color: var(--text-light);"><i class="fas fa-newspaper" style="font-size: 64px; margin-bottom: 20px;"></i><p>কোনো পোস্ট নেই</p><p style="font-size: 13px;">প্রথম পোস্টটি শেয়ার করুন!</p></div>';
      } else {
        posts.forEach(post => {
          const postCard = createPostCard(post.id, post);
          postsFeed.appendChild(postCard);
        });
      }
    }
    
    if (postsListPanel) {
      postsListPanel.innerHTML = '';
      
      if (posts.length === 0) {
        postsListPanel.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--text-light);"><i class="fas fa-newspaper" style="font-size: 48px; margin-bottom: 16px;"></i><p>কোনো পোস্ট নেই</p></div>';
      } else {
        posts.forEach(post => {
          const postItem = document.createElement('div');
          postItem.className = 'chat-item';
          postItem.innerHTML = `
            <div class="chat-item-avatar" onclick="viewProfile('${post.userId}')">
              <img src="${post.userPhoto}" onerror="this.src='https://ui-avatars.com/api/?background=6366f1&color=fff&name=${post.userName[0]}'">
            </div>
            <div class="chat-item-details" onclick="viewPostDetails('${post.id}')">
              <div class="chat-item-name">${escapeHtml(post.userName)}</div>
              <div class="chat-item-last-message">${escapeHtml(post.content?.substring(0, 50) || '')}${(post.content?.length || 0) > 50 ? '...' : ''}</div>
            </div>
          `;
          postsListPanel.appendChild(postItem);
        });
      }
    }
  });
}
// ==================== পোস্ট ডিটেইলস ভিউ (গ্লোবাল) ====================
window.viewPostDetails = async function(postId) {
  try {
    const postDoc = await db.collection('posts').doc(postId).get();
    if (!postDoc.exists) {
      showToast('পোস্ট পাওয়া যায়নি', 'error');
      return;
    }
    
    const post = postDoc.data();
    currentViewingPostId = postId;
    
    const isLiked = post.likes?.includes(currentUser.uid);
    const likeCount = post.likes?.length || 0;
    const commentCount = post.comments?.length || 0;
    
    const content = document.getElementById('postViewContent');
    content.innerHTML = `
      <div class="post-card" style="box-shadow: none; padding: 0;">
        <div class="post-header">
          <div class="post-avatar" onclick="viewProfile('${post.userId}')">
            <img src="${post.userPhoto}" onerror="this.src='https://ui-avatars.com/api/?background=6366f1&color=fff&name=${post.userName[0]}'">
          </div>
          <div class="post-author-info" onclick="viewProfile('${post.userId}')">
            <div class="post-author-name">${escapeHtml(post.userName)}</div>
            <div class="post-username">@${escapeHtml(post.userUsername || 'user')}</div>
            <div class="post-time">${formatTime(post.createdAt)}</div>
          </div>
        </div>
        <div class="post-content">
          <div class="post-text">${escapeHtml(post.content)}</div>
          ${post.imageUrl ? `<div class="post-image"><img src="${post.imageUrl}" alt="Post image" onerror="this.style.display='none'"></div>` : ''}
        </div>
        <div class="post-stats">
          <span><i class="fas fa-heart"></i> ${likeCount} লাইক</span>
          <span><i class="fas fa-comment"></i> ${commentCount} মন্তব্য</span>
        </div>
        <div class="post-actions">
          <button class="post-action-btn like-btn ${isLiked ? 'liked' : ''}" id="postLikeBtn">
            <i class="fas fa-heart"></i> লাইক
          </button>
          <button class="post-action-btn comment-btn" id="postCommentBtn">
            <i class="fas fa-comment"></i> মন্তব্য
          </button>
        </div>
      </div>
    `;
    
    document.getElementById('postLikeBtn')?.addEventListener('click', async () => {
      const postRef = db.collection('posts').doc(postId);
      const currentLikes = post.likes || [];
      
      if (currentLikes.includes(currentUser.uid)) {
        await postRef.update({ likes: firebase.firestore.FieldValue.arrayRemove(currentUser.uid) });
      } else {
        await postRef.update({ likes: firebase.firestore.FieldValue.arrayUnion(currentUser.uid) });
      }
      viewPostDetails(postId);
    });
    
    document.getElementById('postCommentBtn')?.addEventListener('click', () => {
      postViewModal.classList.remove('open');
      openCommentModal(postId, post);
    });
    
    postViewModal.classList.add('open');
    
  } catch (error) {
    console.error('View post error:', error);
    showToast('পোস্ট লোড করতে ব্যর্থ!', 'error');
  }
};

// ==================== কমেন্ট মডাল ====================
function openCommentModal(postId, post) {
  currentViewingPostId = postId;
  const commentList = document.getElementById('commentList');
  
  commentList.innerHTML = '';
  const comments = post.comments || [];
  
  if (comments.length === 0) {
    commentList.innerHTML = '<div style="text-align: center; padding: 30px; color: var(--text-light);"><i class="fas fa-comment-dots" style="font-size: 40px; margin-bottom: 10px;"></i><p>কোনো মন্তব্য নেই</p><p>প্রথম মন্তব্য করুন!</p></div>';
  } else {
    comments.forEach(comment => {
      const commentDiv = document.createElement('div');
      commentDiv.className = 'comment-item';
      commentDiv.innerHTML = `
        <div class="comment-avatar" onclick="viewProfile('${comment.userId}')">
          <img src="${comment.userPhoto}" onerror="this.src='https://ui-avatars.com/api/?background=6366f1&color=fff&name=${comment.userName[0]}'">
        </div>
        <div class="comment-content">
          <div class="comment-author" onclick="viewProfile('${comment.userId}')">${escapeHtml(comment.userName)}</div>
          <div class="comment-text">${escapeHtml(comment.text)}</div>
          <div class="comment-time">${formatTime(comment.createdAt)}</div>
        </div>
      `;
      commentList.appendChild(commentDiv);
    });
  }
  
  commentModal.classList.add('open');
}

document.getElementById('submitCommentBtn').onclick = async () => {
  const commentText = document.getElementById('commentText').value.trim();
  if (!commentText || !currentViewingPostId) return;
  
  const comment = {
    userId: currentUser.uid,
    userName: currentUserData.displayName,
    userPhoto: currentUserData.photoURL,
    text: commentText,
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  };
  
  const postRef = db.collection('posts').doc(currentViewingPostId);
  await postRef.update({
    comments: firebase.firestore.FieldValue.arrayUnion(comment)
  });
  
  document.getElementById('commentText').value = '';
  commentModal.classList.remove('open');
  showToast('কমেন্ট করা হয়েছে!');
};

document.getElementById('closeCommentModalBtn').addEventListener('click', () => {
  commentModal.classList.remove('open');
});

// ==================== সাজেস্টেড ইউজার ====================
async function loadSuggestedUsers() {
  if (!currentUser) return;
  
  const usersRef = db.collection('users');
  const snapshot = await usersRef.limit(10).get();
  const suggestedDiv = document.getElementById('suggestedUsers');
  if (!suggestedDiv) return;
  suggestedDiv.innerHTML = '';
  
  const friends = currentUserData?.friends || [];
  
  snapshot.forEach(doc => {
    if (doc.id !== currentUser.uid && !friends.includes(doc.id)) {
      const user = doc.data();
      const sugItem = document.createElement('div');
      sugItem.className = 'suggested-user';
      sugItem.innerHTML = `<i class="fas fa-user-plus"></i> ${escapeHtml(user.displayName)}`;
      sugItem.onclick = () => sendFriendRequest(doc.id, user.displayName);
      suggestedDiv.appendChild(sugItem);
    }
  });
}

async function sendFriendRequest(receiverId, receiverName) {
  const existing = await db.collection('friend_requests')
    .where('senderId', '==', currentUser.uid)
    .where('receiverId', '==', receiverId)
    .where('status', '==', 'pending')
    .get();
  
  if (!existing.empty) {
    showToast('রিকোয়েস্ট ইতিমধ্যে পাঠানো হয়েছে', 'error');
    return;
  }
  
  await db.collection('friend_requests').add({
    senderId: currentUser.uid,
    senderName: currentUserData.displayName,
    senderPhoto: currentUserData.photoURL,
    receiverId: receiverId,
    status: 'pending',
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  showToast(`ফ্রেন্ড রিকোয়েস্ট পাঠানো হয়েছে ${receiverName} কে`);
}

// ==================== ফ্রেন্ড রিকোয়েস্ট লিসেনার ====================
function listenForFriendRequests() {
  if (!currentUser) return;
  
  if (friendRequestsUnsubscribe) friendRequestsUnsubscribe();
  
  const requestsRef = db.collection('friend_requests')
    .where('receiverId', '==', currentUser.uid)
    .where('status', '==', 'pending');
  
  friendRequestsUnsubscribe = requestsRef.onSnapshot(async (snapshot) => {
    if (!requestList) return;
    requestList.innerHTML = '';
    
    if (snapshot.empty) {
      requestList.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--text-light);"><i class="fas fa-user-plus" style="font-size: 48px; margin-bottom: 16px;"></i><p>কোনো রিকোয়েস্ট নেই</p></div>';
      return;
    }
    
    for (const doc of snapshot.docs) {
      const request = doc.data();
      const userDoc = await db.collection('users').doc(request.senderId).get();
      const userData = userDoc.data();
      
      if (!userData) continue;
      
      const displayName = userData.displayName || 'ইউজার';
      const photoUrl = userData.photoURL || `https://ui-avatars.com/api/?background=6366f1&color=fff&name=${displayName[0]}`;
      
      const requestItem = document.createElement('div');
      requestItem.className = 'chat-item';
      requestItem.innerHTML = `
        <div class="chat-item-avatar" onclick="viewProfile('${request.senderId}')">
          <img src="${photoUrl}">
        </div>
        <div class="chat-item-details" onclick="viewProfile('${request.senderId}')">
          <div class="chat-item-name">${escapeHtml(displayName)}</div>
          <div class="chat-item-last-message">আপনাকে বন্ধু রিকোয়েস্ট পাঠিয়েছে</div>
        </div>
        <div class="request-actions">
          <button class="accept-request-btn">গ্রহণ</button>
          <button class="reject-request-btn">বাদ</button>
        </div>
      `;
      
      requestItem.querySelector('.accept-request-btn').onclick = async () => {
        await db.collection('friend_requests').doc(doc.id).update({ status: 'accepted' });
        await db.collection('users').doc(currentUser.uid).update({
          friends: firebase.firestore.FieldValue.arrayUnion(request.senderId)
        });
        await db.collection('users').doc(request.senderId).update({
          friends: firebase.firestore.FieldValue.arrayUnion(currentUser.uid)
        });
        
        if (!currentUserData.friends) currentUserData.friends = [];
        currentUserData.friends.push(request.senderId);
        showToast(`${displayName} এখন আপনার বন্ধু!`);
        loadPrivateChats();
        loadSuggestedUsers();
      };
      
      requestItem.querySelector('.reject-request-btn').onclick = async () => {
        await db.collection('friend_requests').doc(doc.id).delete();
        showToast(`রিকোয়েস্ট বাতিল করা হয়েছে`);
      };
      
      requestList.appendChild(requestItem);
    }
  });
}

// ==================== ইউজার সার্চ ====================
async function searchUsers(query) {
  if (!query || query.length < 2) return [];
  
  const results = [];
  const usersRef = db.collection('users');
  
  const usernameQuery = await usersRef
    .where('username', '>=', query.toLowerCase())
    .where('username', '<=', query.toLowerCase() + '\uf8ff')
    .limit(10)
    .get();
  
  const nameQuery = await usersRef
    .where('displayName', '>=', query)
    .where('displayName', '<=', query + '\uf8ff')
    .limit(10)
    .get();
  
  const userIds = new Set();
  usernameQuery.forEach(doc => {
    if (doc.id !== currentUser?.uid && !userIds.has(doc.id)) {
      userIds.add(doc.id);
      results.push({ id: doc.id, ...doc.data() });
    }
  });
  
  nameQuery.forEach(doc => {
    if (doc.id !== currentUser?.uid && !userIds.has(doc.id)) {
      userIds.add(doc.id);
      results.push({ id: doc.id, ...doc.data() });
    }
  });
  
  return results;
}

document.getElementById('globalSearchInput').addEventListener('input', async (e) => {
  const query = e.target.value.trim();
  const suggestedDiv = document.getElementById('suggestedUsers');
  
  if (query.length < 2) {
    loadSuggestedUsers();
    return;
  }
  
  const results = await searchUsers(query);
  
  if (results.length === 0) {
    suggestedDiv.innerHTML = '<div style="padding: 10px; text-align: center; color: var(--text-light);">কোন ফলাফল নেই</div>';
    return;
  }
  
  suggestedDiv.innerHTML = '';
  const friends = currentUserData?.friends || [];
  
  for (const userData of results) {
    if (friends.includes(userData.id)) continue;
    
    const displayName = userData.displayName || 'ইউজার';
    const username = userData.username || '';
    const sugItem = document.createElement('div');
    sugItem.className = 'suggested-user';
    sugItem.innerHTML = `<img src="${userData.photoURL}" style="width: 24px; height: 24px; border-radius: 50%; object-fit: cover;"> ${escapeHtml(displayName)} <span style="font-size: 10px; opacity: 0.7;">(@${escapeHtml(username)})</span>`;
    sugItem.onclick = () => viewProfile(userData.id);
    suggestedDiv.appendChild(sugItem);
  }
});

// ==================== গ্রুপ তৈরি ====================
document.getElementById('newChatBtn').addEventListener('click', () => {
  openGroupModal();
});

function openGroupModal() {
  selectedGroupMembers.clear();
  document.getElementById('modalSelectedMembers').innerHTML = '';
  document.getElementById('modalGroupName').value = '';
  document.getElementById('modalGroupDesc').value = '';
  document.getElementById('modalMemberResults').innerHTML = '';
  document.getElementById('modalMemberSearch').value = '';
  groupModal.classList.add('open');
}

document.getElementById('closeGroupModalBtn').addEventListener('click', () => {
  groupModal.classList.remove('open');
});

document.getElementById('modalMemberSearch').addEventListener('input', async (e) => {
  const query = e.target.value.trim();
  const resultsDiv = document.getElementById('modalMemberResults');
  
  if (query.length < 2) {
    resultsDiv.innerHTML = '';
    return;
  }
  
  const results = await searchUsers(query);
  resultsDiv.innerHTML = '';
  
  for (const userData of results) {
    if (selectedGroupMembers.has(userData.id)) continue;
    
    const displayName = userData.displayName || 'ইউজার';
    const resultItem = document.createElement('div');
    resultItem.className = 'member-search-result';
    resultItem.innerHTML = `
      <span>${escapeHtml(displayName)} <span style="font-size: 11px; color: var(--text-light);">(@${escapeHtml(userData.username || '')})</span></span>
      <button class="add-member-btn" data-id="${userData.id}">যোগ</button>
    `;
    
    resultItem.querySelector('.add-member-btn').onclick = () => {
      selectedGroupMembers.add(userData.id);
      updateModalSelectedMembers();
      resultsDiv.innerHTML = '';
      document.getElementById('modalMemberSearch').value = '';
    };
    
    resultsDiv.appendChild(resultItem);
  }
});

async function updateModalSelectedMembers() {
  const container = document.getElementById('modalSelectedMembers');
  container.innerHTML = '';
  
  for (const userId of selectedGroupMembers) {
    const userDoc = await db.collection('users').doc(userId).get();
    const userData = userDoc.data();
    if (userData) {
      const displayName = userData.displayName || 'ইউজার';
      const tag = document.createElement('div');
      tag.className = 'member-tag';
      tag.innerHTML = `${escapeHtml(displayName)} <button onclick="window.removeModalMember('${userId}')">×</button>`;
      container.appendChild(tag);
    }
  }
}

window.removeModalMember = function(userId) {
  selectedGroupMembers.delete(userId);
  updateModalSelectedMembers();
};

document.getElementById('modalCreateGroupBtn').addEventListener('click', async () => {
  const groupName = document.getElementById('modalGroupName').value.trim();
  
  if (!groupName) {
    showToast('গ্রুপের নাম দিন', 'error');
    return;
  }
  
  const members = [currentUser.uid, ...Array.from(selectedGroupMembers)];
  
  try {
    await db.collection('groups').add({
      name: groupName,
      description: document.getElementById('modalGroupDesc').value.trim(),
      members: members,
      createdBy: currentUser.uid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      lastMessage: '',
      lastMessageTime: firebase.firestore.FieldValue.serverTimestamp()
    });
    
    showToast('গ্রুপ তৈরি হয়েছে!');
    groupModal.classList.remove('open');
    selectedGroupMembers.clear();
    loadGroups();
    
  } catch (error) {
    showToast('গ্রুপ তৈরি ব্যর্থ!', 'error');
  }
});

// ==================== প্রাইভেট চ্যাট লোড ====================
function loadPrivateChats() {
  if (!currentUser) return;
  
  if (chatListUnsubscribe) chatListUnsubscribe();
  
  const chatsRef = db.collection('private_chats')
    .where('participants', 'array-contains', currentUser.uid);
  
  chatListUnsubscribe = chatsRef.onSnapshot(async (snapshot) => {
    if (!privateChatList) return;
    privateChatList.innerHTML = '';
    const processedUserIds = new Set();
    
    const chatPromises = [];
    snapshot.forEach(doc => {
      chatPromises.push({ docId: doc.id, data: doc.data() });
    });
    
    for (const { docId, data: chat } of chatPromises) {
      const otherUserId = chat.participants.find(id => id !== currentUser.uid);
      if (!otherUserId || processedUserIds.has(otherUserId)) continue;
      
      processedUserIds.add(otherUserId);
      const userDoc = await db.collection('users').doc(otherUserId).get();
      const userData = userDoc.data();
      
      if (userData) {
        const chatItem = createChatItem(docId, userData, chat);
        privateChatList.appendChild(chatItem);
      }
    }
    
    const friends = currentUserData?.friends || [];
    for (const friendId of friends) {
      if (!processedUserIds.has(friendId)) {
        const userDoc = await db.collection('users').doc(friendId).get();
        const userData = userDoc.data();
        if (userData) {
          const chatItem = createChatItem(null, userData, { 
            lastMessage: 'বার্তা দিন', 
            lastMessageTime: null 
          });
          privateChatList.appendChild(chatItem);
        }
      }
    }
    
    if (privateChatList.children.length === 0) {
      privateChatList.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--text-light);"><i class="fas fa-user-friends" style="font-size: 48px; margin-bottom: 16px;"></i><p>কোনো বন্ধু নেই</p><p style="font-size: 13px;">সার্চ করে বন্ধু যোগ করুন</p></div>';
    }
  });
}

function createChatItem(chatId, userData, chat) {
  const chatItem = document.createElement('div');
  chatItem.className = 'chat-item';
  if (currentChat && currentChat.id === chatId && currentChatType === 'private') chatItem.classList.add('active');
  
  const displayName = userData.displayName || 'ইউজার';
  const photoUrl = userData.photoURL || `https://ui-avatars.com/api/?background=6366f1&color=fff&name=${displayName[0]}`;
  const isOnline = userData.isOnline === true;
  
  chatItem.innerHTML = `
    <div class="chat-item-avatar" onclick="event.stopPropagation(); viewProfile('${userData.uid}')">
      <img src="${photoUrl}">
      <div class="chat-online-status" style="background: ${isOnline ? '#10b981' : '#64748b'}"></div>
    </div>
    <div class="chat-item-details" onclick="openPrivateChat('${chatId || ''}', ${JSON.stringify(userData).replace(/"/g, '&quot;')})">
      <div class="chat-item-name-row">
        <span class="chat-item-name">${escapeHtml(displayName)}</span>
        <span class="chat-item-time">${formatTime(chat.lastMessageTime)}</span>
      </div>
      <div class="chat-item-last-message">${escapeHtml(chat.lastMessage || 'কোনো বার্তা নেই')}</div>
    </div>
  `;
  
  chatItem.onclick = () => openPrivateChat(chatId, userData);
  return chatItem;
}

// ==================== গ্রুপ চ্যাট লোড ====================
function loadGroups() {
  if (!currentUser) return;
  
  if (groupsUnsubscribe) groupsUnsubscribe();
  
  const groupsRef = db.collection('groups')
    .where('members', 'array-contains', currentUser.uid);
  
  groupsUnsubscribe = groupsRef.onSnapshot((snapshot) => {
    if (!groupChatList) return;
    groupChatList.innerHTML = '';
    
    if (snapshot.empty) {
      groupChatList.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--text-light);"><i class="fas fa-users" style="font-size: 48px; margin-bottom: 16px;"></i><p>কোনো গ্রুপ নেই</p><button id="createGroupFromEmptyBtn" style="margin-top: 16px; padding: 10px 20px; background: var(--gradient); border: none; border-radius: 30px; color: white; cursor: pointer;">গ্রুপ তৈরি করুন</button></div>';
      
      const createBtn = document.getElementById('createGroupFromEmptyBtn');
      if (createBtn) {
        createBtn.onclick = () => openGroupModal();
      }
      return;
    }
    
    snapshot.forEach((doc) => {
      const group = doc.data();
      
      const groupItem = document.createElement('div');
      groupItem.className = 'chat-item';
      if (currentChat && currentChat.id === doc.id && currentChatType === 'group') groupItem.classList.add('active');
      
      groupItem.innerHTML = `
        <div class="chat-item-avatar">
          <i class="fas fa-users"></i>
        </div>
        <div class="chat-item-details">
          <div class="chat-item-name-row">
            <span class="chat-item-name">${escapeHtml(group.name)}</span>
            <span class="chat-item-time">${formatTime(group.lastMessageTime)}</span>
          </div>
          <div class="chat-item-last-message">${escapeHtml(group.lastMessage || 'কোনো বার্তা নেই')}</div>
        </div>
      `;
      
      groupItem.onclick = () => openGroupChat(doc.id, group);
      groupChatList.appendChild(groupItem);
    });
  });
}

// ==================== প্রাইভেট চ্যাট ওপেন ====================
async function openPrivateChat(chatId, userData) {
  if (bottomNav) bottomNav.classList.add('hide');
  
  if (messagesUnsubscribe) {
    messagesUnsubscribe();
    messagesUnsubscribe = null;
  }
  
  let finalChatId = chatId;
  
  if (!finalChatId) {
    finalChatId = [currentUser.uid, userData.uid].sort().join('_');
    const chatRef = db.collection('private_chats').doc(finalChatId);
    const chatDoc = await chatRef.get();
    if (!chatDoc.exists) {
      await chatRef.set({
        participants: [currentUser.uid, userData.uid],
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        lastMessage: '',
        lastMessageTime: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
  }
  
  currentChat = { id: finalChatId, type: 'private', data: userData };
  currentChatType = 'private';
  
  const displayName = userData.displayName || 'ইউজার';
  const photoUrl = userData.photoURL || `https://ui-avatars.com/api/?background=6366f1&color=fff&name=${displayName[0]}`;
  
  chatHeaderName.textContent = displayName;
  chatHeaderStatus.textContent = userData.isOnline ? 'অনলাইন' : 'অফলাইন';
  chatHeaderAvatar.innerHTML = `<img src="${photoUrl}" onclick="viewProfile('${userData.uid}')">`;
  
  noChatSelectedView.style.display = 'none';
  chatHeaderView.style.display = 'flex';
  messageInputArea.style.display = 'flex';
  messageInput.disabled = false;
  messageInput.focus();
  
  const messagesRef = db.collection('private_messages')
    .where('chatId', '==', finalChatId)
    .orderBy('timestamp', 'asc');
  
  messagesUnsubscribe = messagesRef.onSnapshot((snapshot) => {
    messagesContainer.innerHTML = '';
    
    if (snapshot.empty) {
      messagesContainer.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--text-light);"><i class="far fa-comment-dots" style="font-size: 48px; margin-bottom: 16px;"></i><p>কোনো বার্তা নেই</p><p>প্রথম বার্তাটি লিখুন!</p></div>';
      return;
    }
    
    snapshot.forEach((doc) => {
      const msg = doc.data();
      const isSent = msg.senderId === currentUser.uid;
      const senderName = msg.senderName || (msg.senderId === userData.uid ? displayName : currentUserData.displayName);
      
      const messageDiv = document.createElement('div');
      messageDiv.className = `message ${isSent ? 'sent' : 'received'}`;
      messageDiv.dataset.messageId = doc.id;
      messageDiv.dataset.chatType = 'private';
      
      const reactionsHtml = msg.reactions ? Object.entries(msg.reactions).map(([uid, emoji]) => {
        return `<span style="margin-left: 4px;">${emoji}</span>`;
      }).join('') : '';
      
      messageDiv.innerHTML = `
        <div class="message-bubble">
          ${!isSent ? `<div class="message-sender-name">${escapeHtml(senderName)}</div>` : ''}
          <div class="message-text">${escapeHtml(msg.isDeleted ? 'এই মেসেজটি ডিলিট করা হয়েছে' : msg.text)}</div>
          ${msg.edited ? '<span style="font-size: 9px; opacity: 0.6;"> (এডিটেড)</span>' : ''}
          ${reactionsHtml ? `<div class="message-reactions">${reactionsHtml}</div>` : ''}
          <div class="message-time">${formatTime(msg.timestamp)}</div>
        </div>
        <div class="message-actions">
          <button class="message-action-btn reaction-btn"><i class="far fa-smile"></i></button>
          <button class="message-action-btn forward-btn"><i class="fas fa-share"></i></button>
          ${isSent ? `<button class="message-action-btn edit-btn"><i class="fas fa-edit"></i></button>` : ''}
          ${isSent ? `<button class="message-action-btn delete-btn"><i class="fas fa-trash"></i></button>` : ''}
        </div>
      `;
      
      messageDiv.querySelector('.reaction-btn').onclick = () => openReactionPicker(doc.id, 'private');
      messageDiv.querySelector('.forward-btn').onclick = () => openForwardModal(msg.text);
      if (isSent) {
        messageDiv.querySelector('.edit-btn').onclick = () => openEditModal(doc.id, msg.text, 'private');
        messageDiv.querySelector('.delete-btn').onclick = () => openDeleteOptions(doc.id, msg.text, 'private');
      }
      
      messagesContainer.appendChild(messageDiv);
    });
    
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  });
  
  listenForTyping(finalChatId);
  
  if (window.innerWidth <= 768) {
    document.getElementById('chatSidebar').classList.remove('open');
  }
}

// ==================== গ্রুপ চ্যাট ওপেন ====================
async function openGroupChat(groupId, groupData) {
  if (bottomNav) bottomNav.classList.add('hide');
  
  if (messagesUnsubscribe) {
    messagesUnsubscribe();
    messagesUnsubscribe = null;
  }
  
  currentChat = { id: groupId, type: 'group', data: groupData };
  currentChatType = 'group';
  
  chatHeaderName.textContent = groupData.name;
  chatHeaderStatus.textContent = `${groupData.members?.length || 0} সদস্য`;
  chatHeaderAvatar.innerHTML = `<i class="fas fa-users"></i>`;
  
  noChatSelectedView.style.display = 'none';
  chatHeaderView.style.display = 'flex';
  messageInputArea.style.display = 'flex';
  messageInput.disabled = false;
  
  const messagesRef = db.collection('group_messages')
    .where('groupId', '==', groupId)
    .orderBy('timestamp', 'asc');
  
  messagesUnsubscribe = messagesRef.onSnapshot(async (snapshot) => {
    messagesContainer.innerHTML = '';
    
    if (snapshot.empty) {
      messagesContainer.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--text-light);"><i class="far fa-comment-dots" style="font-size: 48px; margin-bottom: 16px;"></i><p>কোনো বার্তা নেই</p></div>';
      return;
    }
    
    for (const doc of snapshot.docs) {
      const msg = doc.data();
      const isSent = msg.senderId === currentUser.uid;
      
      let senderName = msg.senderName;
      if (!senderName && msg.senderId) {
        const userDoc = await db.collection('users').doc(msg.senderId).get();
        senderName = userDoc.data()?.displayName || 'অজানা';
      }
      
      const messageDiv = document.createElement('div');
      messageDiv.className = `message ${isSent ? 'sent' : 'received'}`;
      messageDiv.dataset.messageId = doc.id;
      messageDiv.dataset.chatType = 'group';
      
      const reactionsHtml = msg.reactions ? Object.entries(msg.reactions).map(([uid, emoji]) => {
        return `<span style="margin-left: 4px;">${emoji}</span>`;
      }).join('') : '';
      
      messageDiv.innerHTML = `
        <div class="message-bubble">
          ${!isSent ? `<div class="message-sender-name">${escapeHtml(senderName)}</div>` : ''}
          <div class="message-text">${escapeHtml(msg.isDeleted ? 'এই মেসেজটি ডিলিট করা হয়েছে' : msg.text)}</div>
          ${msg.edited ? '<span style="font-size: 9px; opacity: 0.6;"> (এডিটেড)</span>' : ''}
          ${reactionsHtml ? `<div class="message-reactions">${reactionsHtml}</div>` : ''}
          <div class="message-time">${formatTime(msg.timestamp)}</div>
        </div>
        <div class="message-actions">
          <button class="message-action-btn reaction-btn"><i class="far fa-smile"></i></button>
          <button class="message-action-btn forward-btn"><i class="fas fa-share"></i></button>
          ${isSent ? `<button class="message-action-btn edit-btn"><i class="fas fa-edit"></i></button>` : ''}
          ${isSent ? `<button class="message-action-btn delete-btn"><i class="fas fa-trash"></i></button>` : ''}
        </div>
      `;
      
      messageDiv.querySelector('.reaction-btn').onclick = () => openReactionPicker(doc.id, 'group');
      messageDiv.querySelector('.forward-btn').onclick = () => openForwardModal(msg.text);
      if (isSent) {
        messageDiv.querySelector('.edit-btn').onclick = () => openEditModal(doc.id, msg.text, 'group');
        messageDiv.querySelector('.delete-btn').onclick = () => openDeleteOptions(doc.id, msg.text, 'group');
      }
      
      messagesContainer.appendChild(messageDiv);
    }
    
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  });
  
  listenForTyping(groupId);
  
  if (window.innerWidth <= 768) {
    document.getElementById('chatSidebar').classList.remove('open');
  }
}

// ==================== ব্যাক বাটন ====================
function closeCurrentChat() {
  if (messagesUnsubscribe) {
    messagesUnsubscribe();
    messagesUnsubscribe = null;
  }
  
  currentChat = null;
  currentChatType = null;
  
  noChatSelectedView.style.display = 'flex';
  chatHeaderView.style.display = 'none';
  messageInputArea.style.display = 'none';
  messageInput.disabled = true;
  
  messagesContainer.innerHTML = '';
  
  if (bottomNav) bottomNav.classList.remove('hide');
  
  loadPrivateChats();
  loadGroups();
}

document.getElementById('mobileBackBtn').addEventListener('click', () => {
  if (window.innerWidth <= 768) {
    if (currentChat) {
      closeCurrentChat();
    } else {
      const activeTab = document.querySelector('.nav-item.active')?.dataset.bottomTab;
      if (activeTab === 'posts') {
        document.getElementById('postsPanel').classList.add('open');
      } else {
        document.getElementById('chatSidebar').classList.add('open');
      }
    }
  } else {
    closeCurrentChat();
  }
});

// ==================== মেসেজ ফাংশন ====================
async function sendMessage() {
  const messageText = messageInput.value.trim();
  
  if (!messageText || !currentChat) return;
  
  const sendBtn = document.getElementById('sendMessageBtn');
  sendBtn.disabled = true;
  sendBtn.innerHTML = '<div class="loading-spinner"></div>';
  
  try {
    if (currentChatType === 'private') {
      await db.collection('private_messages').add({
        chatId: currentChat.id,
        senderId: currentUser.uid,
        senderName: currentUserData.displayName,
        text: messageText,
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
        read: false
      });
      
      await db.collection('private_chats').doc(currentChat.id).set({
        participants: [currentUser.uid, currentChat.data.uid],
        lastMessage: messageText,
        lastMessageTime: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      
    } else {
      await db.collection('group_messages').add({
        groupId: currentChat.id,
        senderId: currentUser.uid,
        senderName: currentUserData.displayName,
        text: messageText,
        timestamp: firebase.firestore.FieldValue.serverTimestamp()
      });
      
      await db.collection('groups').doc(currentChat.id).update({
        lastMessage: messageText,
        lastMessageTime: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
    
    messageInput.value = '';
    
  } catch (error) {
    console.error(error);
    showToast('বার্তা পাঠাতে ব্যর্থ!', 'error');
  } finally {
    sendBtn.disabled = false;
    sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i>';
  }
}

function openReactionPicker(messageId, chatType) {
  currentSelectedMessageId = messageId;
  currentSelectedChatType = chatType;
  const picker = document.getElementById('reactionPicker');
  picker.style.display = 'block';
  
  document.querySelectorAll('.reaction-list span').forEach(emoji => {
    emoji.onclick = async () => {
      const reaction = emoji.dataset.reaction;
      const messageRef = db.collection(`${chatType}_messages`).doc(messageId);
      const messageDoc = await messageRef.get();
      const currentReactions = messageDoc.data()?.reactions || {};
      
      if (currentReactions[currentUser.uid] === reaction) {
        delete currentReactions[currentUser.uid];
      } else {
        currentReactions[currentUser.uid] = reaction;
      }
      
      await messageRef.update({ reactions: currentReactions });
      picker.style.display = 'none';
      showToast('রিয়্যাকশন দেওয়া হয়েছে!');
    };
  });
}

function openEditModal(messageId, currentText, chatType) {
  currentSelectedMessageId = messageId;
  currentSelectedChatType = chatType;
  const panel = document.getElementById('editMessagePanel');
  document.getElementById('editMessageText').value = currentText;
  panel.style.display = 'block';
}

document.getElementById('saveEditBtn').onclick = async () => {
  const newText = document.getElementById('editMessageText').value.trim();
  if (!newText) return;
  
  await db.collection(`${currentSelectedChatType}_messages`).doc(currentSelectedMessageId).update({
    text: newText,
    edited: true,
    editedAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  
  document.getElementById('editMessagePanel').style.display = 'none';
  showToast('মেসেজ এডিট হয়েছে!');
};

function openForwardModal(messageText) {
  forwardMessageText = messageText;
  const panel = document.getElementById('forwardChatPanel');
  panel.style.display = 'block';
  loadForwardChats();
}

async function loadForwardChats() {
  const forwardList = document.getElementById('forwardChatList');
  forwardList.innerHTML = '<div style="text-align: center; padding: 20px;">লোড হচ্ছে...</div>';
  
  const chats = [];
  
  const privateChats = await db.collection('private_chats')
    .where('participants', 'array-contains', currentUser.uid)
    .get();
  
  for (const doc of privateChats.docs) {
    const chat = doc.data();
    const otherUserId = chat.participants.find(id => id !== currentUser.uid);
    const userDoc = await db.collection('users').doc(otherUserId).get();
    const userData = userDoc.data();
    if (userData) {
      chats.push({ id: doc.id, type: 'private', name: userData.displayName, photo: userData.photoURL });
    }
  }
  
  const groups = await db.collection('groups')
    .where('members', 'array-contains', currentUser.uid)
    .get();
  
  groups.forEach(doc => {
    const group = doc.data();
    chats.push({ id: doc.id, type: 'group', name: group.name, photo: null });
  });
  
  if (chats.length === 0) {
    forwardList.innerHTML = '<div style="text-align: center; padding: 20px;">কোনো চ্যাট নেই</div>';
    return;
  }
  
  forwardList.innerHTML = '';
  chats.forEach(chat => {
    const item = document.createElement('div');
    item.className = 'forward-chat-item';
    item.innerHTML = `
      <div style="width: 44px; height: 44px; border-radius: 50%; background: var(--gradient); display: flex; align-items: center; justify-content: center; color: white;">
        ${chat.photo ? `<img src="${chat.photo}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">` : '<i class="fas fa-users"></i>'}
      </div>
      <div style="flex: 1;">
        <div style="font-weight: 600;">${escapeHtml(chat.name)}</div>
        <div style="font-size: 12px; color: var(--text-light);">${chat.type === 'group' ? 'গ্রুপ' : 'ব্যক্তিগত'}</div>
      </div>
    `;
    
    item.onclick = async () => {
      if (chat.type === 'private') {
        await db.collection('private_messages').add({
          chatId: chat.id,
          senderId: currentUser.uid,
          senderName: currentUserData.displayName,
          text: `(ফরওয়ার্ড) ${forwardMessageText}`,
          timestamp: firebase.firestore.FieldValue.serverTimestamp(),
          isForwarded: true
        });
        
        await db.collection('private_chats').doc(chat.id).update({
          lastMessage: `(ফরওয়ার্ড) ${forwardMessageText.substring(0, 50)}`,
          lastMessageTime: firebase.firestore.FieldValue.serverTimestamp()
        });
      } else {
        await db.collection('group_messages').add({
          groupId: chat.id,
          senderId: currentUser.uid,
          senderName: currentUserData.displayName,
          text: `(ফরওয়ার্ড) ${forwardMessageText}`,
          timestamp: firebase.firestore.FieldValue.serverTimestamp(),
          isForwarded: true
        });
        
        await db.collection('groups').doc(chat.id).update({
          lastMessage: `(ফরওয়ার্ড) ${forwardMessageText.substring(0, 50)}`,
          lastMessageTime: firebase.firestore.FieldValue.serverTimestamp()
        });
      }
      
      document.getElementById('forwardChatPanel').style.display = 'none';
      showToast('মেসেজ ফরওয়ার্ড হয়েছে!');
    };
    
    forwardList.appendChild(item);
  });
}

function openDeleteOptions(messageId, messageText, chatType) {
  currentSelectedMessageId = messageId;
  currentSelectedChatType = chatType;
  const menu = document.getElementById('messageOptionsMenu');
  menu.style.display = 'block';
}

document.getElementById('deleteForMeBtn').onclick = () => {
  const messageDiv = document.querySelector(`.message[data-message-id="${currentSelectedMessageId}"]`);
  if (messageDiv) messageDiv.remove();
  document.getElementById('messageOptionsMenu').style.display = 'none';
  showToast('মেসেজ আপনার জন্য ডিলিট করা হয়েছে');
};

document.getElementById('deleteForEveryoneBtn').onclick = async () => {
  await db.collection(`${currentSelectedChatType}_messages`).doc(currentSelectedMessageId).update({
    text: 'এই মেসেজটি ডিলিট করা হয়েছে',
    isDeleted: true,
    deletedAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  document.getElementById('messageOptionsMenu').style.display = 'none';
  showToast('মেসেজ সবার জন্য ডিলিট করা হয়েছে');
};

// ==================== টাইপিং ইন্ডিকেটর ====================
function listenForTyping(chatId) {
  const typingRef = db.collection('typing_status').doc(chatId);
  
  const handleTyping = () => {
    typingRef.set({
      userId: currentUser.uid,
      isTyping: true,
      timestamp: firebase.firestore.FieldValue.serverTimestamp()
    });
    
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
      typingRef.set({
        userId: currentUser.uid,
        isTyping: false
      });
    }, 1000);
  };
  
  messageInput.removeEventListener('input', handleTyping);
  messageInput.addEventListener('input', handleTyping);
  
  typingRef.onSnapshot((doc) => {
    if (doc.exists && doc.data().isTyping && doc.data().userId !== currentUser.uid) {
      typingIndicator.style.display = 'flex';
    } else {
      typingIndicator.style.display = 'none';
    }
  });
}

// ==================== পোস্ট সিস্টেম ====================
function openPostModal() {
  document.getElementById('modalPostUserAvatar').src = currentUserData.photoURL;
  document.getElementById('modalPostUserName').textContent = currentUserData.displayName;
  document.getElementById('modalPostContent').value = '';
  document.getElementById('modalPostImagePreview').style.display = 'none';
  currentPostImageFile = null;
  document.getElementById('modalPostImageInput').value = '';
  postModal.classList.add('open');
}

document.getElementById('createPostBtn').addEventListener('click', () => {
  openPostModal();
});

document.getElementById('closePostModalBtn').addEventListener('click', () => {
  postModal.classList.remove('open');
});

document.getElementById('modalAddImageBtn').addEventListener('click', () => {
  document.getElementById('modalPostImageInput').click();
});

document.getElementById('modalPostImageInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    if (file.size > 5 * 1024 * 1024) {
      showToast('ছবির সাইজ 5MB এর কম হতে হবে', 'error');
      return;
    }
    if (!file.type.startsWith('image/')) {
      showToast('শুধু ইমেজ ফাইল সাপোর্ট করে', 'error');
      return;
    }
    
    currentPostImageFile = file;
    const reader = new FileReader();
    reader.onload = (event) => {
      document.getElementById('modalPreviewImage').src = event.target.result;
      document.getElementById('modalPostImagePreview').style.display = 'block';
    };
    reader.readAsDataURL(file);
  }
});

document.getElementById('modalRemoveImageBtn').addEventListener('click', () => {
  document.getElementById('modalPostImagePreview').style.display = 'none';
  currentPostImageFile = null;
  document.getElementById('modalPostImageInput').value = '';
});

document.getElementById('modalSubmitPostBtn').addEventListener('click', async () => {
  const content = document.getElementById('modalPostContent').value.trim();
  
  if (!content && !currentPostImageFile) {
    showToast('কিছু লিখুন বা ছবি দিন', 'error');
    return;
  }
  
  const submitBtn = document.getElementById('modalSubmitPostBtn');
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<div class="loading-spinner"></div>';
  
  try {
    let imageUrl = '';
    
    if (currentPostImageFile) {
      imageUrl = await uploadImage(currentPostImageFile, 'posts');
    }
    
    await db.collection('posts').add({
      userId: currentUser.uid,
      userName: currentUserData.displayName,
      userPhoto: currentUserData.photoURL,
      userUsername: currentUserData.username,
      content: content,
      imageUrl: imageUrl,
      likes: [],
      comments: [],
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    
    await db.collection('users').doc(currentUser.uid).update({
      postCount: firebase.firestore.FieldValue.increment(1)
    });
    currentUserData.postCount = (currentUserData.postCount || 0) + 1;
    
    showToast('পোস্ট শেয়ার করা হয়েছে!');
    postModal.classList.remove('open');
    document.getElementById('modalPostContent').value = '';
    document.getElementById('modalPostImagePreview').style.display = 'none';
    currentPostImageFile = null;
    
  } catch (error) {
    console.error(error);
    showToast('পোস্ট করতে ব্যর্থ!', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = 'পোস্ট শেয়ার করুন';
  }
});

function loadPosts() {
  if (!currentUser) return;
  
  if (postsUnsubscribe) postsUnsubscribe();
  
  const postsRef = db.collection('posts');
  
  postsUnsubscribe = postsRef.onSnapshot((snapshot) => {
    const posts = [];
    snapshot.forEach(doc => {
      posts.push({ id: doc.id, ...doc.data() });
    });
    posts.sort((a, b) => {
      const dateA = a.createdAt?.toDate?.() || new Date(0);
      const dateB = b.createdAt?.toDate?.() || new Date(0);
      return dateB - dateA;
    });
    
    if (postsFeed) {
      postsFeed.innerHTML = '';
      
      if (posts.length === 0) {
        postsFeed.innerHTML = '<div style="text-align: center; padding: 60px; color: var(--text-light);"><i class="fas fa-newspaper" style="font-size: 64px; margin-bottom: 20px;"></i><p>কোনো পোস্ট নেই</p><p style="font-size: 13px;">প্রথম পোস্টটি শেয়ার করুন!</p></div>';
      } else {
        posts.forEach(post => {
          const postCard = createPostCard(post.id, post);
          postsFeed.appendChild(postCard);
        });
      }
    }
    
    if (postsListPanel) {
      postsListPanel.innerHTML = '';
      
      if (posts.length === 0) {
        postsListPanel.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--text-light);"><i class="fas fa-newspaper" style="font-size: 48px; margin-bottom: 16px;"></i><p>কোনো পোস্ট নেই</p></div>';
      } else {
        posts.forEach(post => {
          const postItem = document.createElement('div');
          postItem.className = 'chat-item';
          postItem.innerHTML = `
            <div class="chat-item-avatar" onclick="viewProfile('${post.userId}')">
              <img src="${post.userPhoto}" onerror="this.src='https://ui-avatars.com/api/?background=6366f1&color=fff&name=${post.userName[0]}'">
            </div>
            <div class="chat-item-details" onclick="viewPostDetails('${post.id}')">
              <div class="chat-item-name">${escapeHtml(post.userName)}</div>
              <div class="chat-item-last-message">${escapeHtml(post.content?.substring(0, 50) || '')}${(post.content?.length || 0) > 50 ? '...' : ''}</div>
            </div>
          `;
          postsListPanel.appendChild(postItem);
        });
      }
    }
  });
}

function createPostCard(postId, post) {
  const card = document.createElement('div');
  card.className = 'post-card';
  
  const isLiked = post.likes?.includes(currentUser.uid);
  const likeCount = post.likes?.length || 0;
  const commentCount = post.comments?.length || 0;
  
  card.innerHTML = `
    <div class="post-header">
      <div class="post-avatar" onclick="viewProfile('${post.userId}')">
        <img src="${post.userPhoto}" onerror="this.src='https://ui-avatars.com/api/?background=6366f1&color=fff&name=${post.userName[0]}'">
      </div>
      <div class="post-author-info" onclick="viewProfile('${post.userId}')">
        <div class="post-author-name">${escapeHtml(post.userName)}</div>
        <div class="post-username">@${escapeHtml(post.userUsername || 'user')}</div>
        <div class="post-time">${formatTime(post.createdAt)}</div>
      </div>
    </div>
    <div class="post-content">
      <div class="post-text">${escapeHtml(post.content)}</div>
      ${post.imageUrl ? `<div class="post-image"><img src="${post.imageUrl}" alt="Post image" onerror="this.style.display='none'"></div>` : ''}
    </div>
    <div class="post-stats">
      <span><i class="fas fa-heart"></i> ${likeCount} লাইক</span>
      <span><i class="fas fa-comment"></i> ${commentCount} মন্তব্য</span>
    </div>
    <div class="post-actions">
      <button class="post-action-btn like-btn ${isLiked ? 'liked' : ''}">
        <i class="fas fa-heart"></i> লাইক
      </button>
      <button class="post-action-btn comment-btn">
        <i class="fas fa-comment"></i> মন্তব্য
      </button>
    </div>
  `;
  
  card.querySelector('.like-btn').onclick = async () => {
    const postRef = db.collection('posts').doc(postId);
    const postDoc = await postRef.get();
    const currentLikes = postDoc.data()?.likes || [];
    
    if (currentLikes.includes(currentUser.uid)) {
      await postRef.update({ likes: firebase.firestore.FieldValue.arrayRemove(currentUser.uid) });
    } else {
      await postRef.update({ likes: firebase.firestore.FieldValue.arrayUnion(currentUser.uid) });
    }
  };
  
  card.querySelector('.comment-btn').onclick = () => {
    openCommentModal(postId, post);
  };
  
  return card;
}

// ==================== নেভিগেশন ট্যাব ====================
document.querySelectorAll('.nav-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    
    const tabName = tab.dataset.navTab;
    document.getElementById('privateChatList').style.display = tabName === 'chats' ? 'block' : 'none';
    document.getElementById('groupChatList').style.display = tabName === 'groups' ? 'block' : 'none';
    document.getElementById('requestList').style.display = tabName === 'requests' ? 'block' : 'none';
    document.getElementById('postsListPanel').style.display = tabName === 'posts' ? 'block' : 'none';
    
    if (tabName === 'posts') {
      loadPosts();
    }
  });
});

// ==================== বটম নেভিগেশন ====================
function switchBottomTab(tabName) {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.remove('active');
    if (item.dataset.bottomTab === tabName) {
      item.classList.add('active');
    }
  });
  
  const chatSidebarEl = document.getElementById('chatSidebar');
  const postsPanelEl = document.getElementById('postsPanel');
  const chatWindow = document.querySelector('.chat-window');
  
  if (tabName === 'chats') {
    chatSidebarEl.style.display = 'flex';
    postsPanelEl.style.display = 'none';
    chatWindow.style.display = 'flex';
    if (window.innerWidth <= 768) {
      chatSidebarEl.classList.add('open');
    }
  } else if (tabName === 'posts') {
    chatSidebarEl.style.display = 'none';
    postsPanelEl.style.display = 'flex';
    chatWindow.style.display = 'flex';
    if (window.innerWidth <= 768) {
      postsPanelEl.classList.add('open');
    }
    loadPosts();
  } else if (tabName === 'groups') {
    chatSidebarEl.style.display = 'flex';
    postsPanelEl.style.display = 'none';
    chatWindow.style.display = 'flex';
    document.querySelector('[data-nav-tab="groups"]').click();
    if (window.innerWidth <= 768) {
      chatSidebarEl.classList.add('open');
    }
  } else if (tabName === 'profile') {
    toggleProfileEditSection();
  }
}

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    switchBottomTab(item.dataset.bottomTab);
  });
});

// ==================== ইনফো সাইডবার ====================
document.getElementById('chatInfoBtn').addEventListener('click', () => {
  if (currentChat && infoSidebar) {
    infoSidebar.classList.add('open');
    
    const infoContent = document.getElementById('infoContent');
    if (currentChatType === 'private') {
      const displayName = currentChat.data.displayName || 'ইউজার';
      const username = currentChat.data.username || 'unknown';
      const photoUrl = currentChat.data.photoURL || `https://ui-avatars.com/api/?background=6366f1&color=fff&name=${displayName[0]}`;
      
      infoContent.innerHTML = `
        <img src="${photoUrl}" style="width: 100px; height: 100px; border-radius: 50%; margin-bottom: 16px; cursor: pointer;" onclick="viewProfile('${currentChat.data.uid}')">
        <h3 onclick="viewProfile('${currentChat.data.uid}')" style="cursor: pointer;">${escapeHtml(displayName)}</h3>
        <p style="color: var(--text-light);">@${escapeHtml(username)}</p>
        <p style="margin-top: 12px;">${currentChat.data.isOnline ? '🟢 অনলাইন' : '⚫ অফলাইন'}</p>
      `;
    } else {
      infoContent.innerHTML = `
        <i class="fas fa-users" style="font-size: 64px; color: var(--primary); margin-bottom: 16px;"></i>
        <h3>${escapeHtml(currentChat.data.name)}</h3>
        <p>${currentChat.data.members?.length || 0} সদস্য</p>
        <p style="margin-top: 12px;">${escapeHtml(currentChat.data.description || 'কোনো বিবরণ নেই')}</p>
      `;
    }
  }
});

document.getElementById('closeInfoBtn').addEventListener('click', () => {
  infoSidebar.classList.remove('open');
});

// ==================== ইমোজি পিকার ====================
const emojisList = ['😊', '😂', '❤️', '👍', '🔥', '🎉', '😍', '🥰'];
document.getElementById('emojiBtn').addEventListener('click', () => {
  const randomEmoji = emojisList[Math.floor(Math.random() * emojisList.length)];
  messageInput.value += randomEmoji;
  messageInput.focus();
});

// ==================== প্যানেল বন্ধ করা ====================
document.getElementById('closeEditPanel').addEventListener('click', () => {
  document.getElementById('editMessagePanel').style.display = 'none';
});

document.getElementById('closeForwardPanel').addEventListener('click', () => {
  document.getElementById('forwardChatPanel').style.display = 'none';
});

document.getElementById('closeReactionPicker').addEventListener('click', () => {
  document.getElementById('reactionPicker').style.display = 'none';
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('#messageOptionsMenu') && !e.target.closest('.delete-btn') && !e.target.closest('.edit-btn') && !e.target.closest('.forward-btn')) {
    document.getElementById('messageOptionsMenu').style.display = 'none';
  }
  if (!e.target.closest('#editMessagePanel') && !e.target.closest('.edit-btn')) {
    document.getElementById('editMessagePanel').style.display = 'none';
  }
  if (!e.target.closest('#forwardChatPanel') && !e.target.closest('.forward-btn')) {
    document.getElementById('forwardChatPanel').style.display = 'none';
  }
  if (!e.target.closest('#reactionPicker') && !e.target.closest('.reaction-btn')) {
    document.getElementById('reactionPicker').style.display = 'none';
  }
});

// ==================== ডার্ক মোড ====================
document.getElementById('darkModeToggle').addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const icon = document.querySelector('#darkModeToggle i');
  icon.classList.toggle('fa-moon');
  icon.classList.toggle('fa-sun');
  localStorage.setItem('darkMode', document.body.classList.contains('dark'));
});

if (localStorage.getItem('darkMode') === 'true') {
  document.body.classList.add('dark');
  const icon = document.querySelector('#darkModeToggle i');
  if (icon) {
    icon.classList.remove('fa-moon');
    icon.classList.add('fa-sun');
  }
}

// ==================== মেসেজ সেন্ড ইভেন্ট ====================
document.getElementById('sendMessageBtn').addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// ==================== সাইডবার টগল ====================
document.addEventListener('click', (e) => {
  if (window.innerWidth <= 768) {
    const sidebar = document.getElementById('chatSidebar');
    const postsPanelEl = document.getElementById('postsPanel');
    if (sidebar && !sidebar.contains(e.target) && !e.target.closest('.nav-item') && !e.target.closest('.new-chat-btn')) {
      sidebar.classList.remove('open');
    }
    if (postsPanelEl && postsPanelEl.style.display === 'flex' && !postsPanelEl.contains(e.target) && !e.target.closest('.nav-item')) {
      postsPanelEl.classList.remove('open');
    }
  }
});

// ==================== ব্রাউজার ক্লোজ ====================
window.addEventListener('beforeunload', async () => {
  if (currentUser) {
    await db.collection('users').doc(currentUser.uid).update({
      isOnline: false,
      lastSeen: firebase.firestore.FieldValue.serverTimestamp()
    });
  }
});

// ==================== সব মডাল ক্লোজ করার ফাংশন ====================
function closeAllModals() {
  const modals = ['postModal', 'groupModal', 'postViewModal', 'commentModal'];
  modals.forEach(modalId => {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('open');
  });
}

// মডাল ক্লোজ বাটন ইভেন্ট
document.querySelectorAll('.modal-close').forEach(btn => {
  btn.addEventListener('click', (e) => {
    const modal = btn.closest('.modal');
    if (modal) modal.classList.remove('open');
  });
});

// মডালের বাইরে ক্লিক করলে বন্ধ হবে
document.querySelectorAll('.modal').forEach(modal => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.remove('open');
    }
  });
});

console.log('✅ সোশ্যাল সম্পূর্ণভাবে লোড হয়েছে!');