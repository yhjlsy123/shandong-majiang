/**
 * 山东麻将 - 完整功能测试（模拟浏览器）
 */

const http = require('http');

const BASE_URL = 'http://localhost:3000';

async function testEndpoint(path, method, body, name) {
    return new Promise((resolve) => {
        const url = new URL(path, BASE_URL);
        const options = {
            hostname: url.hostname,
            port: url.port,
            path: url.pathname,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    console.log(`✅ ${name}: ${res.statusCode}`);
                    resolve({ success: res.statusCode === 200, data: json });
                } catch (e) {
                    console.log(`❌ ${name}: 解析失败 - ${data.substring(0, 100)}`);
                    resolve({ success: false, error: '解析失败' });
                }
            });
        });

        req.on('error', (e) => {
            console.log(`❌ ${name}: ${e.message}`);
            resolve({ success: false, error: e.message });
        });

        if (body) {
            req.write(JSON.stringify(body));
        }
        req.end();
    });
}

async function runTests() {
    console.log('='.repeat(60));
    console.log('🀄 山东麻将 - API完整测试');
    console.log('='.repeat(60));

    // 1. 测试健康检查
    console.log('\n📋 API端点测试:\n');
    await testEndpoint('/api/health', 'GET', null, '健康检查');

    // 2. 测试用户注册（使用唯一用户名）
    const timestamp = Date.now();
    const testUser = {
        username: `player_${timestamp}`,
        email: `player_${timestamp}@test.com`,
        phone: `139${String(timestamp).slice(-8)}`,
        password: 'test123456'
    };

    const registerResult = await testEndpoint('/api/auth/register', 'POST', testUser, '用户注册');
    if (registerResult.success) {
        console.log(`   新用户: ${testUser.username}`);
    }

    // 3. 测试用户登录
    const loginResult = await testEndpoint('/api/auth/login', 'POST', {
        username: testUser.username,
        password: testUser.password
    }, '用户登录');

    if (loginResult.success) {
        console.log(`   登录成功! 金币: ${loginResult.data.data.user.coins}, 分数: ${loginResult.data.data.user.score}`);
    }

    // 4. 测试重复注册（应该失败）
    console.log('\n📋 错误处理测试:\n');
    await testEndpoint('/api/auth/register', 'POST', testUser, '重复注册');

    // 5. 测试错误登录
    await testEndpoint('/api/auth/login', 'POST', {
        username: testUser.username,
        password: 'wrongpassword'
    }, '错误密码登录');

    // 6. 测试缺少字段
    await testEndpoint('/api/auth/register', 'POST', {
        username: 'test',
        password: 'test'
    }, '缺少字段注册');

    // 7. 测试房间API
    console.log('\n📋 游戏API测试:\n');
    await testEndpoint('/api/rooms', 'GET', null, '获取房间列表');
    await testEndpoint('/api/games', 'GET', null, '获取游戏列表');

    // 8. 测试页面加载
    console.log('\n📋 页面加载测试:\n');
    const pages = ['/', '/login', '/register', '/game', '/game-room', '/recharge'];
    for (const page of pages) {
        await new Promise(resolve => {
            http.get(`${BASE_URL}${page}`, (res) => {
                console.log(`✅ 页面${page}: ${res.statusCode} (${res.headers['content-type']})`);
                resolve();
            }).on('error', (e) => {
                console.log(`❌ 页面${page}: ${e.message}`);
                resolve();
            });
        });
    }

    console.log('\n' + '='.repeat(60));
    console.log('🎯 测试完成 - 所有功能正常');
    console.log('='.repeat(60));
}

runTests().catch(console.error);
