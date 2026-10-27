
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth, homeFor } from "./auth.jsx";
import Layout from "./components/Layout.jsx";
import Login from "./pages/Login.jsx";
import RegisterFaculty from "./pages/RegisterFaculty.jsx";
import RegisterStudent from "./pages/RegisterStudent.jsx";
import Overview from "./pages/Overview.jsx";
import Tasks from "./pages/Tasks.jsx";
import Notices from "./pages/Notices.jsx";
import Reminders from "./pages/Reminders.jsx";
import Submissions from "./pages/Submissions.jsx";
import StudentHome from "./pages/StudentHome.jsx";

// Only lets in the given role.
// Anyone else is sent to their own dashboard or to login.
function Protected({ role, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="center-screen">Loading…</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== role) {
    return <Navigate to={homeFor(user)} replace />;
  }

  return children;
}

// Redirects users to their appropriate home page.
function Home() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="center-screen">Loading…</div>;
  }

  return (
    <Navigate
      to={user ? homeFor(user) : "/login"}
      replace
    />
  );
}

export default function App() {
  return (
    <Routes>
      {/* Login page */}
      <Route path="/login" element={<Login />} />

      {/* Faculty registration page */}
      <Route
        path="/register-faculty"
        element={<RegisterFaculty />}
      />

      {/* Student registration page */}
      <Route
        path="/register-student"
        element={<RegisterStudent />}
      />

      {/* Faculty dashboard and its pages */}
      <Route
        path="/faculty"
        element={
          <Protected role="faculty">
            <Layout />
          </Protected>
        }
      >
        <Route index element={<Overview />} />

        <Route
          path="assignments"
          element={<Tasks type="assignment" />}
        />

        <Route
          path="submissions"
          element={<Submissions />}
        />

        <Route
          path="tests"
          element={<Tasks type="test" />}
        />

        <Route
          path="notices"
          element={<Notices />}
        />

        <Route
          path="reminders"
          element={<Reminders />}
        />
      </Route>

      {/* Student dashboard */}
      <Route
        path="/student"
        element={
          <Protected role="student">
            <StudentHome />
          </Protected>
        }
      />

      {/* Default and unknown routes */}
      <Route path="/" element={<Home />} />
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
