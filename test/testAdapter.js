/* jshint -W097 */
/* jshint strict:false */
/* jslint node: true */
const assert = require('node:assert');
const setup = require('@iobroker/legacy-testing');

let objects = null;
let states = null;
let onStateChanged = null;
// const onObjectChanged = null;
let sendToID = 1;
const Server = require('./lib/s7Server.js');
let server;
/** false if the S7 server could not bind the ISO-TSAP port 102 */
let serverStarted = false;

const adapterShortName = setup.adapterName.substring(setup.adapterName.indexOf('.') + 1);
const runningMode = require('../io-package.json').common.mode;
const TEST_ROOM_ID = 'enum.rooms.s7_test_room';

function checkConnectionOfAdapter(cb, counter) {
    counter ||= counter || 0;
    console.log(`Try check #${counter}`);
    if (counter > 30) {
        cb?.('Cannot check connection');
        return;
    }

    states.getState(`system.adapter.${adapterShortName}.0.alive`, (err, state) => {
        if (err) console.error(err);
        if (state && state.val) {
            cb?.();
        } else {
            setTimeout(() => checkConnectionOfAdapter(cb, counter + 1), 1000);
        }
    });
}

function checkValueOfState(id, value, cb, counter) {
    counter ||= 0;
    if (counter > 20) {
        cb?.('Cannot check value Of State ' + id);
        return;
    }

    states.getState(id, function (err, state) {
        if (err) console.error(err);
        if (value === null && !state) {
            cb?.();
        } else if (state && (value === undefined || state.val === value)) {
            cb?.();
        } else {
            setTimeout(() => {
                checkValueOfState(id, value, cb, counter + 1);
            }, 500);
        }
    });
}

function checkMemberOfEnum(enumId, id, cb, counter) {
    counter ||= 0;
    if (counter > 20) {
        cb(`${id} is not a member of ${enumId}`);
        return;
    }

    objects.getObject(enumId, (err, obj) => {
        if (err) console.error(err);
        if (obj?.common?.members?.includes(id)) {
            cb(null, obj);
        } else {
            setTimeout(() => checkMemberOfEnum(enumId, id, cb, counter + 1), 500);
        }
    });
}

function sendTo(target, command, message, callback) {
    onStateChanged = (id, state) => {
        if (id === 'messagebox.system.adapter.test.0') {
            callback(state.message);
        }
    };

    states.pushMessage(`system.adapter.${target}`, {
        command: command,
        message: message,
        from: 'system.adapter.test.0',
        callback: {
            message: message,
            id: sendToID++,
            ack: false,
            time: new Date().getTime(),
        },
    });
}

