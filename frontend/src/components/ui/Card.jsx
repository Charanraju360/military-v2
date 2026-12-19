import React from "react";

export default function Card({ children, className = "", onClick, hover = false }) {
  return (
    <div
      onClick={onClick}
      className={`panel p-4 transition-colors sm:p-5 ${
        hover ? "cursor-pointer hover:border-accent" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}
