package net.buildermod.villager.blueprint;

public enum BlueprintTier {
    SMALL(1),
    MEDIUM(3),
    LARGE(6);

    private final int recommendedWorkers;

    BlueprintTier(int recommendedWorkers) {
        this.recommendedWorkers = recommendedWorkers;
    }

    public int getRecommendedWorkers() {
        return recommendedWorkers;
    }
}
