import { ImagePlus, X } from 'lucide-react';
import React, { useState } from 'react';
import { RESOURCE_TYPES, TOPICS } from '../data/mathRoadmaps';
import { desktopStorage } from '../services/desktopStorage';

export default function ContributeModal({
  initialTopicId,
  authorName,
  defaultGoal,
  onClose,
  onSubmit,
}) {
  const [topicId, setTopicId] = useState(initialTopicId || TOPICS[0].id);
  const [type, setType] = useState('problem');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [localDataUrl, setLocalDataUrl] = useState(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handlePickImage = async () => {
    const res = await desktopStorage.pickImage();
    if (!res.canceled && res.dataUrl) {
      setLocalDataUrl(res.dataUrl);
      setFileName(res.fileName || 'diagram.png');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setError('Please enter both a title and a short description.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        topicId,
        type,
        title: title.trim(),
        description: description.trim(),
        url: url.trim(),
        author: authorName || 'Desktop Learner',
        goalTags: [defaultGoal || 'intuition'],
        localDataUrl,
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to save contribution.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Contribute a Resource or Problem</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Share an article, simulation, puzzle, or handwritten diagram with the community.
            </p>
          </div>
          <button type="button" className="btn btn-outline" onClick={onClose} style={{ padding: 6 }}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave}>
          <div className="form-field">
            <label>Topic</label>
            <select
              className="form-input"
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
            >
              {TOPICS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label>Format</label>
            <div className="chip-row">
              {Object.entries(RESOURCE_TYPES).map(([key, meta]) => (
                <button
                  key={key}
                  type="button"
                  className={`chip-btn ${type === key ? 'active' : ''}`}
                  style={
                    type === key
                      ? { background: meta.color, borderColor: meta.color, color: '#fff' }
                      : undefined
                  }
                  onClick={() => setType(key)}
                >
                  {meta.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            <label>Title *</label>
            <input
              className="form-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Visual proof of Bayes theorem using area grids"
            />
          </div>

          <div className="form-field">
            <label>Description / Problem Statement *</label>
            <textarea
              className="form-input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain why this helps or write out the puzzle..."
            />
          </div>

          <div className="form-field">
            <label>URL (Optional)</label>
            <input
              className="form-input"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className="form-field">
            <label>Diagram / Image Attachment (Native File Dialog)</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button type="button" className="btn btn-soft" onClick={handlePickImage}>
                <ImagePlus size={16} /> Choose Image File
              </button>
              {fileName ? (
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{fileName}</span>
              ) : null}
            </div>
            {localDataUrl ? (
              <div style={{ marginTop: 8 }}>
                <img src={localDataUrl} alt="Preview" className="resource-img" />
              </div>
            ) : null}
          </div>

          {error ? (
            <div style={{ color: 'var(--danger)', fontSize: 12.5, marginBottom: 10 }}>{error}</div>
          ) : null}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Publishing...' : 'Publish Contribution'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
