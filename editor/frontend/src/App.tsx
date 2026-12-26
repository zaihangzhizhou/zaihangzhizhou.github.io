import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import ProfilePage from './pages/ProfilePage';
import ExperiencePage from './pages/ExperiencePage';
import ProjectsPage from './pages/ProjectsPage';
import ProjectEditor from './pages/ProjectEditor';
import BlogListPage from './pages/BlogListPage';
import BlogEditor from './pages/BlogEditor';
import MediaPage from './pages/MediaPage';
import CheckPage from './pages/CheckPage';
import GitPage from './pages/GitPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="experience" element={<ExperiencePage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/new" element={<ProjectEditor />} />
        <Route path="projects/:slug" element={<ProjectEditor />} />
        <Route path="blog" element={<BlogListPage />} />
        <Route path="blog/new" element={<BlogEditor />} />
        <Route path="blog/:slug" element={<BlogEditor />} />
        <Route path="media" element={<MediaPage />} />
        <Route path="check" element={<CheckPage />} />
        <Route path="git" element={<GitPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
