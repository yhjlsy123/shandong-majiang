/**
 * 山东麻将 - 功能测试脚本
 */

const http = require('http');

const BASE_URL = 'http://localhost:3003';

async function testPage(path, name) {
    return new Promise((resolve) => {
        http.get(`${BASE_URL}${path}`, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                const passed = res.statusCode === 200 && data.length > 0;
                console.log(`${passed ? '✅' : '❌'} ${name}: ${res.statusCode} (${data.length} bytes)`);
                resolve(passed);
            });
        }).on('error', (e) => {
            console.log(`❌ ${name}: ${e.message}`);
            resolve(false);
        });
    });
}

async function testAPI(path, name, method = 'GET') {
    return new Promise((resolve) => {
        const url = new URL(path, BASE_URL);
        const options = {
            hostname: url.hostname,
            port: url.port,
            path: url.pathname,
            method: method,
            headers: { 'Content-Type': 'application/json' }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                const passed = res.statusCode === 200;
                const json = data.substring(0, 200);
                console.log(`${passed ? '✅' : '❌'} ${name}: ${res.statusCode} - ${json}`);
                resolve(passed);
            });
        });

        req.on('error', (e) => {
            console.log(`❌ ${name}: ${e.message}`);
            resolve(false);
        });

        if (method === 'POST') {
            req.write(JSON.stringify({ username: 'test', password: 'test123' }));
        }
        req.end();
    });
}

async function runTests() {
    console.log('='.repeat(60));
    console.log('🀄 山东麻将 - 功能测试');
    console.log('='.repeat(60));

    console.log('\n📄 页面测试:');
    await testPage('/', '首页');
    await testPage('/login', '登录页');
    await testPage('/register', '注册页');
    await testPage('/game', '游戏大厅');
    await testPage('/game-room', '游戏房间');
    await testPage('/recharge', '充值页');

    console.log('\n🌐 API测试:');
    await testAPI('/api/health', '健康检查');
    await testAPI('/api/rooms', '获取房间列表');
    await testAPI('/api/games', '获取游戏列表');
    await testAPI('/api/auth/login', '用户登录', 'POST');
    await testAPI('/api/auth/register', '用户注册', 'POST');

    console.log('\n' + '='.repeat(60));
    console.log('🎯 测试完成');
    console.log('='.repeat(60));
}

runTests();
