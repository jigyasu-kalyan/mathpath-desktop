import {
  Bell,
  BookOpen,
  Check,
  Compass,
  Lightbulb,
  Map as MapIcon,
  MessageSquare,
  PlusCircle,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  User,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ContributeModal from './components/ContributeModal';
import PreferencesModal from './components/PreferencesModal';
import ResourceCard from './components/ResourceCard';
import TopicChatView from './components/TopicChatView';
import { isFirebaseConfigured } from './config/firebaseConfig';
import {
  DOMAINS,
  GOALS,
  LEVELS,
  RESOURCE_TYPES,
  SEED_CHAT_MESSAGES,
  SEED_RESOURCES,
  TOPICS,
} from './data/mathRoadmaps';
import {
  fetchCommunityResources,
  mergeUniqueById,
  publishCommunityResource,
  upvoteCommunityResource,
} from './services/communityService';
import { desktopStorage } from './services/desktopStorage';
import { buildPersonalizedRoadmap } from './utils/roadmapEngine';

const DEFAULT_PROFILE = {
  name: 'Math Explorer',
  selectedDomains: ['linear-algebra', 'probability'],
  level: 'beginner',
  goal: 'intuition',
  hasOnboarded: false,
};

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState('roadmap');
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [completedTopicIds, setCompletedTopicIds] = useState([]);
  const [bookmarkedIds, setBookmarkedIds] = useState([]);
  const [topicNotes, setTopicNotes] = useState({});
  const [resources, setResources] = useState(SEED_RESOURCES);
  const [chatCache, setChatCache] = useState(SEED_CHAT_MESSAGES);
  const [appInfo, setAppInfo] = useState(null);
  const [dataSource, setDataSource] = useState('desktop-store');
  const [syncing, setSyncing] = useState(false);

  const [activeDomainId, setActiveDomainId] = useState('linear-algebra');
  const [selectedTopicId, setSelectedTopicId] = useState('la-vectors');
  const [searchQuery, setSearchQuery] = useState('');
  const [exploreDomain, setExploreDomain] = useState('all');
  const [exploreType, setExploreType] = useState('all');

  const [showPrefsModal, setShowPrefsModal] = useState(false);
  const [showContributeModal, setShowContributeModal] = useState(false);
  const [chatInitialDomain, setChatInitialDomain] = useState('linear-algebra');

  const searchInputRef = useRef(null);

  const refreshCommunity = useCallback(async (cachedList) => {
    setSyncing(true);
    try {
      const res = await fetchCommunityResources(cachedList);
      setResources(res.resources);
      setDataSource(res.source);
      await desktopStorage.saveKey('resources', res.resources);
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const [stored, info] = await Promise.all([
        desktopStorage.loadAll(),
        desktopStorage.getAppInfo(),
      ]);
      setAppInfo(info);
      if (stored.profile) setProfile({ ...DEFAULT_PROFILE, ...stored.profile });
      if (Array.isArray(stored.completedTopicIds)) setCompletedTopicIds(stored.completedTopicIds);
      if (Array.isArray(stored.bookmarkedIds)) setBookmarkedIds(stored.bookmarkedIds);
      if (stored.topicNotes) setTopicNotes(stored.topicNotes);
      if (stored.chatCache) setChatCache({ ...SEED_CHAT_MESSAGES, ...stored.chatCache });
      const initialRes = Array.isArray(stored.resources)
        ? mergeUniqueById(stored.resources, SEED_RESOURCES)
        : SEED_RESOURCES;
      setResources(initialRes);
      if (!stored.profile?.hasOnboarded) {
        setShowPrefsModal(true);
      }
      setHydrated(true);
      await refreshCommunity(initialRes);
    })();
  }, [refreshCommunity]);

  // Keyboard shortcut: Cmd+K / Ctrl+K focuses search
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setActiveTab('explore');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Electron notification click deep-link listener
  useEffect(() => {
    const unsub = window.mathpathDesktop?.onDeepLink?.((payload) => {
      if (payload?.topicId) {
        const topic = TOPICS.find((t) => t.id === payload.topicId);
        if (topic) {
          setActiveDomainId(topic.domainId);
          setSelectedTopicId(topic.id);
          setActiveTab('roadmap');
        }
      } else if (payload?.domainId) {
        setChatInitialDomain(payload.domainId);
        setActiveTab('community');
      }
    });
    return () => unsub?.();
  }, []);

  const roadmap = useMemo(
    () =>
      buildPersonalizedRoadmap({
        selectedDomains: profile.selectedDomains,
        level: profile.level,
        goal: profile.goal,
        completedTopicIds,
        resources,
      }),
    [profile.selectedDomains, profile.level, profile.goal, completedTopicIds, resources]
  );

  useEffect(() => {
    if (roadmap.tracks.length > 0) {
      const hasTrack = roadmap.tracks.some((t) => t.domain.id === activeDomainId);
      if (!hasTrack) {
        setActiveDomainId(roadmap.tracks[0].domain.id);
        if (roadmap.tracks[0].topics[0]) {
          setSelectedTopicId(roadmap.tracks[0].topics[0].id);
        }
      }
    }
  }, [roadmap.tracks, activeDomainId]);

  const activeTrack =
    roadmap.tracks.find((t) => t.domain.id === activeDomainId) || roadmap.tracks[0];

  const selectedTopic = useMemo(() => {
    return (
      TOPICS.find((t) => t.id === selectedTopicId) ||
      activeTrack?.topics[0] ||
      TOPICS[0]
    );
  }, [selectedTopicId, activeTrack]);

  const selectedDomain = useMemo(
    () => DOMAINS.find((d) => d.id === selectedTopic.domainId) || DOMAINS[0],
    [selectedTopic]
  );

  const selectedTopicResources = useMemo(() => {
    return resources
      .filter((r) => r.topicId === selectedTopic.id)
      .sort((a, b) => {
        const aMatch = (a.goalTags || []).includes(profile.goal) ? 1 : 0;
        const bMatch = (b.goalTags || []).includes(profile.goal) ? 1 : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
        return (b.upvotes || 0) - (a.upvotes || 0);
      });
  }, [resources, selectedTopic.id, profile.goal]);

  const topicMap = useMemo(() => {
    const map = {};
    for (const t of TOPICS) map[t.id] = t;
    return map;
  }, []);

  const filteredExploreResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resources
      .filter((r) => {
        const topic = topicMap[r.topicId];
        if (exploreDomain !== 'all' && topic?.domainId !== exploreDomain) return false;
        if (exploreType !== 'all' && r.type !== exploreType) return false;
        if (!q) return true;
        return (
          r.title.toLowerCase().includes(q) ||
          (r.description || '').toLowerCase().includes(q) ||
          (topic?.title || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
  }, [resources, topicMap, exploreDomain, exploreType, searchQuery]);

  const bookmarkedResources = useMemo(
    () => resources.filter((r) => bookmarkedIds.includes(r.id)),
    [resources, bookmarkedIds]
  );

  const saveProfile = async (next) => {
    setProfile(next);
    await desktopStorage.saveKey('profile', next);
  };

  const toggleCompleted = async (topicId) => {
    const next = completedTopicIds.includes(topicId)
      ? completedTopicIds.filter((id) => id !== topicId)
      : [...completedTopicIds, topicId];
    setCompletedTopicIds(next);
    await desktopStorage.saveKey('completedTopicIds', next);
  };

  const toggleBookmark = async (resourceId) => {
    const next = bookmarkedIds.includes(resourceId)
      ? bookmarkedIds.filter((id) => id !== resourceId)
      : [...bookmarkedIds, resourceId];
    setBookmarkedIds(next);
    await desktopStorage.saveKey('bookmarkedIds', next);
  };

  const handleUpvote = async (resourceId) => {
    const next = resources.map((r) =>
      r.id === resourceId ? { ...r, upvotes: (r.upvotes || 0) + 1 } : r
    );
    setResources(next);
    await desktopStorage.saveKey('resources', next);
    await upvoteCommunityResource(resourceId);
  };

  const handleNoteChange = async (topicId, text) => {
    const next = { ...topicNotes, [topicId]: text };
    setTopicNotes(next);
    await desktopStorage.saveKey('topicNotes', next);
  };

  const handlePublishContribution = async (draft) => {
    const newItem = {
      id: `res-${Date.now()}`,
      upvotes: 1,
      createdAt: Date.now(),
      ...draft,
    };
    const saved = await publishCommunityResource(newItem);
    const next = mergeUniqueById([saved], resources);
    setResources(next);
    await desktopStorage.saveKey('resources', next);
  };

  const handleUpdateChatCache = useCallback((domainId, msgs) => {
    setChatCache((prev) => {
      const next = { ...prev, [domainId]: msgs };
      desktopStorage.saveKey('chatCache', next);
      return next;
    });
  }, []);

  const handleSendNotification = async (topic) => {
    await desktopStorage.showNotification({
      title: 'MathPath Study Reminder',
      body: `Continue "${topic.title}" (${topic.estimatedMinutes} min) — click to jump right in.`,
      topicId: topic.id,
    });
  };

  const handleResetAll = async () => {
    await desktopStorage.clearAll();
    setProfile(DEFAULT_PROFILE);
    setCompletedTopicIds([]);
    setBookmarkedIds([]);
    setTopicNotes({});
    setResources(SEED_RESOURCES);
    setChatCache(SEED_CHAT_MESSAGES);
    setShowPrefsModal(true);
  };

  if (!hydrated) {
    return (
      <div style={{ height: '100vh', display: 'grid', placeItems: 'center' }}>
        <p style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Loading MathPath Desktop...</p>
      </div>
    );
  }

  const levelLabel = LEVELS.find((l) => l.id === profile.level)?.label || profile.level;
  const goalLabel = GOALS.find((g) => g.id === profile.goal)?.label || profile.goal;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div style={{ height: 18 }} />
        <div className="brand">
          <div className="brand-icon">
            <Compass size={20} />
          </div>
          <div>
            <div className="brand-title">MathPath</div>
            <div className="brand-sub">Desktop Roadmap</div>
          </div>
        </div>

        <nav className="nav-list">
          <button
            type="button"
            className={`nav-btn ${activeTab === 'roadmap' ? 'active' : ''}`}
            onClick={() => setActiveTab('roadmap')}
          >
            <MapIcon size={17} /> My Roadmap
          </button>
          <button
            type="button"
            className={`nav-btn ${activeTab === 'explore' ? 'active' : ''}`}
            onClick={() => setActiveTab('explore')}
          >
            <BookOpen size={17} /> Explore All
          </button>
          <button
            type="button"
            className={`nav-btn ${activeTab === 'community' ? 'active' : ''}`}
            onClick={() => setActiveTab('community')}
          >
            <MessageSquare size={17} /> Community & Chat
          </button>
          <button
            type="button"
            className={`nav-btn ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => setActiveTab('profile')}
          >
            <User size={17} /> Profile & Bookmarks
          </button>
        </nav>

        <div style={{ marginTop: 18 }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%' }}
            onClick={() => setShowContributeModal(true)}
          >
            <PlusCircle size={16} /> Share Resource
          </button>
        </div>

        <div className="sidebar-footer">
          <div className="status-chip">
            <span
              className="status-dot"
              style={{ background: isFirebaseConfigured ? 'var(--accent)' : 'var(--warning)' }}
            />
            <span>{isFirebaseConfigured ? 'Firebase Synced' : 'Local Desktop Store'}</span>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '0 4px' }}>
            {profile.name} · {roadmap.totalCompleted}/{roadmap.totalTopics} topics done
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="search-box">
            <Search size={15} color="var(--text-muted)" />
            <input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeTab !== 'explore') setActiveTab('explore');
              }}
              placeholder="Search topics, Bayes, SVD, RSA, graphs..."
            />
            <span className="kbd">⌘K</span>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => refreshCommunity(resources)}
              title="Refresh community resources"
            >
              <RefreshCw size={14} className={syncing ? 'spin' : ''} /> Sync
            </button>
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => setShowPrefsModal(true)}
            >
              <SlidersHorizontal size={14} /> Tune Roadmap
            </button>
          </div>
        </header>

        <main className="content-scroll">
          {activeTab === 'roadmap' ? (
            <div className="split-roadmap">
              <div>
                <div className="card" style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 19 }}>
                        {profile.name}’s Learning Roadmap
                      </h2>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                        Level: <strong>{levelLabel}</strong> · Goal: <strong>{goalLabel}</strong>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--primary)' }}>
                        {roadmap.overallPct}%
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {roadmap.totalCompleted} of {roadmap.totalTopics} complete
                      </div>
                    </div>
                  </div>
                  <div style={{ height: 8, background: 'var(--bg)', borderRadius: 99, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${roadmap.overallPct}%`,
                        background: 'var(--primary)',
                        borderRadius: 99,
                      }}
                    />
                  </div>
                </div>

                <div className="chip-row" style={{ marginBottom: 14 }}>
                  {roadmap.tracks.map((track) => {
                    const active = track.domain.id === activeTrack?.domain.id;
                    return (
                      <button
                        key={track.domain.id}
                        type="button"
                        className={`chip-btn ${active ? 'active' : ''}`}
                        style={
                          active
                            ? { background: track.domain.color, borderColor: track.domain.color }
                            : undefined
                        }
                        onClick={() => {
                          setActiveDomainId(track.domain.id);
                          if (track.topics[0]) setSelectedTopicId(track.topics[0].id);
                        }}
                      >
                        {track.domain.title} ({track.completedCount}/{track.totalCount})
                      </button>
                    );
                  })}
                </div>

                {activeTrack ? (
                  <div className="roadmap-node-list">
                    {activeTrack.topics.map((topic, idx) => {
                      const isLast = idx === activeTrack.topics.length - 1;
                      const isSelected = topic.id === selectedTopic.id;
                      const statusColor =
                        topic.status === 'completed'
                          ? 'var(--accent)'
                          : topic.status === 'ready'
                          ? activeTrack.domain.color
                          : 'var(--text-muted)';

                      return (
                        <div key={topic.id} className="roadmap-node-row">
                          <div className="node-rail">
                            <div
                              className="node-dot"
                              style={{
                                borderColor: statusColor,
                                background:
                                  topic.status === 'completed' ? statusColor : 'var(--surface)',
                                color: topic.status === 'completed' ? '#fff' : statusColor,
                              }}
                            >
                              {topic.status === 'completed' ? <Check size={14} /> : idx + 1}
                            </div>
                            {!isLast ? <div className="node-line" /> : null}
                          </div>

                          <button
                            type="button"
                            className={`node-card ${isSelected ? 'selected' : ''}`}
                            onClick={() => setSelectedTopicId(topic.id)}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                              <span
                                className="pill"
                                style={{
                                  background:
                                    topic.status === 'completed'
                                      ? 'var(--accent-light)'
                                      : topic.status === 'ready'
                                      ? activeTrack.domain.bg
                                      : 'var(--bg)',
                                  color: statusColor,
                                }}
                              >
                                {topic.status === 'completed'
                                  ? 'Completed'
                                  : topic.status === 'ready'
                                  ? 'Ready Next'
                                  : 'Prereqs Recommended'}
                              </span>
                              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                {topic.estimatedMinutes} min
                              </span>
                            </div>
                            <div style={{ fontSize: 15.5, fontWeight: 700, marginBottom: 4 }}>
                              {topic.title}
                            </div>
                            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                              {topic.summary}
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              <div className="card" style={{ position: 'sticky', top: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span
                    className="pill"
                    style={{ background: selectedDomain.bg, color: selectedDomain.color }}
                  >
                    {selectedDomain.title}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                    {selectedTopic.level} · {selectedTopic.estimatedMinutes} min
                  </span>
                </div>

                <h2 style={{ margin: '0 0 8px', fontSize: 20 }}>{selectedTopic.title}</h2>
                <p style={{ margin: '0 0 12px', fontSize: 13.5, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
                  {selectedTopic.summary}
                </p>

                <div
                  style={{
                    background: 'var(--warning-light)',
                    borderRadius: 12,
                    padding: 12,
                    display: 'flex',
                    gap: 10,
                    marginBottom: 14,
                  }}
                >
                  <Lightbulb size={18} color="var(--warning)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div style={{ fontSize: 12.5, lineHeight: 1.45 }}>
                    <strong style={{ color: 'var(--warning)', display: 'block', marginBottom: 2 }}>
                      Core Mathematical Idea
                    </strong>
                    {selectedTopic.keyIdea}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn ${
                      completedTopicIds.includes(selectedTopic.id) ? 'btn-accent' : 'btn-primary'
                    }`}
                    onClick={() => toggleCompleted(selectedTopic.id)}
                  >
                    <Check size={15} />
                    {completedTopicIds.includes(selectedTopic.id) ? 'Completed' : 'Mark Complete'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-soft"
                    onClick={() => handleSendNotification(selectedTopic)}
                  >
                    <Bell size={15} /> Desktop Nudge
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => {
                      setChatInitialDomain(selectedTopic.domainId);
                      setActiveTab('community');
                    }}
                  >
                    <MessageSquare size={15} /> Study Room
                  </button>
                </div>

                <div className="form-field">
                  <label>Personal Study Notes (Saved Locally)</label>
                  <textarea
                    className="form-input"
                    rows={3}
                    value={topicNotes[selectedTopic.id] || ''}
                    onChange={(e) => handleNoteChange(selectedTopic.id, e.target.value)}
                    placeholder="Jot down key formulas, questions, or insights for this topic..."
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '14px 0 10px' }}>
                  <strong style={{ fontSize: 14 }}>
                    Resources ({selectedTopicResources.length})
                  </strong>
                  <button
                    type="button"
                    className="btn btn-soft"
                    style={{ padding: '5px 10px', fontSize: 12 }}
                    onClick={() => setShowContributeModal(true)}
                  >
                    + Add Resource
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {selectedTopicResources.map((res) => (
                    <ResourceCard
                      key={res.id}
                      resource={res}
                      isBookmarked={bookmarkedIds.includes(res.id)}
                      onToggleBookmark={toggleBookmark}
                      onUpvote={handleUpvote}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === 'explore' ? (
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: 21 }}>Explore All Mathematics Resources</h2>
              <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Browse videos, interactive games, visual simulations, articles, and thought problems across all 6 domains.
              </p>

              <div className="chip-row" style={{ marginBottom: 10 }}>
                <button
                  type="button"
                  className={`chip-btn ${exploreDomain === 'all' ? 'active' : ''}`}
                  onClick={() => setExploreDomain('all')}
                >
                  All Domains
                </button>
                {DOMAINS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={`chip-btn ${exploreDomain === d.id ? 'active' : ''}`}
                    style={
                      exploreDomain === d.id
                        ? { background: d.color, borderColor: d.color, color: '#fff' }
                        : undefined
                    }
                    onClick={() => setExploreDomain(d.id)}
                  >
                    {d.title}
                  </button>
                ))}
              </div>

              <div className="chip-row" style={{ marginBottom: 18 }}>
                <button
                  type="button"
                  className={`chip-btn ${exploreType === 'all' ? 'active' : ''}`}
                  onClick={() => setExploreType('all')}
                >
                  All Formats
                </button>
                {Object.entries(RESOURCE_TYPES).map(([k, meta]) => (
                  <button
                    key={k}
                    type="button"
                    className={`chip-btn ${exploreType === k ? 'active' : ''}`}
                    style={
                      exploreType === k
                        ? { background: meta.color, borderColor: meta.color, color: '#fff' }
                        : undefined
                    }
                    onClick={() => setExploreType(k)}
                  >
                    {meta.label}
                  </button>
                ))}
              </div>

              <div className="grid-2">
                {filteredExploreResources.map((item) => (
                  <ResourceCard
                    key={item.id}
                    resource={item}
                    topicTitle={topicMap[item.topicId]?.title}
                    isBookmarked={bookmarkedIds.includes(item.id)}
                    onToggleBookmark={toggleBookmark}
                    onUpvote={handleUpvote}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {activeTab === 'community' ? (
            <TopicChatView
              profileName={profile.name}
              chatCache={chatCache}
              onUpdateChatCache={handleUpdateChatCache}
              initialDomainId={chatInitialDomain}
            />
          ) : null}

          {activeTab === 'profile' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="grid-3">
                <div className="card">
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Completed Topics</div>
                  <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--primary)', marginTop: 4 }}>
                    {roadmap.totalCompleted} / {roadmap.totalTopics}
                  </div>
                </div>
                <div className="card">
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Bookmarked Resources</div>
                  <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--accent)', marginTop: 4 }}>
                    {bookmarkedResources.length}
                  </div>
                </div>
                <div className="card">
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Data Source</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', marginTop: 8 }}>
                    {dataSource === 'firebase' ? 'Firebase Cloud' : 'Desktop JSON Store'}
                  </div>
                </div>
              </div>

              <div className="card">
                <h3 style={{ margin: '0 0 10px', fontSize: 15.5 }}>Desktop Runtime Diagnostics</h3>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
                  <div>Platform: <strong>{appInfo?.platform}</strong> ({appInfo?.arch})</div>
                  <div>Electron Version: <strong>{appInfo?.electronVersion}</strong></div>
                  <div>Local Store File: <code>{appInfo?.storeFile}</code></div>
                </div>
                <div style={{ marginTop: 12, display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-soft"
                    onClick={() => handleSendNotification(selectedTopic)}
                  >
                    <Bell size={15} /> Test Native Notification
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-soft"
                    onClick={handleResetAll}
                  >
                    <Trash2 size={15} /> Reset Desktop Store
                  </button>
                </div>
              </div>

              <div>
                <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>
                  Bookmarked Resources ({bookmarkedResources.length})
                </h3>
                {bookmarkedResources.length > 0 ? (
                  <div className="grid-2">
                    {bookmarkedResources.map((r) => (
                      <ResourceCard
                        key={r.id}
                        resource={r}
                        topicTitle={topicMap[r.topicId]?.title}
                        isBookmarked
                        onToggleBookmark={toggleBookmark}
                        onUpvote={handleUpvote}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="card" style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>
                    No bookmarks saved yet. Click the bookmark icon on any resource card to save it here.
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </main>
      </div>

      {showPrefsModal ? (
        <PreferencesModal
          profile={profile}
          isFirstRun={!profile.hasOnboarded}
          onClose={() => setShowPrefsModal(false)}
          onSave={saveProfile}
        />
      ) : null}

      {showContributeModal ? (
        <ContributeModal
          initialTopicId={selectedTopic?.id}
          authorName={profile.name}
          defaultGoal={profile.goal}
          onClose={() => setShowContributeModal(false)}
          onSubmit={handlePublishContribution}
        />
      ) : null}
    </div>
  );
}
