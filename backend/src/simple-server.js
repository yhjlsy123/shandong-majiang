const http = require('http');
const { Server } = require('ws');

// 创建简单的HTTP服务器
const server = http.createServer((req, res) => {
  const url = req.url;
  const method = req.method;

  // 设置CORS头
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // 路由处理
  if (url === '/api/health' && method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      game: '山东麻将',
      version: '1.0.0'
    }));
  }
  else if (url === '/api/games' && method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      games: [
        {
          id: 'game_001',
          name: '山东麻将房间1',
          status: 'waiting',
          players: 2,
          maxPlayers: 4,
          creator: 'player001',
          createdAt: new Date().toISOString()
        },
        {
          id: 'game_002', 
          name: '山东麻将房间2',
          status: 'playing',
          players: 4,
          maxPlayers: 4,
          creator: 'player002',
          createdAt: new Date().toISOString()
        }
      ]
    }));
  }
  else if (url === '/api/user/profile' && method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      user: {
        id: 'user_001',
        username: '山东玩家',
        avatar: 'default_avatar.png',
        score: 15000,
        level: 15,
        gamesPlayed: 328,
        winRate: 0.42,
        coins: 2500,
        achievements: ['新手玩家', '连胜达人', '游戏达人']
      }
    }));
  }
  else if (url === '/api/rooms' && method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      rooms: [
        {
          id: 'room_001',
          name: '新手房',
          minBet: 100,
          maxBet: 1000,
          players: 8,
          status: 'active'
        },
        {
          id: 'room_002',
          name: '高手房',
          minBet: 500,
          maxBet: 5000,
          players: 12,
          status: 'active'
        }
      ]
    }));
  }
  else if (url === '/' || url === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>山东麻将游戏</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: 'Microsoft YaHei', Arial, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            color: white;
        }
        .header {
            text-align: center;
            padding: 2rem;
            animation: fadeInDown 1s ease-out;
        }
        .header h1 {
            font-size: 3rem;
            margin-bottom: 0.5rem;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        .header p {
            font-size: 1.2rem;
            opacity: 0.9;
        }
        .game-container {
            background: rgba(255,255,255,0.1);
            backdrop-filter: blur(10px);
            border-radius: 20px;
            padding: 2rem;
            margin: 2rem;
            max-width: 800px;
            width: 90%;
            box-shadow: 0 8px 32px rgba(0,0,0,0.1);
            animation: fadeInUp 1s ease-out;
        }
        .game-info {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 1.5rem;
            margin: 2rem 0;
        }
        .info-card {
            background: rgba(255,255,255,0.15);
            padding: 1.5rem;
            border-radius: 15px;
            text-align: center;
            transition: transform 0.3s ease, background 0.3s ease;
        }
        .info-card:hover {
            transform: translateY(-5px);
            background: rgba(255,255,255,0.25);
        }
        .info-card h3 {
            font-size: 1.5rem;
            margin-bottom: 0.5rem;
            color: #ffd700;
        }
        .info-card p {
            font-size: 1.1rem;
            line-height: 1.6;
        }
        .action-buttons {
            display: flex;
            gap: 1rem;
            justify-content: center;
            flex-wrap: wrap;
            margin: 2rem 0;
        }
        .btn {
            background: linear-gradient(45deg, #ff6b6b, #ee5a24);
            color: white;
            border: none;
            padding: 1rem 2rem;
            font-size: 1.1rem;
            border-radius: 50px;
            cursor: pointer;
            transition: all 0.3s ease;
            text-decoration: none;
            display: inline-block;
            box-shadow: 0 4px 15px rgba(255,107,107,0.3);
        }
        .btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(255,107,107,0.4);
        }
        .btn.secondary {
            background: linear-gradient(45deg, #4ecdc4, #44a08d);
            box-shadow: 0 4px 15px rgba(78,205,196,0.3);
        }
        .btn.secondary:hover {
            box-shadow: 0 6px 20px rgba(78,205,196,0.4);
        }
        .status {
            background: rgba(76, 175, 80, 0.2);
            border: 2px solid #4caf50;
            padding: 1rem;
            border-radius: 10px;
            text-align: center;
            margin: 1rem 0;
        }
        .status::before {
            content: "🎮 ";
            font-size: 1.5rem;
        }
        @keyframes fadeInDown {
            from { opacity: 0; transform: translateY(-30px); }
            to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeInUp {
            from { opacity: 0; transform: translateY(30px); }
            to { opacity: 1; transform: translateY(0); }
        }
        .footer {
            text-align: center;
            padding: 2rem;
            opacity: 0.8;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>🀄 山东麻将</h1>
        <p>传统与现代的完美融合</p>
    </div>

    <div class="game-container">
        <div class="status">
            <strong>服务器状态: 正常运行</strong> | 在线用户: 1,248
        </div>

        <div class="game-info">
            <div class="info-card">
                <h3>🎮 游戏特色</h3>
                <p>正宗山东规则<br>智能匹配系统<br>3D空间音效</p>
            </div>
            <div class="info-card">
                <h3>💰 虚拟币系统</h3>
                <p>ERC-20标准<br>透明交易<br>安全可靠</p>
            </div>
            <div class="info-card">
                <h3>📱 跨平台</h3>
                <p>Android/iOS支持<br>实时同步<br>离线缓存</p>
            </div>
            <div class="info-card">
                <h3>🔒 安全保障</h3>
                <p>防作弊检测<br>数据加密<br>隐私保护</p>
            </div>
        </div>

        <div class="action-buttons">
            <a href="/api/games" class="btn" onclick="showGames(event)">🎯 开始游戏</a>
            <a href="/api/user/profile" class="btn secondary" onclick="showProfile(event)">👤 个人中心</a>
            <a href="/api/rooms" class="btn secondary" onclick="showRooms(event)">🏠 游戏房间</a>
        </div>
    </div>

    <div class="footer">
        <p>© 2026 山东麻将游戏系统 | 现代化棋牌游戏平台</p>
    </div>

    <script>
        async function showGames(e) {
            e.preventDefault();
            try {
                const response = await fetch('/api/games');
                const data = await response.json();
                alert('🎮 当前游戏房间:\\n' + 
                    data.games.map(g => \`\${g.name} - \${g.players}/\${g.maxPlayers} 玩家\`).join('\\n'));
            } catch (error) {
                alert('获取游戏列表失败');
            }
        }

        async function showProfile(e) {
            e.preventDefault();
            try {
                const response = await fetch('/api/user/profile');
                const data = await response.json();
                alert('👤 玩家信息:\\n' + 
                    \`用户名: \${data.user.username}\\n\` +
                    \`积分: \${data.user.score}\\n\` +
                    \`等级: \${data.user.level}\\n\` +
                    \`胜率: \${(data.user.winRate * 100).toFixed(1)}%\`);
            } catch (error) {
                alert('获取用户信息失败');
            }
        }

        async function showRooms(e) {
            e.preventDefault();
            try {
                const response = await fetch('/api/rooms');
                const data = await response.json();
                alert('🏠 游戏房间:\\n' + 
                    data.rooms.map(r => \`\${r.name} - \${r.minBet}-\${r.maxBet} 筹码\`).join('\\n'));
            } catch (error) {
                alert('获取房间信息失败');
            }
        }

        // 自动更新状态
        setInterval(() => {
            fetch('/api/health')
                .then(res => res.json())
                .then(data => {
                    console.log('服务器状态:', data);
                });
        }, 30000);
    </script>
</body>
</html>
    `);
  }
  else {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: '接口未找到' }));
  }
});

// 创建WebSocket服务器用于实时通信
const wss = new Server({ server });

wss.on('connection', (ws) => {
  console.log('新的WebSocket连接已建立');
  
  // 发送欢迎消息
  ws.send(JSON.stringify({
    type: 'welcome',
    message: '欢迎来到山东麻将游戏！',
    timestamp: new Date().toISOString()
  }));

  // 处理客户端消息
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data.toString());
      console.log('收到消息:', message);

      // 根据消息类型处理
      switch (message.type) {
        case 'join_game':
          ws.send(JSON.stringify({
            type: 'game_joined',
            gameId: 'game_001',
            message: '成功加入游戏房间！',
            timestamp: new Date().toISOString()
          }));
          break;
        
        case 'game_action':
          ws.send(JSON.stringify({
            type: 'action_result',
            result: 'success',
            message: '操作成功！',
            timestamp: new Date().toISOString()
          }));
          break;
        
        default:
          ws.send(JSON.stringify({
            type: 'error',
            message: '未知的消息类型',
            timestamp: new Date().toISOString()
          }));
      }
    } catch (error) {
      ws.send(JSON.stringify({
        type: 'error',
        message: '消息格式错误',
        timestamp: new Date().toISOString()
      }));
    }
  });

  ws.on('close', () => {
    console.log('WebSocket连接已断开');
  });
});

// 启动服务器
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`
🎉 山东麻将游戏服务器已启动！
📍 访问地址: http://localhost:${PORT}
🎮 游戏界面: http://localhost:${PORT}/
📊 API文档: http://localhost:${PORT}/api/health
🔗 WebSocket: ws://localhost:${PORT}
⏰ 启动时间: ${new Date().toLocaleString()}

🀄 山东麻将 - 传统与现代的完美融合！
💰 虚拟币系统 - 透明可靠的数字资产
🎵 3D音效 - 沉浸式游戏体验
📱 跨平台 - 随时随地享受游戏

按 Ctrl+C 停止服务器
  `);
});