import { ArrowBigUp, Bookmark, ExternalLink } from 'lucide-react';
import React from 'react';
import { desktopStorage } from '../services/desktopStorage';
import { RESOURCE_TYPES } from '../data/mathRoadmaps';

export default function ResourceCard({
  resource,
  topicTitle,
  isBookmarked,
  onToggleBookmark,
  onUpvote,
}) {
  const meta = RESOURCE_TYPES[resource.type] || RESOURCE_TYPES.article;
  const imgSrc = resource.imageUrl || resource.localDataUrl;

  const handleOpen = () => {
    if (resource.url) {
      desktopStorage.openExternal(resource.url);
    }
  };

  return (
    <div className="resource-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span className="pill" style={{ background: meta.bg, color: meta.color }}>
          {meta.label}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {resource.synced === false ? (
            <span className="pill" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}>
              Local
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => onToggleBookmark?.(resource.id)}
            title={isBookmarked ? 'Remove bookmark' : 'Bookmark resource'}
            style={{
              border: 0,
              background: 'transparent',
              cursor: 'pointer',
              color: isBookmarked ? 'var(--primary)' : 'var(--text-muted)',
              padding: 2,
            }}
          >
            <Bookmark size={17} fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {topicTitle ? (
        <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--primary)' }}>{topicTitle}</div>
      ) : null}

      <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--text)' }}>{resource.title}</div>
      {resource.description ? (
        <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
          {resource.description}
        </div>
      ) : null}

      {imgSrc ? <img src={imgSrc} alt={resource.title} className="resource-img" /> : null}

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 4,
          gap: 10,
        }}
      >
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          By {resource.author || 'Community Learner'}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn btn-soft"
            style={{ padding: '6px 10px', fontSize: 12 }}
            onClick={() => onUpvote?.(resource.id)}
          >
            <ArrowBigUp size={15} />
            {resource.upvotes || 0}
          </button>
          {resource.url ? (
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '6px 12px', fontSize: 12 }}
              onClick={handleOpen}
            >
              Open <ExternalLink size={13} />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
