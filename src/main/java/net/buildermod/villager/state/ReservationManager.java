package net.buildermod.villager.state;

import net.minecraft.world.level.Level;
import net.minecraft.world.level.levelgen.structure.BoundingBox;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class ReservationManager {
    public record Reservation(UUID orderId, UUID ownerUuid, String ownerName, String blueprintName, BoundingBox box) {}

    private static final Map<String, Map<UUID, Reservation>> BY_WORLD = new ConcurrentHashMap<>();

    private static Map<UUID, Reservation> mapFor(Level level) {
        return BY_WORLD.computeIfAbsent(level.dimension().identifier().toString(), k -> new ConcurrentHashMap<>());
    }

    public static Optional<Reservation> findOverlap(Level level, BoundingBox candidate) {
        for (Reservation r : mapFor(level).values()) {
            if (r.box().intersects(candidate)) {
                return Optional.of(r);
            }
        }
        return Optional.empty();
    }

    public static void reserve(Level level, Reservation reservation) {
        mapFor(level).put(reservation.orderId(), reservation);
    }

    public static void releaseByOrder(Level level, UUID orderId) {
        mapFor(level).remove(orderId);
    }

    public static void releaseByOwner(Level level, UUID ownerUuid) {
        mapFor(level).values().removeIf(r -> r.ownerUuid().equals(ownerUuid));
    }

    public static void clearAll() {
        BY_WORLD.clear();
    }
}
