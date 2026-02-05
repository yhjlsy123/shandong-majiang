const path = require('path');
const fs = require('fs');

const SCRIPT_DIR = path.dirname(path.resolve(__filename));
const BASE_DIR = SCRIPT_DIR;
const FRONTEND_DIR = (BASE_DIR + '/frontend/public').replace(/\\/g, '/');

console.log('SCRIPT_DIR:', SCRIPT_DIR);
console.log('BASE_DIR:', BASE_DIR);
console.log('FRONTEND_DIR:', FRONTEND_DIR);

const filePath = FRONTEND_DIR + '/mahjong.html';
console.log('filePath:', filePath);
console.log('exists:', fs.existsSync(filePath));

// 测试readFile
fs.readFile(filePath, (err, content) => {
    if (err) {
        console.log('readFile error:', err.code);
    } else {
        console.log('readFile success, size:', content.length);
    }
});
