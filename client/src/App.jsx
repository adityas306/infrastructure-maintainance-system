import React, { useEffect, useState } from "react";
import {
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate
} from "react-router-dom";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Assets from "./pages/Assets";
import ReportFault from "./pages/ReportFault";
import QRAsset from "./pages/QRAsset";
import Tickets from "./pages/Tickets";
import MapPage from "./pages/MapPage";
import ForgotPassword from "./pages/ForgotPassword";
import ManageUsers from "./pages/ManageUsers";

import NotificationBell from "./components/NotificationBell";
import Notifications from "./pages/Notifications";

import "./nav.css";

function Layout({ user, setUser }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [dark, setDark] = useState(
    localStorage.getItem("theme") === "dark"
  );

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    navigate("/login");
  }

  const isAdmin = user.role === "admin";
  const isUser = user.role === "user";

  const navigation = [
    { name: "Dashboard", path: "/", icon: "▦", show: true, end: true },
    { name: "Assets", path: "/assets", icon: "▣", show: true },
    { name: "Report Fault", path: "/report", icon: "＋", show: isUser || isAdmin },
    { name: "Tickets", path: "/tickets", icon: "▤", show: true },
    { name: "Map View", path: "/map", icon: "⌖", show: true },
    { name: "People", path: "/manage-users", icon: "♙", show: isAdmin }
  ];

  return (
    <div className={`dashboard-layout ${collapsed ? "sidebar-collapsed" : ""}`}>

      {mobileOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* SIDEBAR */}

      <aside className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}>

        <div className="sidebar-brand">
          <div className="brand-icon">◆</div>

          {!collapsed && (
            <div className="brand-text">
              Infra<span>Care</span>
              <small>INFRASTRUCTURE MANAGEMENT</small>
            </div>
          )}

          <button
            className="mobile-close"
            onClick={() => setMobileOpen(false)}
          >
            ×
          </button>
        </div>

        <div className="sidebar-section">
          {!collapsed && <p className="section-label">MAIN MENU</p>}

          <div className="sidebar-links">
            {navigation.filter(item => item.show).map(item => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                title={collapsed ? item.name : ""}
                className="sidebar-link"
              >
                <span className="sidebar-icon">{item.icon}</span>
                {!collapsed && <span>{item.name}</span>}
              </NavLink>
            ))}
          </div>
        </div>

        <div className="sidebar-bottom">

          <div className="sidebar-user">
            <div className="sidebar-avatar">
              {user.name?.charAt(0).toUpperCase()}
            </div>

            {!collapsed && (
              <div className="sidebar-user-info">
                <strong>{user.name}</strong>
                <small>{user.role}</small>
              </div>
            )}
          </div>

          <button
            className="sidebar-logout"
            onClick={logout}
            title="Logout"
          >
            <span>↪</span>
            {!collapsed && "Logout"}
          </button>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <div className="main-area">

        {/* TOP HEADER */}

        <header className="top-header">

          <div className="header-left">

            <button
              className="sidebar-toggle desktop-toggle"
              onClick={() => setCollapsed(!collapsed)}
              title="Toggle sidebar"
            >
              ☰
            </button>

            <button
              className="sidebar-toggle mobile-toggle"
              onClick={() => setMobileOpen(true)}
            >
              ☰
            </button>

            <div className="page-heading">
              <h2>Workspace</h2>
              <p>Manage your infrastructure efficiently</p>
            </div>

          </div>

          <div className="header-right">

            {user.organization && (
              <div className="header-organization">
                <span>🏢</span>
                <div>
                  <strong>{user.organization.name}</strong>
                  <small>Organization</small>
                </div>
              </div>
            )}

            <button
              className="header-theme"
              onClick={() => setDark(v => !v)}
              title="Toggle theme"
            >
              {dark ? "☀️" : "🌙"}
            </button>

            {/* NOTIFICATION BELL */}

            <NotificationBell />

            {/* PROFILE */}

            <div className="header-profile">
              <div className="profile-avatar">
                {user.name?.charAt(0).toUpperCase()}
              </div>

              <div className="profile-details">
                <strong>{user.name}</strong>
                <small>{user.role}</small>
              </div>
            </div>

            <button
              className="header-logout"
              onClick={logout}
              title="Logout"
            >
              ↪
            </button>

          </div>

        </header>

        {/* PAGE CONTENT */}

        <main className="workspace-content">
          <Routes>

            <Route path="/" element={<Dashboard />} />

            <Route path="/assets" element={<Assets user={user} />} />

            <Route path="/report" element={<ReportFault />} />

            <Route path="/tickets" element={<Tickets user={user} />} />

            <Route path="/map" element={<MapPage />} />

            <Route path="/notifications" element={<Notifications />} />

            <Route path="/qr/:value" element={<QRAsset />} />

            {isAdmin && (
              <Route
                path="/manage-users"
                element={<ManageUsers />}
              />
            )}

            <Route path="*" element={<Navigate to="/" replace />} />

          </Routes>
        </main>

      </div>

    </div>
  );
}

function Protected({ user, children }) {
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function PublicOnly({ user, children }) {
  if (user) return <Navigate to="/" replace />;
  return children;
}

export default function App() {

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user")) || null;
    } catch {
      return null;
    }
  });

  return (
    <Routes>

      <Route
        path="/login"
        element={
          <PublicOnly user={user}>
            <Login role="user" setUser={setUser} />
          </PublicOnly>
        }
      />

      <Route
        path="/login/admin"
        element={
          <PublicOnly user={user}>
            <Login role="admin" setUser={setUser} />
          </PublicOnly>
        }
      />

      <Route
        path="/login/technician"
        element={
          <PublicOnly user={user}>
            <Login role="technician" setUser={setUser} />
          </PublicOnly>
        }
      />

      <Route
        path="/login/user"
        element={
          <PublicOnly user={user}>
            <Login role="user" setUser={setUser} />
          </PublicOnly>
        }
      />

      <Route
        path="/register"
        element={
          <PublicOnly user={user}>
            <Register type="user" setUser={setUser} />
          </PublicOnly>
        }
      />

      <Route
        path="/register/organization"
        element={
          <PublicOnly user={user}>
            <Register type="organization" setUser={setUser} />
          </PublicOnly>
        }
      />

      <Route
        path="/register/user"
        element={
          <PublicOnly user={user}>
            <Register type="user" setUser={setUser} />
          </PublicOnly>
        }
      />

      <Route
        path="/register/technician"
        element={
          <PublicOnly user={user}>
            <Register type="technician" setUser={setUser} />
          </PublicOnly>
        }
      />

      <Route
        path="/forgot-password"
        element={<ForgotPassword />}
      />

      <Route
        path="/*"
        element={
          <Protected user={user}>
            <Layout user={user} setUser={setUser} />
          </Protected>
        }
      />

    </Routes>
  );
}