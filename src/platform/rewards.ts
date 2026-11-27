export interface RewardProvider {
  available(): boolean;
  showDoubleOffline(): Promise<boolean>;
}

/** Implementacao padrao (sem anuncios no V1). */
export const rewardProvider: RewardProvider = {
  available: () => false,
  showDoubleOffline: async () => false,
};
