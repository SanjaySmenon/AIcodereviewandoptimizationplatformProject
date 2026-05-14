import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAdminDashboard } from "../services/api";

const formatMs = (ms) => {
  const seconds = Math.floor((ms || 0) / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${minutes}m ${remainingSeconds}s`;
};

function AdminDashboard() {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await getAdminDashboard();

      setDashboard(response.data);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        requestError.message ||
        "Failed to load admin dashboard.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const adminToken = localStorage.getItem("adminToken");

    if (!adminToken) {
      navigate("/admin-login");
      return;
    }

    loadDashboard();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("adminToken");
    navigate("/admin-login");
  };

  const backendOk = dashboard?.service?.backend?.ok;
  const aiOk = dashboard?.service?.ai?.ok;

  return (
    <div className="admin-dashboard-page">
      <header className="admin-dashboard-header">
        <div>
          <p className="eyebrow">Admin Dashboard</p>
          <h2>System Monitor</h2>
        </div>
        <div className="admin-actions">
          <button type="button" onClick={loadDashboard} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          <button type="button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {error ? <p className="error-text">{error}</p> : null}

      <section className="admin-metric-grid">
        <article className={`service-gauge ${backendOk ? "online" : "offline"}`}>
          <span className="gauge-dot" />
          <p>Backend Service</p>
          <strong>{backendOk ? "Running" : "Down"}</strong>
          <small>Uptime: {dashboard?.service?.backend?.uptimeText || "-"}</small>
        </article>

        <article className={`service-gauge ${aiOk ? "online" : "offline"}`}>
          <span className="gauge-dot" />
          <p>AI Service</p>
          <strong>{aiOk ? "Running" : "Down"}</strong>
          <small>{dashboard?.service?.ai?.message || "Checking..."}</small>
        </article>

        <article className="admin-stat-card">
          <p>Total Users</p>
          <strong>{dashboard?.stats?.userCount ?? "-"}</strong>
        </article>

        <article className="admin-stat-card">
          <p>Total Reviews</p>
          <strong>{dashboard?.stats?.totalReviews ?? "-"}</strong>
        </article>
      </section>

      <section className="admin-table-card">
        <h3>User Usage</h3>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Reviews</th>
                <th>Usage Time</th>
                <th>Last Used</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {(dashboard?.users || []).map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td>{user.reviewCount}</td>
                  <td>{formatMs(user.totalDurationMs)}</td>
                  <td>
                    {user.lastUsedAt
                      ? new Date(user.lastUsedAt).toLocaleString()
                      : "Never"}
                  </td>
                  <td>{new Date(user.joinedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default AdminDashboard;
