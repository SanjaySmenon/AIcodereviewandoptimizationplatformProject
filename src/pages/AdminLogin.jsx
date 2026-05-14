import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { adminLogin } from "../services/api";

function AdminLogin() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setError("");
      const response = await adminLogin(username, password);

      localStorage.setItem("adminToken", response.data.token);
      navigate("/admin");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        requestError.message ||
        "Admin login failed.",
      );
    }
  };

  return (
    <>
      <Navbar />

      <div className="admin-login-page">
        <form className="admin-login-card" onSubmit={handleSubmit}>
          <p className="eyebrow">Admin Access</p>
          <h2>Monitor AI Code Review</h2>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {error ? <p className="error-text">{error}</p> : null}
          <button type="submit">Login as Admin</button>
        </form>
      </div>
    </>
  );
}

export default AdminLogin;
