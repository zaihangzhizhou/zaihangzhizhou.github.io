import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Award, ExperienceEntry } from '../types';

const emptyExperience = (): ExperienceEntry => ({
  type: 'project',
  title: '',
  organization: '',
  role: '',
  period: '',
  summary: '',
  projectSlug: '',
});

const emptyAward = (): Award => ({
  title: '',
  category: '',
  issuer: '',
  date: '',
  description: '',
});

const experienceTypes = [
  ['project', '项目'],
  ['graduation', '毕业设计'],
  ['activity', '技术活动'],
  ['practice', '技术实践'],
  ['competition', '竞赛'],
];

export default function ExperiencePage() {
  const [experiences, setExperiences] = useState<ExperienceEntry[]>([]);
  const [awards, setAwards] = useState<Award[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      api<ExperienceEntry[]>('/api/experience'),
      api<Award[]>('/api/awards'),
    ])
      .then(([experienceData, awardData]) => {
        setExperiences(experienceData);
        setAwards(awardData);
        setLoaded(true);
      })
      .catch((error: Error) => setError(error.message));
  }, []);

  if (!loaded && !error) return <p className="muted">正在读取经历与荣誉…</p>;

  const updateExperience = (
    index: number,
    field: keyof ExperienceEntry,
    value: string,
  ) => {
    setExperiences(
      experiences.map((entry, currentIndex) =>
        currentIndex === index ? { ...entry, [field]: value } : entry,
      ),
    );
  };

  const updateAward = (index: number, field: keyof Award, value: string) => {
    setAwards(
      awards.map((entry, currentIndex) =>
        currentIndex === index ? { ...entry, [field]: value } : entry,
      ),
    );
  };

  const save = async () => {
    setSaving(true);
    setMessage('');
    setError('');

    try {
      await Promise.all([
        api('/api/experience', {
          method: 'PUT',
          body: JSON.stringify(experiences),
        }),
        api('/api/awards', {
          method: 'PUT',
          body: JSON.stringify(awards),
        }),
      ]);
      setMessage('经历与荣誉已保存。');
    } catch (error) {
      setError(error instanceof Error ? error.message : '保存失败。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-heading page-heading-row">
        <div>
          <div className="page-kicker">Experience</div>
          <h1>经历与荣誉</h1>
          <p>维护项目开发经历、技术活动、竞赛和荣誉记录。教育经历在个人资料中维护。</p>
        </div>
        <a className="button button-secondary" href="http://localhost:4321/experience/" target="_blank" rel="noreferrer">
          查看经历页 ↗
        </a>
      </div>

      {message && <div className="success-banner">{message}</div>}
      {error && <div className="error-banner">{error}</div>}

      <section className="panel">
        <div className="panel-heading-row">
          <h2>开发经历</h2>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => setExperiences([...experiences, emptyExperience()])}
          >
            添加经历
          </button>
        </div>
        <div className="array-list">
          {experiences.map((entry, index) => (
            <div className="array-item" key={index}>
              <div className="form-grid">
                <label className="field">
                  <span>类型</span>
                  <select
                    value={entry.type}
                    onChange={(event) => updateExperience(index, 'type', event.target.value)}
                  >
                    {experienceTypes.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>标题</span>
                  <input
                    value={entry.title}
                    onChange={(event) => updateExperience(index, 'title', event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>组织</span>
                  <input
                    value={entry.organization}
                    onChange={(event) =>
                      updateExperience(index, 'organization', event.target.value)
                    }
                  />
                </label>
                <label className="field">
                  <span>角色</span>
                  <input
                    value={entry.role}
                    onChange={(event) => updateExperience(index, 'role', event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>时间</span>
                  <input
                    value={entry.period}
                    onChange={(event) => updateExperience(index, 'period', event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>关联项目 slug</span>
                  <input
                    value={entry.projectSlug ?? ''}
                    onChange={(event) =>
                      updateExperience(index, 'projectSlug', event.target.value)
                    }
                  />
                </label>
                <label className="field field-full">
                  <span>简介</span>
                  <textarea
                    rows={3}
                    value={entry.summary}
                    onChange={(event) => updateExperience(index, 'summary', event.target.value)}
                  />
                </label>
              </div>
              <button
                className="button button-danger"
                type="button"
                onClick={() =>
                  setExperiences(
                    experiences.filter((_, currentIndex) => currentIndex !== index),
                  )
                }
              >
                移除
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading-row">
          <h2>荣誉与奖项</h2>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => setAwards([...awards, emptyAward()])}
          >
            添加荣誉
          </button>
        </div>
        <div className="array-list">
          {awards.map((award, index) => (
            <div className="array-item" key={index}>
              <div className="form-grid">
                <label className="field">
                  <span>标题</span>
                  <input
                    value={award.title}
                    onChange={(event) => updateAward(index, 'title', event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>类别</span>
                  <input
                    value={award.category}
                    onChange={(event) => updateAward(index, 'category', event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>颁发方</span>
                  <input
                    value={award.issuer}
                    onChange={(event) => updateAward(index, 'issuer', event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>日期</span>
                  <input
                    value={award.date}
                    onChange={(event) => updateAward(index, 'date', event.target.value)}
                  />
                </label>
                <label className="field field-full">
                  <span>说明</span>
                  <textarea
                    rows={2}
                    value={award.description}
                    onChange={(event) => updateAward(index, 'description', event.target.value)}
                  />
                </label>
              </div>
              <button
                className="button button-danger"
                type="button"
                onClick={() => setAwards(awards.filter((_, currentIndex) => currentIndex !== index))}
              >
                移除
              </button>
            </div>
          ))}
        </div>
      </section>

      <div className="form-actions">
        <button className="button button-primary" type="button" onClick={save} disabled={saving}>
          {saving ? '保存中…' : '保存经历与荣誉'}
        </button>
      </div>
    </div>
  );
}
