import React from "react";
import styles from "./SuggestionPanels.module.css";

interface SuggestionPanelsProps {
  onSuggestionClick: (suggestion: string) => void;
}

const suggestions = [
  "Show me waterfront properties.",
  "Find a home near a sailing club.",
  "What's available in Freshwater Bay?",
];

const SuggestionButton: React.FC<{ text: string; onClick: () => void }> = ({ text, onClick }) => (
  <button
    onClick={onClick}
    className="px-4 py-2 text-sm font-medium rounded-full text-white bg-white/10 border border-white/20 hover:bg-white/20 transition-colors duration-200 backdrop-blur-sm"
    aria-label={`Ask about ${text}`}
  >
    {text}
  </button>
);

export const SuggestionPanels: React.FC<SuggestionPanelsProps> = ({ onSuggestionClick }) => {
  return (
    <div className={`flex-shrink-0 px-4 pb-3 flex items-center justify-center gap-2 flex-wrap ${styles.fadeIn}`}>
      {suggestions.map((suggestion) => (
        <SuggestionButton
          key={suggestion}
          text={suggestion}
          onClick={() => onSuggestionClick(suggestion)}
        />
      ))}
    </div>
  );
};
