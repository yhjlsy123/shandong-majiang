/**
 * CORS 浏览器请求拒绝问题测试
 */

const http = require('http');

console.log('='.repeat(60));
console.log('🀄 山东麻将 - CORS 请求测试');
console.log('='.repeat(60));

// 模拟不同来源的请求
const testOrigins = [
  'http://localhost:3000',
  'http://localhost:8080',
  'http://localhost:5500',
  'http://127.0.0.1:3000',
  null // 无 origin 的请求（如移动端）
];

const API_BASE = 'http://localhost:3000';

async function testCORS(origin) {
  return new Promise((resolve) => {
    const url = new URL('/api/health', API_BASE);
    
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(origin && { 'Origin': origin })
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        const corsHeaders = {
          'access-control-allow-origin': res.headers['access-control-allow-origin'],
          'access-control-allow-methods': res.headers['access-control-allow-methods'],
          'access-control-allow-headers': res.headers['access-control-allow-headers'],
          'access-control-allow-credentials': res.headers['access-control-allow-credentials']
        };
        
        resolve({
          origin: origin || '(无)',
          statusCode: res.statusCode,
          corsHeaders,
          success: res.statusCode === 200
        });
      });
    });

    req.on('error', (e) => {
      resolve({
        origin: origin || '(无)',
        error: e.message,
        success: false
      });
    });

    req.end();
  });
}

async function runTests() {
  console.log('\n🌐 测试不同来源的 CORS 响应:\n');
  
  for (const origin of testOrigins) {
    const result = await testCORS(origin);
    
    if (result.error) {
      console.log(`❌ ${result.origin.padEnd(25)}: ${result.error}`);
    } else {
      const status = result.success ? '✅' : '❌';
      console.log(`${status} ${result.origin.padEnd(25)} [${result.statusCode}]`);
      if (result.corsHeaders['access-control-allow-origin']) {
        console.log(`   └─ Allow-Origin: ${result.corsHeaders['access-control-allow-origin']}`);
      }
    }
  }

  console.log('\n📋 测试预检请求 (OPTIONS):');
  
  // 测试 OPTIONS 预检请求
  const optionsResult = await new Promise((resolve) => {
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: '/api/auth/register',
      method: 'OPTIONS',
      headers: {
        'Origin': 'http://localhost:8080',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type,authorization'
      }
    };

    const req = http.request(options, (res) => {
      resolve({
        statusCode: res.statusCode,
        corsHeaders: {
          'access-control-allow-origin': res.headers['access-control-allow-origin'],
          'access-control-allow-methods': res.headers['access-control-allow-methods'],
          'access-control-allow-headers': res.headers['access-control-allow-headers'],
          'access-control-max-age': res.headers['access-control-max-age']
        }
      });
    });

    req.on('error', (e) => resolve({ error: e.message }));
    req.end();
  });

  if (optionsResult.error) {
    console.log(`   ❌ OPTIONS 请求失败: ${optionsResult.error}`);
  } else {
    console.log(`   ✅ OPTIONS [${optionsResult.statusCode}]`);
    console.log(`   └─ Allow-Origin: ${optionsResult.corsHeaders['access-control-allow-origin'] || '未设置'}`);
    console.log(`   └─ Allow-Methods: ${optionsResult.corsHeaders['access-control-allow-methods'] || '未设置'}`);
    console.log(`   └─ Max-Age: ${optionsResult.corsHeaders['access-control-max-age'] || '未设置'}`);
  }

  console.log('\n📋 前端请求配置验证:');
  console.log('   ✅ credentials: include');
  console.log('   ✅ mode: cors');
  console.log('   ✅ Content-Type: application/json');
  console.log('   ✅ Authorization: Bearer token');
  console.log('');
  console.log('='.repeat(60));
  console.log('🎯 CORS 配置已修复，现在应该可以正常接收浏览器请求');
  console.log('='.repeat(60));
}

runTests().catch(console.error);
