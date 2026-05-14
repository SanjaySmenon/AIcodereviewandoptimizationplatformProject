import { Link, useNavigate } from "react-router-dom";

function Navbar() {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("token");

    alert("Logged out successfully");

    navigate("/login");
  };

  const token = localStorage.getItem("token");

  return (
    <nav
      style={{
        display: "flex",
        justifyContent: "space-between",
        padding: "10px",
        background: "#2563eb",
        color: "white",
      }}
    >
      <h2>AI Code Review</h2>

      <div>
        <Link to="/" style={{ marginRight: "15px", color: "white" }}>
          Home
        </Link>
        <Link to="/admin-login" style={{ marginRight: "15px", color: "white" }}>
          Admin
        </Link>

        {!token && (
          <>
            <Link to="/login" style={{ marginRight: "15px", color: "white" }}>
              Login
            </Link>
            <Link
              to="/register"
              style={{ marginRight: "15px", color: "white" }}
            >
              Register
            </Link>
          </>
        )}

        {token && (
          <>
            <Link to="/review" style={{ marginRight: "15px", color: "white" }}>
              Review
            </Link>
            <button
              onClick={handleLogout}
              style={{
                background: "white",
                color: "#2563eb",
                border: "none",
                padding: "6px 10px",
                cursor: "pointer",
              }}
            >
              Logout
            </button>
          </>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
