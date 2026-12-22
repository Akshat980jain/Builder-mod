package net.buildermod.villager.registry;

import com.google.common.collect.ImmutableSet;
import it.unimi.dsi.fastutil.ints.Int2ObjectMaps;
import net.fabricmc.fabric.api.object.builder.v1.world.poi.PoiHelper;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.entity.ai.village.poi.PoiType;
import net.minecraft.world.entity.npc.villager.VillagerProfession;
import net.buildermod.villager.BuilderVillagerMod;

public final class ModProfessions {
    public static final ResourceKey<PoiType> BUILDER_POI_KEY =
        ResourceKey.create(Registries.POINT_OF_INTEREST_TYPE, BuilderVillagerMod.id("builder_poi"));
    public static final ResourceKey<PoiType> LEADER_POI_KEY =
        ResourceKey.create(Registries.POINT_OF_INTEREST_TYPE, BuilderVillagerMod.id("leader_poi"));

    public static PoiType BUILDER_POI;
    public static PoiType LEADER_POI;

    public static final ResourceKey<VillagerProfession> BUILDER_KEY =
        ResourceKey.create(Registries.VILLAGER_PROFESSION, BuilderVillagerMod.id("builder"));
    public static final ResourceKey<VillagerProfession> LEADER_KEY =
        ResourceKey.create(Registries.VILLAGER_PROFESSION, BuilderVillagerMod.id("leader"));

    public static VillagerProfession BUILDER;
    public static VillagerProfession LEADER;

    public static void register() {
        // Max tickets = 1, validRange = 1 (vanilla workstation convention; AcquirePoi scans 48 blocks)
        BUILDER_POI = PoiHelper.register(
            BuilderVillagerMod.id("builder_poi"),
            1, 1,
            ModBlocks.BUILDERS_WORKBENCH
        );
        LEADER_POI = PoiHelper.register(
            BuilderVillagerMod.id("leader_poi"),
            1, 1,
            ModBlocks.FOREMANS_DESK
        );

        BUILDER = Registry.register(
            BuiltInRegistries.VILLAGER_PROFESSION,
            BUILDER_KEY,
            new VillagerProfession(
                Component.translatable("entity.minecraft.villager.builder_villager.builder"),
                holder -> holder.is(BUILDER_POI_KEY),
                holder -> holder.is(BUILDER_POI_KEY),
                ImmutableSet.of(),
                ImmutableSet.of(),
                SoundEvents.VILLAGER_WORK_TOOLSMITH,
                Int2ObjectMaps.emptyMap()
            )
        );

        LEADER = Registry.register(
            BuiltInRegistries.VILLAGER_PROFESSION,
            LEADER_KEY,
            new VillagerProfession(
                Component.translatable("entity.minecraft.villager.builder_villager.leader"),
                holder -> holder.is(LEADER_POI_KEY),
                holder -> holder.is(LEADER_POI_KEY),
                ImmutableSet.of(),
                ImmutableSet.of(),
                SoundEvents.VILLAGER_WORK_CARTOGRAPHER,
                Int2ObjectMaps.emptyMap()
            )
        );
    }
}
