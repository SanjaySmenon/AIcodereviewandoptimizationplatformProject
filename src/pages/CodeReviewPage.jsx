import { useEffect, useState } from "react";
import {
  deleteReviewHistory,
  getReviewHistory,
  streamCodeReview,
} from "../services/api";
import Navbar from "../components/Navbar";
const loadingMessages = [
  "Checking bugs and edge cases...",
  "Optimizing structure and performance...",
  "Preparing the final review response...",
];

function CodeReviewPage() {
  const [code, setCode] = useState("");
  const [result, setResult] = useState("");
  const [reviews, setReviews] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [selectedReviewId, setSelectedReviewId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loadingStep, setLoadingStep] = useState(0);

  useEffect(() => {
    if (!loading) {
      setLoadingStep(0);
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setLoadingStep(
        (currentStep) => (currentStep + 1) % loadingMessages.length,
      );
    }, 1800);

    return () => window.clearInterval(intervalId);
  }, [loading]);

  useEffect(() => {
    loadReviewHistory();
  }, []);

  const loadReviewHistory = async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      setHistoryLoading(false);
      return;
    }

    try {
      setHistoryLoading(true);
      const response = await getReviewHistory();
      setReviews(response.data.reviews || []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Failed to load review history.",
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleReview = async () => {
    if (!code.trim() || loading) {
      return;
    }

    try {
      setLoading(true);
      setError("");
      setResult("");
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please log in before requesting a review.");
      }

      const response = await streamCodeReview(code);

      if (!response.ok || !response.body) {
        const message = await response.text();
        throw new Error(message || "Review failed. Please try again.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let streamedResult = "";

      while (true) {
        const { value, done } = await reader.read();

        if (done) {
          break;
        }

        const chunk = decoder.decode(value, { stream: true });

        streamedResult += chunk;
        setResult(streamedResult);
      }

      const finalChunk = decoder.decode();

      if (finalChunk) {
        streamedResult += finalChunk;
        setResult(streamedResult);
      }

      await loadReviewHistory();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.response?.data?.detail ||
          requestError.message ||
          "Review failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleHistorySelect = (review) => {
    setSelectedReviewId(review.id);
    setCode(review.code);
    setResult(review.result);
    setError("");
  };

  const handleDeleteHistory = async (reviewId) => {
    try {
      await deleteReviewHistory(reviewId);
      setReviews((currentReviews) =>
        currentReviews.filter((review) => review.id !== reviewId),
      );

      if (selectedReviewId === reviewId) {
        setSelectedReviewId("");
        setResult("");
      }
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Failed to delete review.",
      );
    }
  };

  const handleDownload = () => {
    if (!result) {
      return;
    }

    const selectedReview = reviews.find(
      (review) => review.id === selectedReviewId,
    );
    const fileTitle = selectedReview?.title || "ai-code-review";
    const safeFileTitle = fileTitle.replace(/[^a-z0-9-_]+/gi, "-").slice(0, 60);
    const blob = new Blob([result], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${safeFileTitle || "ai-code-review"}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="review-layout">
      <aside className="history-sidebar">
        <Navbar />
        <div className="history-sidebar-header">
          <h3>Review History</h3>
          <button
            type="button"
            className="history-refresh-btn"
            onClick={loadReviewHistory}
            disabled={historyLoading}
          >
            {historyLoading ? "Loading..." : "Refresh"}
          </button>
        </div>

        {reviews.length ? (
          <div className="history-list">
            {reviews.map((review) => (
              <div key={review.id} className="history-row">
                <button
                  type="button"
                  className={`history-item ${
                    selectedReviewId === review.id ? "active" : ""
                  }`}
                  onClick={() => handleHistorySelect(review)}
                >
                  <span className="history-title">{review.title}</span>
                  <span className="history-date">
                    {new Date(review.createdAt).toLocaleString()}
                  </span>
                </button>
                <button
                  type="button"
                  className="history-delete-btn"
                  onClick={() => handleDeleteHistory(review.id)}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="history-empty">
            {historyLoading ? "Loading reviews..." : "No saved reviews yet."}
          </p>
        )}
      </aside>

      <main className="container review-page">
        <h2>AI Code Review</h2>

        <textarea
          className="code-textarea"
          rows="12"
          cols="80"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />

        <button
          className="analyze-btn"
          onClick={handleReview}
          disabled={loading}
        >
          {loading ? "Reviewing..." : "Analyze Code"}
        </button>

        {loading ? (
          <div className="loading-card" role="status" aria-live="polite">
            <div className="loading-spinner" />
            <div>
              <strong>AI review in progress</strong>
              <p className="loading-text">{loadingMessages[loadingStep]}</p>
            </div>
          </div>
        ) : null}

        {error ? <p className="error-text">{error}</p> : null}

        <h3>Review & Optimized Code</h3>

        {result ? (
          <button
            type="button"
            className="download-btn"
            onClick={handleDownload}
          >
            Download output
          </button>
        ) : null}

        <pre className="review-output">
          {result || "Your AI review will appear here after submission."}
          {loading && result ? <span className="stream-cursor">|</span> : null}
        </pre>
      </main>
    </div>
  );
}

export default CodeReviewPage;
