import { Route, Routes } from 'react-router';
import AppLayout from './components/AppLayout.jsx';
import { GuestRoute, ProtectedRoute } from './components/RouteGuards.jsx';
import BoardPage from './pages/BoardPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProjectDetailPage from './pages/ProjectDetailPage.jsx';
import ProjectFormPage from './pages/ProjectFormPage.jsx';
import ProjectsPage from './pages/ProjectsPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import StatusPage from './pages/StatusPage.jsx';
import TaskFormPage from './pages/TaskFormPage.jsx';
import TasksPage from './pages/TasksPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/status" element={<StatusPage />} />
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          {/* Keys give create and edit separate component state. */}
          <Route path="/projects/new" element={<ProjectFormPage key="new" />} />
          <Route path="/projects/:id/edit" element={<ProjectFormPage key="edit" />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/tasks/new" element={<TaskFormPage key="new" />} />
          <Route path="/tasks/:id/edit" element={<TaskFormPage key="edit" />} />
          <Route path="/board" element={<BoardPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
