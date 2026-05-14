import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";

function Home() {
  const navigate = useNavigate();

  return (
    <>
      <Navbar />

      <div style={{ textAlign: "center", marginTop: "80px" }}>
        <h1>AI Powered Code Review Platform</h1>

        <p>
          Submit your code and receive intelligent feedback and optimized code
          suggestions powered by AI.
        </p>

        <button
          onClick={() => navigate("/login")}
          style={{
            padding: "12px 25px",
            background: "#2563eb",
            color: "white",
            border: "none",
            marginTop: "20px",
            cursor: "pointer",
          }}
        >
          Get Started
        </button>
      </div>
    </>
  );
}

export default Home;
