import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

interface ShortcutMap {
  [key: string]: string; // key combo → route path
}

const SHORTCUTS: ShortcutMap = {
  'F3': '/app/sales',
  'F4': '/app/contra',
  'F5': '/app/payment',
  'F6': '/app/receipt',
  'F7': '/app/journal',
  'F8': '/app/sales',
  'F9': '/app/purchase',
  'Ctrl+A': '/app/daybook',
};

export function useKeyboardShortcuts() {
  const navigate = useNavigate();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const key = [];
      if (e.ctrlKey) key.push('Ctrl');
      if (e.altKey) key.push('Alt');
      if (e.shiftKey) key.push('Shift');
      key.push(e.key);
      const combo = key.join('+');

      const route = SHORTCUTS[combo];
      if (route) {
        e.preventDefault();
        navigate(route);
      }

      // Escape → go back
      if (e.key === 'Escape') {
        e.preventDefault();
        window.history.back();
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [navigate]);
}
