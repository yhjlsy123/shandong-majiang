/**
 * 数据查询模块导出
 */

const dataService = require('./service');

module.exports = {
  // 游戏记录
  saveGameRecord: (userId, gameType, roomId, score, win, rank, details) => 
    dataService.saveGameRecord(userId, gameType, roomId, score, win, rank, details),
  
  getUserGameRecords: (userId, options) => 
    dataService.getUserGameRecords(userId, options),
  
  getUserGameStats: (userId, gameType) => 
    dataService.getUserGameStats(userId, gameType),
  
  // 排行榜
  getWealthLeaderboard: (limit) => 
    dataService.getWealthLeaderboard(limit),
  
  getWinRateLeaderboard: (gameType, limit) => 
    dataService.getWinRateLeaderboard(gameType, limit),
  
  getGamesPlayedLeaderboard: (gameType, limit) => 
    dataService.getGamesPlayedLeaderboard(gameType, limit),
  
  getStreakLeaderboard: (limit) => 
    dataService.getStreakLeaderboard(limit),
  
  getComprehensiveLeaderboard: (limit) => 
    dataService.getComprehensiveLeaderboard(limit),
  
  getUserRank: (userId) => 
    dataService.getUserRank(userId),
  
  // 系统统计
  getSystemStats: () => 
    dataService.getSystemStats()
};