describe(`Test ${adapterShortName} adapter`, function () {
    before(`Test ${adapterShortName} adapter: Start js-controller`, function (_done) {
        this.timeout(600000); // because of first install from npm

        setup.setupController(async () => {
            const config = await setup.getAdapterConfig();
            // enable adapter
            config.common.enabled = true;
            config.common.loglevel = 'debug';
            config.native.params = {
                ip: '127.0.0.1',
                rack: '0',
                slot: '2',
                localTSAP: null,
                remoteTSAP: null,
                round: '2',
                poll: '1000',
                recon: '60000',
                pulsetime: '1000',
            };
            config.native.dbs = [
                {
                    Address: 'DB1 10',
                    Name: '',
                    Description: '',
                    Type: 'WORD',
                    Length: '',
                    Unit: '',
                    Role: 'value',
                    Room: '',
                    poll: true,
                    RW: false,
                    WP: false,
                },
                {
                    Address: 'DB1 12',
                    Name: '',
                    Description: '',
                    Type: 'WORD',
                    Length: '',
                    Unit: '',
                    Role: '',
                    Room: 'Test room', // name instead of ID, as stored by older TSV imports
                    poll: true,
                    RW: false,
                    WP: false,
                },
                {
                    Address: 'DB1 14.0',
                    Name: '',
                    Description: '',
                    Type: 'BOOL',
                    Length: '',
                    Unit: '',
                    Role: 'state',
                    Room: '',
                    poll: true,
                    RW: false,
                    WP: false,
                },
                {
                    Address: 'DB1 14.1',
                    Name: '',
                    Description: '',
                    Type: 'BOOL',
                    Length: '',
                    Unit: '',
                    Role: '',
                    Room: '',
                    poll: true,
                    RW: false,
                    WP: false,
                },
            ];

            //config.native.dbtype   = 'sqlite';

            await setup.setAdapterConfig(config.common, config.native);
            let bindIp = '127.0.0.1';
            if (/^darwin/.test(process.platform)) {
                bindIp = '0.0.0.0';
            }
            server = new Server();
            serverStarted = server.start(bindIp);
            if (!serverStarted) {
                console.warn(
                    'Cannot start the S7 server: it listens on the ISO-TSAP port 102 and binding a port below 1024 requires root rights. All tests, which require a connection, will be skipped.',
                );
            }

            setup.startController(
                true,
                (/* id, obj */) => {},
                (id, state) => onStateChanged && onStateChanged(id, state),
                (_objects, _states) => {
                    objects = _objects;
                    states = _states;
                    // The adapter process was just forked and reads the enums only after it is connected to the DB
                    objects.setObject(
                        TEST_ROOM_ID,
                        {
                            type: 'enum',
                            common: {
                                name: { en: 'Test room', de: 'Testraum' },
                                members: [`${adapterShortName}.0.DBs.DB1.10`],
                            },
                            native: {},
                        },
                        err => _done(err || undefined),
                    );
                },
            );
        });
    });

    it(`Test ${adapterShortName} instance object: it must exists`, function (done) {
        objects.getObject(`system.adapter.${adapterShortName}.0`, (err, obj) => {
            assert.strictEqual(err, null);
            assert.ok(obj && typeof obj === 'object' && !Array.isArray(obj), 'obj must be an object');
            done();
        });
    });

    it(`Test ${adapterShortName} adapter: Check if adapter started`, function (done) {
        this.timeout(60000);
        checkConnectionOfAdapter(res => {
            res && console.log(res);
            if (runningMode === 'daemon') {
                assert.notStrictEqual(res, 'Cannot check connection');
            } else {
                //??
            }
            setTimeout(done, 2000);
        });
    });

    it(`Test ${adapterShortName} adapter: Sync rooms`, function (done) {
        this.timeout(15000);
        // DB1 12 is configured with the name of the room and must be added
        checkMemberOfEnum(TEST_ROOM_ID, `${adapterShortName}.0.DBs.DB1.12`, (err, obj) => {
            assert.ok(!err, err);
            // DB1 10 has no room in the configuration and is processed before DB1 12: its assignment must be kept
            assert.ok(obj.common.members.includes(`${adapterShortName}.0.DBs.DB1.10`), 'Existing room was removed');
            done();
        });
    });

    it(`Test ${adapterShortName} adapter: Read words`, function (done) {
        this.timeout(15000);
        // The S7 server runs on TCP 102 and Linux/macOS require root rights for ports < 1024
        if (!serverStarted) {
            console.log('S7 server is not running => skip the test');
            this.skip();
            return;
        }

        // The values are the offsets of the DB, which the test server fills with `db1[i] = i`
        const expectedValues = [
            [`${adapterShortName}.0.DBs.DB1.10`, 0x0a0b],
            [`${adapterShortName}.0.DBs.DB1.12`, 0x0c0d],
            [`${adapterShortName}.0.DBs.DB1.14_0`, false],
            [`${adapterShortName}.0.DBs.DB1.14_1`, true],
        ];

        const checkNext = i => {
            if (i >= expectedValues.length) {
                done();
                return;
            }
            const [id, value] = expectedValues[i];
            checkValueOfState(id, value, err => {
                assert.ok(!err, `${id} must be "${value}": ${err}`);
                checkNext(i + 1);
            });
        };

        checkNext(0);
    });

    /**/

    /*
    PUT YOUR OWN TESTS HERE USING
    it('Testname', function ( done) {
        ...
    });

    You can also use "sendTo" method to send messages to the started adapter
*/

    after(`Test ${adapterShortName} adapter: Stop js-controller`, function (done) {
        this.timeout(10000);
        server && server.stop();
        server = null;
        setup.stopController(normalTerminated => {
            console.log(`Adapter normal terminated: ${normalTerminated}`);
            done();
        });
    });
});
