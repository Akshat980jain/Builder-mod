package net.buildermod.villager.state;

import net.minecraft.util.math.BlockBox;
import net.minecraft.world.World;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class ReservationManager {
    public record Reservation(UUID orderId, UUID ownerUuid, String ownerName, String blueprintName, BlockBox box) {}

    private static final Map<String, Map<UUID, Reservation>> BY_WORLD = new ConcurrentHashMap<>();

    private static Map<UUID, Reservation> mapFor(World world) {
        return BY_WORLD.computeIfAbsent(world.getRegistryKey().getValue().toString(), k -> new ConcurrentHashMap<>());
    }

    public static Optional<Reservation> findOverlap(World world, BlockBox candidate) {
        for (Reservation r : mapFor(world).values()) {
            if (r.box().intersects(candidate)) {
                return Optional.of(r);
            }
        }
        return Optional.empty();
    }

    public static void reserve(World world, Reservation reservation) {
        mapFor(world).put(reservation.orderId(), reservation);
    }

    public static void releaseByOrder(World world, UUID orderId) {
        mapFor(world).remove(orderId);
    }

    public static void releaseByOwner(World world, UUID ownerUuid) {
        mapFor(world).values().removeIf(r -> r.ownerUuid().equals(ownerUuid));
    }

    public static void clearAll() {
        BY_WORLD.clear();
    }
}
