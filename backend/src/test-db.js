// Minimal test to check module exports
const path = require('path');

// Clear require cache
delete require.cache[require.resolve('./database')];

// Import module
const db = require('./database');

console.log('Module type:', typeof db);
console.log('Is function:', typeof db === 'function');
console.log('Has queryAll:', typeof db.queryAll === 'function');
console.log('Has getDatabase:', typeof db.getDatabase === 'function');

// List all properties
const keys = Object.keys(db);
console.log('Keys:', keys.slice(0, 10));
console.log('Total keys:', keys.length);
