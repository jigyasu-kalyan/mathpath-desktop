import {
  collection,
  doc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  db,
  ensureFirebaseSession,
  isFirebaseConfigured,
  storage,
} from '../config/firebaseConfig.js';
import { SEED_CHAT_MESSAGES, SEED_RESOURCES } from '../data/mathRoadmaps.js';

export function mergeUniqueById(primary = [], secondary = []) {
  const map = new Map();
  for (const item of secondary) {
    if (item?.id) map.set(item.id, item);
  }
  for (const item of primary) {
    if (item?.id) map.set(item.id, item);
  }
  return Array.from(map.values());
}

export async function uploadDesktopMedia(dataUrl, folder = 'contributions') {
  if (!dataUrl) return { localDataUrl: null, remoteUrl: null, synced: true };
  if (!isFirebaseConfigured || !storage) {
    return { localDataUrl: dataUrl, remoteUrl: null, synced: false };
  }

  try {
    await ensureFirebaseSession();
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const storageRef = ref(storage, `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.png`);
    await uploadBytes(storageRef, blob);
    const remoteUrl = await getDownloadURL(storageRef);
    return { localDataUrl: dataUrl, remoteUrl, synced: true };
  } catch (err) {
    console.warn('Desktop storage upload failed, keeping local image:', err?.message);
    return { localDataUrl: dataUrl, remoteUrl: null, synced: false };
  }
}

export async function fetchCommunityResources(cached = []) {
  const baseSeed = mergeUniqueById(cached || [], SEED_RESOURCES);
  if (!isFirebaseConfigured || !db) {
    return { resources: baseSeed, source: 'desktop-store' };
  }

  await ensureFirebaseSession();
  const q = query(collection(db, 'resources'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  const remote = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return {
    resources: mergeUniqueById(remote, baseSeed),
    source: 'firebase',
  };
}

export async function publishCommunityResource(resource) {
  const media = await uploadDesktopMedia(resource.localDataUrl, 'resources');
  const payload = {
    ...resource,
    imageUrl: media.remoteUrl || resource.localDataUrl || null,
    remoteImageUrl: media.remoteUrl || null,
    synced: isFirebaseConfigured && Boolean(db),
    createdAt: resource.createdAt || Date.now(),
    upvotes: resource.upvotes || 1,
  };

  if (!isFirebaseConfigured || !db) {
    return payload;
  }

  try {
    await ensureFirebaseSession();
    await setDoc(doc(db, 'resources', payload.id), payload);
    return { ...payload, synced: true };
  } catch {
    return { ...payload, synced: false };
  }
}

export async function upvoteCommunityResource(resourceId) {
  if (!isFirebaseConfigured || !db) return false;
  try {
    await ensureFirebaseSession();
    await updateDoc(doc(db, 'resources', resourceId), { upvotes: increment(1) });
    return true;
  } catch {
    return false;
  }
}

export function subscribeToDomainChat(domainId, onMessages, onError) {
  if (!isFirebaseConfigured || !db) return () => {};
  const q = query(
    collection(db, 'domainChats', domainId, 'messages'),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const remote = snap.docs.map((d) => ({ id: d.id, ...d.data(), status: 'delivered' }));
      const seeded = SEED_CHAT_MESSAGES[domainId] || [];
      const merged = mergeUniqueById(remote, seeded).sort(
        (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
      );
      onMessages(merged);
    },
    (err) => onError?.(err)
  );
}

export async function sendDomainMessage(domainId, message, simulateFailure = false) {
  if (simulateFailure) {
    await new Promise((r) => setTimeout(r, 400));
    throw new Error('Simulated network failure');
  }

  const media = await uploadDesktopMedia(message.localDataUrl, `chat/${domainId}`);
  const finalMsg = {
    ...message,
    domainId,
    imageUrl: media.remoteUrl || message.localDataUrl || null,
    remoteImageUrl: media.remoteUrl || null,
    status: 'sent',
  };

  if (!isFirebaseConfigured || !db) {
    await new Promise((r) => setTimeout(r, 280));
    return { ...finalMsg, status: 'delivered' };
  }

  await ensureFirebaseSession();
  await setDoc(doc(db, 'domainChats', domainId, 'messages', finalMsg.id), {
    ...finalMsg,
    status: 'delivered',
  });
  return { ...finalMsg, status: 'delivered' };
}
