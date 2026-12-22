import { createNativeStackNavigator } from '@react-navigation/native-stack';
import BreedDetailScreen from '../screens/BreedDetailScreen';
import ExplorerScreen from '../screens/ExplorerScreen';
import { useTheme } from '../theme';
import type { RootStackParamList } from '../types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { colors } = useTheme();
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="Explorer" component={ExplorerScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="BreedDetail"
        component={BreedDetailScreen}
        options={({ route }) => ({ title: route.params.name })}
      />
    </Stack.Navigator>
  );
}
