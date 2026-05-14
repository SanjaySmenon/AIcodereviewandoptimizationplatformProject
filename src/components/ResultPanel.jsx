import React from "react";

const ResultPanel = ({ review, optimized }) => {
  return (
    <div className="result-container">
      <h2>AI Code Review</h2>
      <div className="review-box">{review || "No review yet"}</div>

      <h2>Optimized Code</h2>
      <pre className="optimized-box">
        {optimized || "No optimized code yet"}
      </pre>
    </div>
  );
};

export default ResultPanel;
