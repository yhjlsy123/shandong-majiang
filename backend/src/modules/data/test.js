/**
 * 数据查询模块测试脚本
 * 测试游戏记录、排行榜、系统统计功能
 */

const path = require('path');
const fs = require('fs');

// 获取脚本所在目录
const scriptDir = path.dirname(process.argv[1]);
const projectRoot = path.resolve(scriptDir, '..', '..', '..', '..');

// 确保数据库存在
const DB_PATH = path.join(projectRoot, 'database', 'shandong-majiang.db');

console.log('='.repeat(60));
console.log('🧪 shandong-majiang 数据查询模块测试');
console.log('='.repeat(60));
console.log();

console.log('脚本目录:', scriptDir);
console.log('项目根目录:', projectRoot);
console.log('数据库路径:', DB_PATH);
console.log('数据库存在:', fs.existsSync(DB_PATH));
console.log();

// 检查数据库
if (!fs.existsSync(DB_PATH)) {
    console.log('❌ 数据库文件不存在:', DB_PATH);
    console.log('请先运行数据库迁移脚本创建表结构');
    process.exit(1);
}

console.log('✅ 数据库文件存在:', DB_PATH);
console.log();

// 导入数据服务
const dataService = require('./service');

async function runTests() {
    let passed = 0;
    let failed = 0;

    // 测试1: 获取系统统计
    console.log('测试1: 获取系统统计');
    try {
        const stats = dataService.getSystemStats();
        if (stats.success && stats.data) {
            console.log('✅ 系统统计获取成功');
            console.log('   用户总数:', stats.data.users.total);
            console.log('   今日活跃:', stats.data.users.activeToday);
            console.log('   游戏总数:', stats.data.games.total);
            passed++;
        } else {
            console.log('❌ 系统统计返回格式错误');
            failed++;
        }
    } catch (error) {
        console.log('❌ 系统统计失败:', error.message);
        failed++;
    }
    console.log();

    // 测试2: 获取财富排行榜
    console.log('测试2: 获取财富排行榜');
    try {
        const leaderboard = dataService.getWealthLeaderboard(10);
        if (leaderboard.success && Array.isArray(leaderboard.data)) {
            console.log('✅ 财富排行榜获取成功');
            console.log('   前10名用户数:', leaderboard.data.length);
            if (leaderboard.data.length > 0) {
                console.log('   第一名:', leaderboard.data[0].username, '- 金币:', leaderboard.data[0].balance);
            }
            passed++;
        } else {
            console.log('❌ 财富排行榜返回格式错误');
            failed++;
        }
    } catch (error) {
        console.log('❌ 财富排行榜失败:', error.message);
        failed++;
    }
    console.log();

    // 测试3: 获取胜率排行榜
    console.log('测试3: 获取胜率排行榜');
    try {
        const leaderboard = dataService.getWinRateLeaderboard(null, 10);
        if (leaderboard.success && Array.isArray(leaderboard.data)) {
            console.log('✅ 胜率排行榜获取成功');
            console.log('   前10名用户数:', leaderboard.data.length);
            passed++;
        } else {
            console.log('❌ 胜率排行榜返回格式错误');
            failed++;
        }
    } catch (error) {
        console.log('❌ 胜率排行榜失败:', error.message);
        failed++;
    }
    console.log();

    // 测试4: 获取场次排行榜
    console.log('测试4: 获取场次排行榜');
    try {
        const leaderboard = dataService.getGamesPlayedLeaderboard(null, 10);
        if (leaderboard.success && Array.isArray(leaderboard.data)) {
            console.log('✅ 场次排行榜获取成功');
            console.log('   前10名用户数:', leaderboard.data.length);
            passed++;
        } else {
            console.log('❌ 场次排行榜返回格式错误');
            failed++;
        }
    } catch (error) {
        console.log('❌ 场次排行榜失败:', error.message);
        failed++;
    }
    console.log();

    // 测试5: 获取连胜排行榜
    console.log('测试5: 获取连胜排行榜');
    try {
        const leaderboard = dataService.getStreakLeaderboard(10);
        if (leaderboard.success && Array.isArray(leaderboard.data)) {
            console.log('✅ 连胜排行榜获取成功');
            console.log('   前10名用户数:', leaderboard.data.length);
            passed++;
        } else {
            console.log('❌ 连胜排行榜返回格式错误');
            failed++;
        }
    } catch (error) {
        console.log('❌ 连胜排行榜失败:', error.message);
        failed++;
    }
    console.log();

    // 测试6: 获取综合排行榜
    console.log('测试6: 获取综合排行榜');
    try {
        const leaderboard = dataService.getComprehensiveLeaderboard(10);
        if (leaderboard.success && Array.isArray(leaderboard.data)) {
            console.log('✅ 综合排行榜获取成功');
            console.log('   前10名用户数:', leaderboard.data.length);
            passed++;
        } else {
            console.log('❌ 综合排行榜返回格式错误');
            failed++;
        }
    } catch (error) {
        console.log('❌ 综合排行榜失败:', error.message);
        failed++;
    }
    console.log();

    // 测试7: 获取用户排名
    console.log('测试7: 获取用户排名');
    try {
        // 假设user_001存在
        const rank = dataService.getUserRank('user_001');
        if (rank.success && rank.data) {
            console.log('✅ 用户排名获取成功');
            console.log('   财富排名:', rank.data.wealthRank);
            console.log('   总场次:', rank.data.totalGames);
            console.log('   胜场:', rank.data.winCount);
            passed++;
        } else {
            console.log('❌ 用户排名返回格式错误');
            failed++;
        }
    } catch (error) {
        console.log('❌ 用户排名失败:', error.message);
        failed++;
    }
    console.log();

    // 测试8: 保存和查询游戏记录
    console.log('测试8: 保存和查询游戏记录');
    try {
        // 保存一条游戏记录
        const saveResult = dataService.saveGameRecord(
            'user_001',
            'gouji',
            'room_test_001',
            2500,
            true,
            1,
            { duration: '15:30', finalCards: ['王', '王', '5'] }
        );
        
        if (!saveResult.success) {
            throw new Error('保存游戏记录失败');
        }
        
        // 查询游戏记录
        const records = dataService.getUserGameRecords('user_001', { limit: 5 });
        if (records.success && records.data && records.data.records) {
            console.log('✅ 游戏记录保存和查询成功');
            console.log('   最近5条记录数:', records.data.records.length);
            if (records.data.records.length > 0) {
                console.log('   最新记录:', records.data.records[0].gameType, '- 得分:', records.data.records[0].score, '- 胜利:', records.data.records[0].win);
            }
            passed++;
        } else {
            console.log('❌ 游戏记录查询返回格式错误');
            failed++;
        }
    } catch (error) {
        console.log('❌ 游戏记录测试失败:', error.message);
        failed++;
    }
    console.log();

    // 测试9: 获取用户游戏统计
    console.log('测试9: 获取用户游戏统计');
    try {
        const stats = dataService.getUserGameStats('user_001');
        if (stats.success && stats.data) {
            console.log('✅ 用户游戏统计获取成功');
            console.log('   总游戏数:', stats.data.totalGames);
            console.log('   胜场数:', stats.data.winCount);
            console.log('   胜率:', stats.data.winRate, '%');
            console.log('   总得分:', stats.data.totalScore);
            passed++;
        } else {
            console.log('❌ 用户游戏统计返回格式错误');
            failed++;
        }
    } catch (error) {
        console.log('❌ 用户游戏统计失败:', error.message);
        failed++;
    }
    console.log();

    // ==================== 测试结果汇总 ====================
    console.log('='.repeat(60));
    console.log('📊 测试结果汇总');
    console.log('='.repeat(60));
    console.log(`✅ 通过: ${passed}`);
    console.log(`❌ 失败: ${failed}`);
    console.log(`📈 通过率: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
    console.log();

    if (failed > 0) {
        console.log('⚠️  有测试失败，请检查上述错误信息');
        process.exit(1);
    } else {
        console.log('🎉 所有测试通过!');
        process.exit(0);
    }
}

// 运行测试
runTests().catch(error => {
    console.error('测试执行失败:', error);
    process.exit(1);
});
