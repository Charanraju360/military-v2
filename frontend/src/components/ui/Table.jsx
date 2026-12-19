import React from "react";

export default function Table({ children, className = "" }) {
  return (
    <div className="panel w-full overflow-x-auto">
      <table className={`w-full text-left text-sm text-ink ${className}`}>
        {children}
      </table>
    </div>
  );
}
