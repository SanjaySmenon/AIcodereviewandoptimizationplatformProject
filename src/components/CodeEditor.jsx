import React from "react";

const CodeEditor = ({ code, setCode }) => {
  return (
    <div className="editor-container">
      <h2>Enter Code</h2>

      <textarea
        value={code}
        onChange={(e) => setCode(e.target.value)}
        rows="15"
        placeholder="Paste your code here..."
        className="code-textarea"
      />
    </div>
  );
};

export default CodeEditor;
