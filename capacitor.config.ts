interface MudraCapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  server?: {
    androidScheme?: string;
    cleartext?: boolean;
  };
  plugins?: Record<string, unknown>;
}

const config: MudraCapacitorConfig = {
  appId: 'com.mudra.app',
  appName: 'Mudra',
  webDir: '.next',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#3730A3',
    },
  },
};

export default config;
