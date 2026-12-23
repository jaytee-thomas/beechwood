'use client';
// Presentational emergency button — renders the red alert button and calls onTrigger on tap; all location, countdown, and alert logic lives in the parent.

import { useState } from 'react';

interface EmergencyButtonProps {
  onTrigger: () => void;
  disabled?: boolean;
}

export default function EmergencyButton({ onTrigger, disabled = false }: EmergencyButtonProps) {
  const [isPressed, setIsPressed] = useState(false);

  const handleTouchStart = () => {
    if (!disabled) {
      setIsPressed(true);
    }
  };

  const handleTouchEnd = () => {
    setIsPressed(false);
  };

  const handleClick = () => {
    if (!disabled) {
      onTrigger();
    }
  };

  return (
    <div className="flex flex-col items-center py-8">
      <div className="relative">
        {/* Pulsing glow rings (only when active) */}
        {!disabled && (
          <>
            <div className="absolute inset-0 rounded-full bg-red-500 opacity-20 animate-ping" 
                 style={{ animationDuration: '2s' }} />
            <div className="absolute inset-0 rounded-full bg-red-400 opacity-10 animate-ping" 
                 style={{ animationDuration: '2s', animationDelay: '0.5s' }} />
          </>
        )}
        
        {/* Main button */}
        <button
          onClick={handleClick}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          disabled={disabled}
          className={`
            relative w-64 h-64 rounded-full
            font-bold text-xl
            transform transition-all duration-150
            no-select
            ${disabled 
              ? 'bg-gradient-to-br from-gray-300 to-gray-400 cursor-not-allowed shadow-lg' 
              : `bg-gradient-to-br from-red-500 via-red-600 to-red-700 
                 hover:from-red-600 hover:via-red-700 hover:to-red-800
                 active:scale-95 cursor-pointer
                 shadow-2xl hover:shadow-red-500/50`
            }
            ${isPressed ? 'scale-95' : 'scale-100'}
          `}
          style={{
            boxShadow: disabled 
              ? '0 10px 40px rgba(0, 0, 0, 0.2)' 
              : '0 20px 60px rgba(239, 68, 68, 0.4), 0 0 80px rgba(239, 68, 68, 0.2)',
          }}
        >
          <div className="flex flex-col items-center justify-center h-full text-white">
            <div className="text-6xl mb-3 drop-shadow-lg">🚨</div>
            <div className="text-2xl font-extrabold tracking-tight drop-shadow-md">EMERGENCY</div>
            <div className="text-sm font-semibold opacity-90 mt-2 drop-shadow-sm">
              {disabled ? 'ALERT ACTIVE' : 'TAP TO ALERT'}
            </div>
          </div>
          
          {/* Inner glow */}
          {!disabled && (
            <div className="absolute inset-4 rounded-full bg-gradient-to-b from-white/20 to-transparent pointer-events-none" />
          )}
        </button>
      </div>
      
      <p className="text-center text-gray-700 text-base font-medium mt-8 max-w-sm leading-relaxed">
        {disabled 
          ? '🔴 Emergency session is currently active' 
          : 'Tap the button to instantly alert your emergency contacts with your location'
        }
      </p>
    </div>
  );
}
