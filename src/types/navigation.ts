import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Explorer: undefined;
  /** `tab` opens the screen on that tab; Overview when left out. */
  BreedDetail: { breedId: string; name: string; tab?: 'overview' | 'traits' | 'gallery' };
};

export type ExplorerScreenProps = NativeStackScreenProps<RootStackParamList, 'Explorer'>;
export type BreedDetailScreenProps = NativeStackScreenProps<RootStackParamList, 'BreedDetail'>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
