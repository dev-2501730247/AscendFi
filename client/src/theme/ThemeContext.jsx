import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_THEME, isThemeId, THEME_STORAGE_KEY, THEMES } from './themes';

const ThemeContext = createContext(null);

const getInitialTheme = () => {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemeId(saved)) return saved;
  } catch (error) {
    // Storage can be unavailable in private browsing contexts.
  }

  const fromDocument = document.documentElement.dataset.theme;
  return isThemeId(fromDocument) ? fromDocument : DEFAULT_THEME;
};

export const ThemeProvider = ({ children }) => {
  const [theme, setThemeState] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    const meta = document.querySelector('meta[name="theme-color"]');
    const themeConfig = THEMES.find((item) => item.id === theme);
    if (meta && themeConfig) {
      meta.setAttribute('content', themeConfig.themeColor);
    }

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (error) {
      // Storage can be unavailable in private browsing contexts.
    }
  }, [theme]);

  const setTheme = useCallback((nextTheme) => {
    if (isThemeId(nextTheme)) {
      setThemeState(nextTheme);
    }
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, themes: THEMES }),
    [theme, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
};
