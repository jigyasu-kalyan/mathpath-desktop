const LOCAL_FALLBACK_KEY = 'mathpath_desktop_store_v1';

const getBridge = () => (typeof window !== 'undefined' ? window.mathpathDesktop : null);

function readFallbackStore() {
  try {
    const raw = localStorage.getItem(LOCAL_FALLBACK_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeFallbackStore(next) {
  try {
    localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export const desktopStorage = {
  isNativeElectron: () => Boolean(getBridge()?.isElectron),

  async loadAll() {
    const bridge = getBridge();
    if (bridge?.readStore) {
      return (await bridge.readStore()) || {};
    }
    return readFallbackStore();
  },

  async saveKey(key, value) {
    const bridge = getBridge();
    if (bridge?.writeStoreKey) {
      return bridge.writeStoreKey(key, value);
    }
    const current = readFallbackStore();
    current[key] = value;
    return writeFallbackStore(current);
  },

  async clearAll() {
    const bridge = getBridge();
    if (bridge?.clearStore) {
      return bridge.clearStore();
    }
    localStorage.removeItem(LOCAL_FALLBACK_KEY);
    return true;
  },

  async pickImage() {
    const bridge = getBridge();
    if (bridge?.pickImage) {
      return bridge.pickImage();
    }
    return { canceled: true };
  },

  async showNotification(payload) {
    const bridge = getBridge();
    if (bridge?.showNotification) {
      return bridge.showNotification(payload);
    }
    return { shown: false };
  },

  async openExternal(url) {
    const bridge = getBridge();
    if (bridge?.openExternal) {
      return bridge.openExternal(url);
    }
    window.open(url, '_blank', 'noopener,noreferrer');
    return true;
  },

  async getAppInfo() {
    const bridge = getBridge();
    if (bridge?.getAppInfo) {
      return bridge.getAppInfo();
    }
    return {
      platform: 'browser',
      arch: 'web',
      electronVersion: 'N/A',
      appVersion: '1.0.0',
      storeFile: 'localStorage',
    };
  },
};
