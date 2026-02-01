/**
 * 山东麻将 - 页面功能验证
 */

const http = require('http');
const fs = require('fs');

const BASE_URL = 'http://localhost:3003';

function getPage(path) {
    return new Promise((resolve, reject) => {
        http.get(`${BASE_URL}${path}`, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ path, status: res.statusCode, content: data }));
        }).on('error', reject);
    });
}

function checkElements(content, selectors, pageName) {
    const found = [];
    const missing = [];

    selectors.forEach(selector => {
        // 简单正则匹配，不依赖DOM解析
        const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const patterns = [
            new RegExp(`id=["']${escaped}["']`, 'i'),
            new RegExp(`name=["']${escaped}["']`, 'i'),
            new RegExp(`class=["'][^"']*${escaped}[^"']*["']`, 'i'),
            new RegExp(`onclick=["']?${escaped}`, 'i'),
            new RegExp(`href=["']?${escaped}`, 'i'),
            new RegExp(`${escaped}`, 'i')
        ];

        const exists = patterns.some(p => p.test(content));
        if (exists) {
            found.push(selector);
        } else {
            missing.push(selector);
        }
    });

    return { pageName, found, missing };
}

async function verifyPages() {
    console.log('='.repeat(70));
    console.log('🀄 山东麻将 - 页面功能验证');
    console.log('='.repeat(70));

    const pages = [
        {
            path: '/login',
            name: '登录页',
            elements: ['loginForm', 'username', 'password', 'login-btn', 'switch-to-register']
        },
        {
            path: '/register',
            name: '注册页',
            elements: ['registerForm', 'username', 'phone', 'email', 'password', 'register-btn']
        },
        {
            path: '/game',
            name: '游戏大厅',
            elements: ['create-room-btn', 'quick-start-btn', 'rooms-list', 'user-info', 'level-badge']
        },
        {
            path: '/game-room',
            name: '游戏房间',
            elements: ['bottomHand', 'playBtn', 'holdBtn', 'passBtn', 'startBtn', 'chatBox', 'helpBtn']
        },
        {
            path: '/recharge',
            name: '充值页',
            elements: ['coin-packages', 'payment-methods', 'recharge-btn', 'user-coins']
        }
    ];

    console.log('\n📄 页面加载测试:\n');

    for (const page of pages) {
        try {
            const result = await getPage(page.path);
            const verified = checkElements(result.content, page.elements, page.name);

            console.log(`📌 ${page.name} (${result.path}):`);
            if (result.status === 200) {
                console.log(`   ✅ 页面加载成功 (${result.content.length} bytes)`);
            } else {
                console.log(`   ❌ 页面加载失败: ${result.status}`);
            }

            if (verified.found.length > 0) {
                console.log(`   ✅ 找到元素: ${verified.found.join(', ')}`);
            }
            if (verified.missing.length > 0) {
                console.log(`   ⚠️ 未找到: ${verified.missing.join(', ')}`);
            }
            console.log('');

        } catch (e) {
            console.log(`❌ ${page.name}: ${e.message}\n`);
        }
    }

    console.log('='.repeat(70));
    console.log('🎯 页面验证完成');
    console.log('='.repeat(70));
}

async function testAPI() {
    console.log('\n🌐 API功能测试:\n');

    // 测试健康检查
    const health = await new Promise(resolve => {
        http.get(`${BASE_URL}/api/health`, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(data) }));
        }).on('error', e => resolve({ error: e.message }));
    });

    if (health.data?.success) {
        console.log('✅ 健康检查: 正常');
        console.log(`   - 在线用户: ${health.data.onlineUsers}`);
        console.log(`   - 数据库: ${health.data.database}`);
        console.log(`   - 时间戳: ${health.data.timestamp}`);
    }

    // 测试房间列表
    const rooms = await new Promise(resolve => {
        http.get(`${BASE_URL}/api/rooms`, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(data) }));
        }).on('error', e => resolve({ error: e.message }));
    });

    if (rooms.data?.success) {
        console.log('\n✅ 房间列表: 正常');
        rooms.data.data.forEach(room => {
            console.log(`   - ${room.name}: ${room.players}/${room.maxPlayers}人 状态:${room.status}`);
        });
    }

    // 测试用户注册
    const registerData = JSON.stringify({
        username: 'testuser_' + Date.now(),
        email: 'test@test.com',
        phone: '13800138000',
        password: 'test123456'
    });

    const register = await new Promise(resolve => {
        const req = http.request(`${BASE_URL}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(data) }));
        });
        req.write(registerData);
        req.end();
    });

    console.log(`\n${register.data?.success ? '✅' : '❌'} 用户注册: ${register.data?.message || register.status}`);

    // 测试用户登录（使用刚注册的用户）
    if (register.data?.success) {
        const loginData = JSON.stringify({
            username: JSON.parse(registerData).username,
            password: JSON.parse(registerData).password
        });

        const login = await new Promise(resolve => {
            const req = http.request(`${BASE_URL}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            }, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(data) }));
            });
            req.write(loginData);
            req.end();
        });

        console.log(`${login.data?.success ? '✅' : '❌'} 用户登录: ${login.data?.message || login.status}`);

        if (login.data?.success) {
            console.log(`   - 用户: ${login.data.data.user.username}`);
            console.log(`   - 金币: ${login.data.data.user.coins}`);
            console.log(`   - 分数: ${login.data.data.user.score}`);
        }
    }

    console.log('\n' + '='.repeat(70));
    console.log('🎯 API测试完成');
    console.log('='.repeat(70));
}

async function main() {
    await verifyPages();
    await testAPI();
}

main().catch(console.error);
