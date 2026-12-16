const mongoose = require('mongoose');
const os = require('os');
const { MongoMemoryServer, MongoMemoryReplSet } = require('mongodb-memory-server');

let mongoServer;

const connect = async ({ replicaSet = false } = {}) => {
  mongoServer = replicaSet
    ? await MongoMemoryReplSet.create({ replSet: { count: 1 } })
    : await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri(), {
    // Jest's vm sandbox blocks the driver's dynamic import('os'),
    // which empties the handshake metadata and makes the server
    // reject the connection. Passing the adapter explicitly avoids it.
    runtimeAdapters: { os }
  });
};

const disconnect = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  await mongoServer.stop();
};

const clear = async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
};

module.exports = { connect, disconnect, clear };
