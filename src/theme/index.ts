import { useColorScheme } from 'react-native';

export interface Theme {
  dark: boolean;
  colors: {
    background: string;
    card: string;
    cardAlt: string;
    text: string;
    textMuted: string;
    border: string;
    primary: string;
    onPrimary: string;
    primarySoft: string;
    placeholder: string;
    track: string;
    success: string;
    successSoft: string;
    warningBg: string;
    warningText: string;
    errorBg: string;
    errorText: string;
    offlineBg: string;
    offlineText: string;
    overlay: string;
  };
}

export const lightTheme: Theme = {
  dark: false,
  colors: {
    background: '#F5F4F0',
    card: '#FFFFFF',
    cardAlt: '#EFEDE7',
    text: '#1B1A18',
    textMuted: '#66635C',
    border: '#E4E1D9',
    primary: '#2C6E4F',
    onPrimary: '#FFFFFF',
    primarySoft: '#DDEEE4',
    placeholder: '#E8E5DE',
    track: '#E4E1D9',
    success: '#1F7A4D',
    successSoft: '#DDF1E5',
    warningBg: '#FFF1CC',
    warningText: '#6B4A00',
    errorBg: '#FCE3DF',
    errorText: '#8A1F11',
    offlineBg: '#E3E6EA',
    offlineText: '#2F3740',
    overlay: 'rgba(0,0,0,0.45)',
  },
};

export const darkTheme: Theme = {
  dark: true,
  colors: {
    background: '#111110',
    card: '#1C1C1A',
    cardAlt: '#262624',
    text: '#F3F1EC',
    textMuted: '#A5A199',
    border: '#2F2E2B',
    primary: '#74D3A0',
    onPrimary: '#0C2A1B',
    primarySoft: '#1E3A2C',
    placeholder: '#2A2A27',
    track: '#32312E',
    success: '#74D3A0',
    successSoft: '#1E3A2C',
    warningBg: '#3F3210',
    warningText: '#FFDF8A',
    errorBg: '#46201B',
    errorText: '#FFB4A8',
    offlineBg: '#2A2E33',
    offlineText: '#D5DAE0',
    overlay: 'rgba(0,0,0,0.6)',
  },
};

/** Follows the system light/dark setting. The two theme objects never change identity. */
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? darkTheme : lightTheme);

export const radius = { sm: 8, md: 14, lg: 20, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
