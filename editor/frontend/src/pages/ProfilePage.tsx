import { useEffect, useState } from 'react';
import { api, splitList } from '../api';
import type { EducationEntry, Profile } from '../types';

const emptyEducation = (): EducationEntry => ({
  school: '',
  major: '',
  period: '',
  description: '',
});

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [focusText, setFocusText] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [interestsText, setInterestsText] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<Profile>('/api/profile')
      .then((data) => {
        setProfile(data);
        setFocusText(data.focus.join(', '));
        setSkillsText(data.skills.join(', '));
        setInterestsText(data.interests.join(', '));
      })
      .catch((error: Error) => setError(error.message));
  }, []);

  if (error && !profile) {
    return <div className="error-banner">加载失败：{error}</div>;
  }

  if (!profile) {
    return <p className="muted">正在读取个人资料…</p>;
  }

  const update = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setProfile({ ...profile, [key]: value });
  };

  const updateEducation = (
    index: number,
    field: keyof EducationEntry,
    value: string,
  ) => {
    update(
      'education',
      profile.education.map((entry, currentIndex) =>
        currentIndex === index ? { ...entry, [field]: value } : entry,
      ),
    );
  };

  const save = async () => {
    setSaving(true);
    setMessage('');
    setError('');

    try {
      const saved = await api<Profile>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          ...profile,
          focus: splitList(focusText),
          skills: splitList(skillsText),
          interests: splitList(interestsText),
        }),
      });
      setProfile(saved);
      setMessage('个人资料已保存。');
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
          <div className="page-kicker">Profile</div>
          <h1>个人资料</h1>
          <p>修改姓名、简介、联系方式、教育背景和技术方向。</p>
        </div>
        <div className="row-actions">
          <a className="button button-secondary" href="http://localhost:4321/" target="_blank" rel="noreferrer">
            首页 ↗
          </a>
          <a className="button button-secondary" href="http://localhost:4321/resume/" target="_blank" rel="noreferrer">
            简历 ↗
          </a>
        </div>
      </div>

      {message && <div className="success-banner">{message}</div>}
      {error && <div className="error-banner">{error}</div>}

      <section className="panel">
        <h2>基本信息</h2>
        <div className="form-grid">
          <label className="field">
            <span>姓名</span>
            <input value={profile.name} onChange={(event) => update('name', event.target.value)} />
          </label>
          <label className="field">
            <span>英文名</span>
            <input
              value={profile.englishName}
              onChange={(event) => update('englishName', event.target.value)}
            />
          </label>
          <label className="field">
            <span>身份</span>
            <input value={profile.role} onChange={(event) => update('role', event.target.value)} />
          </label>
          <label className="field">
            <span>方向标题</span>
            <input
              value={profile.headline}
              onChange={(event) => update('headline', event.target.value)}
            />
          </label>
          <label className="field field-full">
            <span>个人简介</span>
            <textarea
              rows={4}
              value={profile.bio}
              onChange={(event) => update('bio', event.target.value)}
            />
          </label>
          <label className="field">
            <span>GitHub 地址</span>
            <input
              value={profile.github}
              onChange={(event) => update('github', event.target.value)}
            />
          </label>
          <label className="field">
            <span>邮箱</span>
            <input value={profile.email} onChange={(event) => update('email', event.target.value)} />
          </label>
          <label className="field">
            <span>地点</span>
            <input
              value={profile.location}
              onChange={(event) => update('location', event.target.value)}
            />
          </label>
          <label className="field">
            <span>头像路径</span>
            <input
              value={profile.avatar}
              onChange={(event) => update('avatar', event.target.value)}
            />
          </label>
          <label className="field field-full">
            <span>毕业设计</span>
            <input
              value={profile.graduationProject ?? ''}
              onChange={(event) => update('graduationProject', event.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="panel">
        <h2>技术方向</h2>
        <div className="form-grid">
          <label className="field field-full">
            <span>技术方向（逗号分隔）</span>
            <input value={focusText} onChange={(event) => setFocusText(event.target.value)} />
          </label>
          <label className="field field-full">
            <span>常用技术（逗号分隔）</span>
            <input value={skillsText} onChange={(event) => setSkillsText(event.target.value)} />
          </label>
          <label className="field field-full">
            <span>个人兴趣（逗号分隔）</span>
            <input
              value={interestsText}
              onChange={(event) => setInterestsText(event.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading-row">
          <h2>教育经历</h2>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => update('education', [...profile.education, emptyEducation()])}
          >
            添加教育经历
          </button>
        </div>
        <div className="array-list">
          {profile.education.map((entry, index) => (
            <div className="array-item" key={index}>
              <div className="form-grid">
                <label className="field">
                  <span>学校</span>
                  <input
                    value={entry.school}
                    onChange={(event) => updateEducation(index, 'school', event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>专业</span>
                  <input
                    value={entry.major}
                    onChange={(event) => updateEducation(index, 'major', event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>就读时间</span>
                  <input
                    value={entry.period}
                    onChange={(event) => updateEducation(index, 'period', event.target.value)}
                  />
                </label>
                <label className="field field-full">
                  <span>补充说明</span>
                  <textarea
                    rows={2}
                    value={entry.description ?? ''}
                    onChange={(event) =>
                      updateEducation(index, 'description', event.target.value)
                    }
                  />
                </label>
              </div>
              <button
                className="button button-danger"
                type="button"
                onClick={() =>
                  update(
                    'education',
                    profile.education.filter((_, currentIndex) => currentIndex !== index),
                  )
                }
              >
                移除
              </button>
            </div>
          ))}
        </div>
      </section>

      <div className="form-actions">
        <button className="button button-primary" type="button" onClick={save} disabled={saving}>
          {saving ? '保存中…' : '保存个人资料'}
        </button>
      </div>
    </div>
  );
}
