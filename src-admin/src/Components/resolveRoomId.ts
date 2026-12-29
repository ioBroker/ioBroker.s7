/**
 * Find the ID of the room by its full ID, ID without `enum.rooms.`, name (in any language) or last part of the ID.
 * The adapter uses the same rules in `resolveEnumId` (src/lib/tools.ts)
 *
 * @param rooms all known rooms
 * @param value the configured or imported value
 * @returns full ID, empty string if the value is empty or null if the room is unknown or ambiguous
 */
export function resolveRoomId(rooms: Record<string, ioBroker.EnumObject>, value: string | undefined): string | null {
    const room = (value || '').trim();
    if (!room) {
        return '';
    }

    const rules: ((obj: ioBroker.EnumObject) => boolean)[] = [
        obj => obj._id === room,
        obj => obj._id === `enum.rooms.${room}`,
        obj => {
            const name = obj.common?.name;
            return name && typeof name === 'object' ? Object.values(name).includes(room) : name === room;
        },
        obj => obj._id.split('.').pop() === room,
    ];

    const list = Object.values(rooms).filter(obj => obj?._id);
    for (const rule of rules) {
        const found = list.filter(rule);
        if (found.length) {
            return found.length === 1 ? found[0]._id : null;
        }
    }

    return null;
}
