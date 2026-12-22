package net.buildermod.villager.registry;

import com.google.common.collect.ImmutableSet;
import net.fabricmc.fabric.api.object.builder.v1.world.poi.PointOfInterestHelper;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.registry.RegistryKey;
import net.minecraft.registry.RegistryKeys;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.village.VillagerProfession;
import net.minecraft.world.poi.PointOfInterestType;
import net.buildermod.villager.BuilderVillagerMod;

public final class ModProfessions {
    public static final RegistryKey<PointOfInterestType> BUILDER_POI_KEY =
        RegistryKey.of(RegistryKeys.POINT_OF_INTEREST_TYPE, BuilderVillagerMod.id("builder_poi"));
    public static final RegistryKey<PointOfInterestType> LEADER_POI_KEY =
        RegistryKey.of(RegistryKeys.POINT_OF_INTEREST_TYPE, BuilderVillagerMod.id("leader_poi"));

    public static PointOfInterestType BUILDER_POI;
    public static PointOfInterestType LEADER_POI;

    public static final RegistryKey<VillagerProfession> BUILDER_KEY =
        RegistryKey.of(RegistryKeys.VILLAGER_PROFESSION, BuilderVillagerMod.id("builder"));
    public static final RegistryKey<VillagerProfession> LEADER_KEY =
        RegistryKey.of(RegistryKeys.VILLAGER_PROFESSION, BuilderVillagerMod.id("leader"));

    public static VillagerProfession BUILDER;
    public static VillagerProfession LEADER;

    public static void register() {
        // Max claimants = 1, search radius = 48 (vanilla workstation convention)
        BUILDER_POI = PointOfInterestHelper.register(
            BuilderVillagerMod.id("builder_poi"),
            1, 48,
            ModBlocks.BUILDERS_WORKBENCH
        );
        LEADER_POI = PointOfInterestHelper.register(
            BuilderVillagerMod.id("leader_poi"),
            1, 48,
            ModBlocks.FOREMANS_DESK
        );

        BUILDER = Registry.register(
            Registries.VILLAGER_PROFESSION,
            BUILDER_KEY,
            new VillagerProfession(
                Text.translatable("entity.minecraft.villager.builder_villager.builder"),
                entry -> entry.matchesKey(BUILDER_POI_KEY),
                entry -> entry.matchesKey(BUILDER_POI_KEY),
                ImmutableSet.of(),
                ImmutableSet.of(),
                SoundEvents.ENTITY_VILLAGER_WORK_TOOLSMITH
            )
        );

        LEADER = Registry.register(
            Registries.VILLAGER_PROFESSION,
            LEADER_KEY,
            new VillagerProfession(
                Text.translatable("entity.minecraft.villager.builder_villager.leader"),
                entry -> entry.matchesKey(LEADER_POI_KEY),
                entry -> entry.matchesKey(LEADER_POI_KEY),
                ImmutableSet.of(),
                ImmutableSet.of(),
                SoundEvents.ENTITY_VILLAGER_WORK_CARTOGRAPHER
            )
        );
    }
}
