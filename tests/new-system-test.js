/**
 * 山东麻将 - 新系统完整测试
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
                    const passed = res.statusCode === 200;
                    console.log(`${passed ? '✅' : '❌'} ${name}: ${res.statusCode}`);
                    if (!passed) console.log(`   响应: ${data.substring(0, 200)}`);
                    resolve({ success: passed, data: json });
                } catch (e) {
                    console.log(`❌ ${name}: 解析失败`);
                    resolve({ success: false, error: '解析失败' });
                }
            });
        });

        req.on('error', (e) => {
            console.log(`❌ ${name}: ${e.message}`);
            resolve({ success: false, error: e.message });
        });

        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function testPage(path, name) {
    return new Promise((resolve) => {
        http.get(`${BASE_URL}${path}`, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                const passed = res.statusCode === 200 && data.length > 100;
                console.log(`${passed ? '✅' : '❌'} ${name}: ${res.statusCode} (${data.length} bytes)`);
                resolve(passed);
            });
        }).on('error', (e) => {
            console.log(`❌ ${name}: ${e.message}`);
            resolve(false);
        });
    });
}

async function runTests() {
    console.log('='.repeat(70));
    console.log('🀄 山东麻将 - 新系统完整测试');
    console.log('='.repeat(70));

    const timestamp = Date.now();
    const testPhone = '138' + String(timestamp).slice(-8);
    const testEmail = `test_${timestamp}@test.com`;
    const testNickname = `玩家_${timestamp}`;

    console.log('\n📄 页面测试:\n');
    await testPage('/', '首页');
    await testPage('/login', '登录页');
    await testPage('/register', '注册页');
    await testPage('/game', '游戏大厅');
    await testPage('/game-room', '游戏房间');
    await testPage('/recharge', '充值页');
    await testPage('/vip', 'VIP会员页');
    await testPage('/profile', '个人资料页');

    console.log('\n🌐 API测试:\n');
    await testEndpoint('/api/health', 'GET', null, '健康检查');

    // 测试新注册流程
    console.log('\n📋 用户系统测试:\n');

    // 1. 注册（手机号）
    const registerResult = await testEndpoint('/api/auth/register', 'POST', {
        account: testPhone,
        account_type: 'phone',
        nickname: testNickname,
        password: 'test123456'
    }, '手机号注册');

    // 2. 注册（邮箱）- 预期失败（账号已存在）
    await testEndpoint('/api/auth/register', 'POST', {
        account: testPhone,
        account_type: 'phone',
        nickname: 'test2',
        password: 'test123456'
    }, '重复注册（手机）');

    // 3. 登录
    const loginResult = await testEndpoint('/api/auth/login', 'POST', {
        account: testPhone,
        password: 'test123456'
    }, '用户登录');

    if (loginResult.success && loginResult.data?.data?.user) {
        const user = loginResult.data.data.user;
        console.log(`   登录成功: ${user.nickname} (${user.account_type}: ${user.account})`);
        console.log(`   VIP等级: ${user.vip_level}`);
        console.log(`   金币: ${user.coins}`);
    }

    // 4. 获取VIP套餐
    console.log('\n💎 VIP套餐测试:\n');
    const vipPlans = await testEndpoint('/api/vip/plans', 'GET', null, 'VIP套餐列表');
    if (vipPlans.success) {
        console.log(`   找到 ${vipPlans.data?.data?.length || 0} 个VIP套餐`);
    }

    // 5. 获取金币套餐
    const coinPackages = await testEndpoint('/api/coins/packages', 'GET', null, '金币套餐列表');
    if (coinPackages.success) {
        console.log(`   找到 ${coinPackages.data?.data?.length || 0} 个金币套餐`);
    }

    // 6. 创建订单
    if (loginResult.success) {
        const userId = loginResult.data.data.user.id;

        console.log('\n📦 订单功能测试:\n');
        const orderResult = await testEndpoint('/api/orders/create', 'POST', {
            userId: userId,
            product_type: 'vip',
            product_id: 'vip_month'
        }, '创建VIP订单');

        if (orderResult.success) {
            console.log(`   订单号: ${orderResult.data?.data?.orderId}`);
            console.log(`   金额: ¥${orderResult.data?.data?.amount / 100}`);

            // 7. 支付订单（模拟）
            await testEndpoint('/api/orders/pay', 'POST', {
                orderId: orderResult.data.data.orderId,
                pay_method: 'manual'
            }, '支付订单');
        }
    }

    // 8. 获取用户资料
    if (loginResult.success) {
        await testEndpoint(`/api/user/profile?userId=${loginResult.data.data.user.id}`, 'GET', null, '获取用户资料');
    }

    // 9. 创建私密房间（需要VIP）- 预期失败
    if (loginResult.success) {
        const userId = loginResult.data.data.user.id;
        const createRoomResult = await testEndpoint('/api/rooms/create', 'POST', {
            userId: userId,
            roomName: '测试房间',
            password: '123456'
        }, '创建私密房间');

        if (!createRoomResult.success) {
            console.log(`   预期失败: 普通用户无法创建私密房间`);
        }
    }

    // 10. 获取房间列表
    await testEndpoint('/api/rooms?includePrivate=true', 'GET', null, '房间列表');

    // 11. 排行榜
    await testEndpoint('/api/leaderboard', 'GET', null, '排行榜');

    // 12. 游戏列表
    await testEndpoint('/api/games', 'GET', null, '游戏列表');

    console.log('\n' + '='.repeat(70));
    console.log('🎯 新系统测试完成');
    console.log('='.repeat(70));
    console.log('\n📌 新功能总结:');
    console.log('   • 手机号/邮箱注册登录');
    console.log('   • 昵称系统');
    console.log('   • VIP会员等级 (normal/vip/svip)');
    console.log('   • VIP私密房间功能');
    console.log('   • 会员套餐购买');
    console.log('   • 金币充值');
    console.log('   • 订单管理系统');
    console.log('   • 个人资料修改（头像、昵称）');
    console.log('='.repeat(70));
}

runTests().catch(console.error);
