import { ImagePlus, RotateCcw, Send } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { isFirebaseConfigured } from '../config/firebaseConfig';
import { DOMAINS, SEED_CHAT_MESSAGES } from '../data/mathRoadmaps';
import {
  mergeUniqueById,
  sendDomainMessage,
  subscribeToDomainChat,
} from '../services/communityService';
import { desktopStorage } from '../services/desktopStorage';

export default function TopicChatView({
  profileName,
  chatCache,
  onUpdateChatCache,
  initialDomainId,
}) {
  const [domainId, setDomainId] = useState(initialDomainId || DOMAINS[0].id);
  const [messages, setMessages] = useState(
    () => chatCache[domainId] || SEED_CHAT_MESSAGES[domainId] || []
  );
  const [draft, setDraft] = useState('');
  const [localDataUrl, setLocalDataUrl] = useState(null);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    setMessages(chatCache[domainId] || SEED_CHAT_MESSAGES[domainId] || []);
  }, [domainId]);

  useEffect(() => {
    const unsub = subscribeToDomainChat(domainId, (remote) => {
      setMessages((prev) => {
        const pending = prev.filter((m) => m.status === 'sending' || m.status === 'failed');
        const merged = mergeUniqueById(pending, remote).sort(
          (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
        );
        onUpdateChatCache(domainId, merged);
        return merged;
      });
    });
    return () => unsub();
  }, [domainId, onUpdateChatCache]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const activeDomain = useMemo(
    () => DOMAINS.find((d) => d.id === domainId) || DOMAINS[0],
    [domainId]
  );

  const dispatchMessage = async (msgObj) => {
    setMessages((prev) => {
      const next = mergeUniqueById([msgObj], prev).sort(
        (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
      );
      onUpdateChatCache(domainId, next);
      return next;
    });

    try {
      const confirmed = await sendDomainMessage(domainId, msgObj, simulateFailure);
      setMessages((prev) => {
        const next = prev.map((m) => (m.id === confirmed.id ? confirmed : m));
        onUpdateChatCache(domainId, next);
        return next;
      });
    } catch {
      setMessages((prev) => {
        const next = prev.map((m) => (m.id === msgObj.id ? { ...m, status: 'failed' } : m));
        onUpdateChatCache(domainId, next);
        return next;
      });
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean && !localDataUrl) return;
    const optimistic = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      domainId,
      senderName: profileName || 'You',
      isSelf: true,
      text: clean || 'Shared an image',
      localDataUrl,
      imageUrl: localDataUrl,
      createdAt: Date.now(),
      status: 'sending',
    };
    setDraft('');
    setLocalDataUrl(null);
    dispatchMessage(optimistic);
  };

  const handleAttach = async () => {
    const res = await desktopStorage.pickImage();
    if (!res.canceled && res.dataUrl) {
      setLocalDataUrl(res.dataUrl);
    }
  };

  return (
    <div className="chat-shell">
      <div className="card" style={{ padding: 12, overflowY: 'auto' }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-muted)', marginBottom: 10 }}>
          STUDY ROOMS
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {DOMAINS.map((d) => {
            const active = d.id === domainId;
            return (
              <button
                key={d.id}
                type="button"
                className={`nav-btn ${active ? 'active' : ''}`}
                onClick={() => setDomainId(d.id)}
              >
                <span className="status-dot" style={{ background: d.color }} />
                <span>{d.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="chat-panel">
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <strong style={{ fontSize: 15 }}>{activeDomain.title} Study Room</strong>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {isFirebaseConfigured ? 'Live Firestore sync' : 'Local optimistic mode'}
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={simulateFailure}
              onChange={(e) => setSimulateFailure(e.target.checked)}
            />
            Simulate failure
          </label>
        </div>

        <div className="chat-messages">
          {messages.map((m) => {
            const mine = m.isSelf || m.senderName === profileName;
            const img = m.imageUrl || m.localDataUrl;
            return (
              <div key={m.id} className={`chat-bubble ${mine ? 'mine' : 'other'}`}>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    marginBottom: 4,
                    color: mine ? '#dbe4ff' : 'var(--primary)',
                  }}
                >
                  {m.senderName}
                </div>
                {img ? (
                  <img
                    src={img}
                    alt="Chat attachment"
                    style={{ maxWidth: 260, borderRadius: 8, marginBottom: 6, display: 'block' }}
                  />
                ) : null}
                <div>{m.text}</div>
                {mine ? (
                  <div
                    style={{
                      fontSize: 10.5,
                      marginTop: 5,
                      textAlign: 'right',
                      color: m.status === 'failed' ? '#ffe3e3' : '#dbe4ff',
                    }}
                  >
                    {m.status === 'failed' ? (
                      <button
                        type="button"
                        onClick={() => dispatchMessage({ ...m, status: 'sending' })}
                        style={{
                          border: 0,
                          background: 'transparent',
                          color: '#ffe3e3',
                          cursor: 'pointer',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <RotateCcw size={11} /> Failed — Retry
                      </button>
                    ) : (
                      m.status || 'delivered'
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {localDataUrl ? (
          <div
            style={{
              padding: '8px 14px',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--bg)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img src={localDataUrl} alt="Attachment" style={{ width: 40, height: 40, borderRadius: 6, objectFit: 'cover' }} />
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Image ready to send</span>
            </div>
            <button type="button" className="btn btn-outline" onClick={() => setLocalDataUrl(null)}>
              Remove
            </button>
          </div>
        ) : null}

        <form className="chat-composer" onSubmit={handleSend}>
          <button type="button" className="btn btn-soft" onClick={handleAttach} title="Attach image">
            <ImagePlus size={16} />
          </button>
          <input
            className="form-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Share a note or question in ${activeDomain.shortTitle}...`}
          />
          <button type="submit" className="btn btn-primary">
            <Send size={15} /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
