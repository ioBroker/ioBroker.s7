const assert = require('node:assert');
const { resolveEnumId } = require('../build/lib/tools');

const room = (id, name) => ({ _id: id, type: 'enum', common: { name, members: [] }, native: {} });

const rooms = {};
[
    room('enum.rooms.HV_Heizung', 'Heizungsraum'),
    room('enum.rooms.living_room', { en: 'Living room', de: 'Wohnzimmer' }),
    room('enum.rooms.first_floor', 'First floor'),
    room('enum.rooms.first_floor.bath', 'Bathroom 1'),
    room('enum.rooms.first_floor.storage', 'Storage'),
    room('enum.rooms.second_floor.storage', { en: 'Storage', de: 'Lager' }),
    room('enum.rooms.first_floor.office', 'Office 1'),
    room('enum.rooms.second_floor.office', 'Office 2'),
].forEach(obj => (rooms[obj._id] = obj));

describe('Test resolveEnumId', () => {
    it('must keep the full ID', () => {
        assert.strictEqual(resolveEnumId(rooms, 'rooms', 'enum.rooms.HV_Heizung'), 'enum.rooms.HV_Heizung');
    });

    it('must resolve the ID without prefix', () => {
        assert.strictEqual(resolveEnumId(rooms, 'rooms', 'HV_Heizung'), 'enum.rooms.HV_Heizung');
        assert.strictEqual(resolveEnumId(rooms, 'rooms', ' HV_Heizung '), 'enum.rooms.HV_Heizung');
    });

    it('must resolve the name as string', () => {
        assert.strictEqual(resolveEnumId(rooms, 'rooms', 'Heizungsraum'), 'enum.rooms.HV_Heizung');
    });

    it('must resolve the translated name in every language', () => {
        assert.strictEqual(resolveEnumId(rooms, 'rooms', 'Living room'), 'enum.rooms.living_room');
        assert.strictEqual(resolveEnumId(rooms, 'rooms', 'Wohnzimmer'), 'enum.rooms.living_room');
    });

    it('must resolve nested rooms', () => {
        assert.strictEqual(resolveEnumId(rooms, 'rooms', 'first_floor.bath'), 'enum.rooms.first_floor.bath');
        assert.strictEqual(resolveEnumId(rooms, 'rooms', 'bath'), 'enum.rooms.first_floor.bath');
    });

    it('must return null for unknown rooms', () => {
        assert.strictEqual(resolveEnumId(rooms, 'rooms', 'Garage'), null);
        assert.strictEqual(resolveEnumId(rooms, 'rooms', 'enum.rooms.garage'), null);
        assert.strictEqual(resolveEnumId({}, 'rooms', 'HV_Heizung'), null);
    });

    it('must return null for ambiguous rooms', () => {
        // same name
        assert.strictEqual(resolveEnumId(rooms, 'rooms', 'Storage'), null);
        // same last part of the ID
        assert.strictEqual(resolveEnumId(rooms, 'rooms', 'office'), null);
    });

    it('must return an empty string for empty values', () => {
        assert.strictEqual(resolveEnumId(rooms, 'rooms', ''), '');
        assert.strictEqual(resolveEnumId(rooms, 'rooms', '  '), '');
        assert.strictEqual(resolveEnumId(rooms, 'rooms', undefined), '');
    });
});
