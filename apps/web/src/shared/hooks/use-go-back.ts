import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';

// Goes back to the page that opened this one. React Router gives the first page of a visit
// the key "default": nothing in the app is before it, so the fallback replaces it.
export const useGoBack = (fallback: string): (() => void) => {
  const navigate = useNavigate();
  const { key } = useLocation();
  const shown = useRef(false);

  useLayoutEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  return () => {
    // A save can end after the page was left, when going back would leave one more page.
    if (shown.current) {
      void (key === 'default' ? navigate(fallback, { replace: true }) : navigate(-1));
    }
  };
};
