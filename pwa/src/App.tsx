import { NavigationProvider, useNavigation } from './app/navigation';
import type { Route } from './app/routes';
import { SettingsProvider } from './app/settings';
import { HomeScreen, SettingsScreen, SimplePrayerScreen, SimplePrayersScreen, SpecialPrayersScreen } from './screens/menus';
import { NinthFlowScreen, NinthHomeScreen } from './screens/ninth';
import { RosaryFlowScreen, RosaryHomeScreen } from './screens/rosary';
import { PwaPrompts } from './ui/PwaPrompts';

function CurrentScreen() {
  const { route } = useNavigation();
  return renderRoute(route);
}

function renderRoute(route: Route) {
  switch (route.name) {
    case 'home':
      return <HomeScreen />;
    case 'settings':
      return <SettingsScreen />;
    case 'specialPrayers':
      return <SpecialPrayersScreen />;
    case 'simplePrayers':
      return <SimplePrayersScreen />;
    case 'prayer':
      return <SimplePrayerScreen id={route.id} />;
    case 'rosaryHome':
      return <RosaryHomeScreen />;
    case 'rosary':
      return <RosaryFlowScreen state={route.state} />;
    case 'ninthHome':
      return <NinthHomeScreen />;
    case 'ninth':
      return <NinthFlowScreen state={route.state} />;
  }
}

export function App({ initial }: { initial?: Route }) {
  return (
    <SettingsProvider>
      <NavigationProvider initial={initial}>
        <CurrentScreen />
        <PwaPrompts />
        {import.meta.env.VITE_CHANNEL === 'staging' && (
          <div className="channel-badge" aria-hidden="true">
            STAGING
          </div>
        )}
      </NavigationProvider>
    </SettingsProvider>
  );
}
