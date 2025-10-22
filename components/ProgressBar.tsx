import React from 'react';

interface ProgressBarProps {
  progress: number; // 0 to 1
  message?: string;
}

const ProgressBar: React.FC<ProgressBarProps> = ({ progress, message }) => {
  const percentage = Math.max(0, Math.min(100, Math.round(progress * 100)));

  if (progress === 0 && !message) {
    return null; // Don't render if no progress or message
  }

  return (
    <div
      className="w-full bg-gray-200 rounded-full h-4 mt-4 relative"
      role="progressbar" // Indicate to screen readers that this is a progress bar
      aria-valuenow={percentage} // Current value
      aria-valuemin={0} // Minimum value
      aria-valuemax={100} // Maximum value
      aria-label={message || "Loading progress"} // Label for screen readers
    >
      <div
        className="bg-primary h-4 rounded-full transition-all duration-300 ease-in-out"
        style={{ width: `${percentage}%` }}
      ></div>
      {message && (
        <div className="absolute top-0 left-0 right-0 bottom-0 flex items-center justify-center text-xs font-semibold text-gray-800">
          {message} {percentage > 0 && `(${percentage}%)`}
        </div>
      )}
    </div>
  );
};

export default ProgressBar;