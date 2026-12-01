import { CheckCircle2, X } from 'lucide-react';
import React, { useState } from 'react';
import { DOMAINS, GOALS, LEVELS } from '../data/mathRoadmaps';

export default function PreferencesModal({ profile, isFirstRun, onClose, onSave }) {
  const [name, setName] = useState(profile.name || 'Math Explorer');
  const [selectedDomains, setSelectedDomains] = useState(
    profile.selectedDomains?.length ? profile.selectedDomains : ['linear-algebra', 'probability']
  );
  const [level, setLevel] = useState(profile.level || 'beginner');
  const [goal, setGoal] = useState(profile.goal || 'intuition');
  const [err, setErr] = useState('');

  const toggleDomain = (id) => {
    setSelectedDomains((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (selectedDomains.length === 0) {
      setErr('Select at least one mathematics domain.');
      return;
    }
    onSave({
      name: name.trim() || 'Math Explorer',
      selectedDomains,
      level,
      goal,
      hasOnboarded: true,
    });
    onClose?.();
  };

  return (
    <div className="modal-backdrop" onClick={isFirstRun ? undefined : onClose}>
      <div className="modal-panel" style={{ width: 640 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>
              {isFirstRun ? 'Welcome to MathPath Desktop' : 'Customize Your Math Roadmap'}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Tailor your roadmap across math domains, difficulty level, and learning goal.
            </p>
          </div>
          {!isFirstRun ? (
            <button type="button" className="btn btn-outline" onClick={onClose} style={{ padding: 6 }}>
              <X size={16} />
            </button>
          ) : null}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label>Learner Name</label>
            <input
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Jigyasu"
            />
          </div>

          <div className="form-field">
            <label>Areas of Interest ({selectedDomains.length} selected)</label>
            <div className="grid-2">
              {DOMAINS.map((d) => {
                const active = selectedDomains.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDomain(d.id)}
                    style={{
                      textAlign: 'left',
                      padding: 12,
                      borderRadius: 12,
                      cursor: 'pointer',
                      border: `1.5px solid ${active ? d.color : 'var(--border)'}`,
                      background: active ? d.bg : 'var(--surface)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 13.5, color: active ? d.color : 'var(--text)' }}>
                        {d.title}
                      </strong>
                      {active ? <CheckCircle2 size={16} color={d.color} /> : null}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                      {d.tagline}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid-2">
            <div className="form-field">
              <label>Current Knowledge Level</label>
              <select className="form-input" value={level} onChange={(e) => setLevel(e.target.value)}>
                {LEVELS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label} — {l.subtitle}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Learning Goal</label>
              <select className="form-input" value={goal} onChange={(e) => setGoal(e.target.value)}>
                {GOALS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label} — {g.subtitle}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {err ? (
            <div style={{ color: 'var(--danger)', fontSize: 12.5, marginBottom: 10 }}>{err}</div>
          ) : null}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
            {!isFirstRun ? (
              <button type="button" className="btn btn-outline" onClick={onClose}>
                Cancel
              </button>
            ) : null}
            <button type="submit" className="btn btn-primary">
              {isFirstRun ? 'Generate My Roadmap' : 'Save Preferences'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
