/**
 * 文件上传服务
 * 处理头像上传等文件操作
 */

const fs = require('fs');
const path = require('path');
const db = require('../../database');

// 上传目录配置
const UPLOAD_DIR = path.join(__dirname, '..', '..', '..', 'frontend', 'public', 'uploads');
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

class UploadService {
    constructor() {
        this.ensureUploadDir();
        this.db = db.getDatabase();
    }

    /**
     * 确保上传目录存在
     */
    ensureUploadDir() {
        if (!fs.existsSync(UPLOAD_DIR)) {
            fs.mkdirSync(UPLOAD_DIR, { recursive: true });
            console.log('✅ 创建上传目录:', UPLOAD_DIR);
        }
    }

    /**
     * 解析 multipart/form-data 请求
     */
    parseMultipartForm(req) {
        return new Promise((resolve, reject) => {
            const contentType = req.headers['content-type'];
            if (!contentType || !contentType.includes('multipart/form-data')) {
                reject(new Error('请求必须是 multipart/form-data 格式'));
                return;
            }

            const boundary = contentType.split('boundary=')[1];
            if (!boundary) {
                reject(new Error('无效的 boundary'));
                return;
            }

            let body = '';
            req.on('data', chunk => body += chunk.toString('binary'));
            req.on('end', () => {
                try {
                    const parts = this.parseParts(body, boundary);
                    resolve(parts);
                } catch (error) {
                    reject(error);
                }
            });
            req.on('error', reject);
        });
    }

    /**
     * 解析表单部分
     */
    parseParts(body, boundary) {
        const parts = [];
        const boundaryBuffer = Buffer.from('--' + boundary);
        let start = body.indexOf('--' + boundary);
        
        while (start !== -1) {
            let end = body.indexOf('--' + boundary, start + boundaryBuffer.length);
            if (end === -1) break;
            
            const part = body.slice(start + boundaryBuffer.length + 2, end - 2);
            const parsed = this.parsePart(part);
            if (parsed) parts.push(parsed);
            
            start = end;
        }
        
        return parts;
    }

    /**
     * 解析单个部分
     */
    parsePart(part) {
        const headerEnd = part.indexOf('\r\n\r\n');
        if (headerEnd === -1) return null;
        
        const headers = part.slice(0, headerEnd);
        const data = part.slice(headerEnd + 4, part.length - 2); // 移除末尾的 \r\n
        
        // 解析 Content-Disposition
        const nameMatch = headers.match(/name="([^"]+)"/);
        const filenameMatch = headers.match(/filename="([^"]+)"/);
        const contentTypeMatch = headers.match(/Content-Type:\s*([^\r\n]+)/i);
        
        return {
            name: nameMatch ? nameMatch[1] : null,
            filename: filenameMatch ? filenameMatch[1] : null,
            contentType: contentTypeMatch ? contentTypeMatch[1].trim() : null,
            data: data
        };
    }

    /**
     * 保存上传的文件
     */
    saveFile(filename, data, userId, fileType = 'avatar') {
        // 生成唯一文件名
        const ext = path.extname(filename) || '.jpg';
        const uniqueName = `${fileType}_${userId}_${Date.now()}${ext}`;
        const filePath = path.join(UPLOAD_DIR, uniqueName);
        
        // 保存文件
        fs.writeFileSync(filePath, Buffer.from(data, 'binary'));
        
        // 保存上传记录到数据库
        try {
            const stmt = this.db.prepare(`
                INSERT INTO uploads (user_id, file_name, file_path, file_type, file_size, created_at)
                VALUES (?, ?, ?, ?, ?, datetime('now'))
            `);
            stmt.run(userId, uniqueName, `/uploads/${uniqueName}`, fileType, data.length);
        } catch (error) {
            console.error('保存上传记录失败:', error);
        }
        
        // 返回相对路径
        return `/uploads/${uniqueName}`;
    }

    /**
     * 验证文件
     */
    validateFile(contentType, size) {
        if (!ALLOWED_TYPES.includes(contentType)) {
            throw new Error('只允许上传图片文件 (JPEG, PNG, GIF, WebP)');
        }
        if (size > MAX_FILE_SIZE) {
            throw new Error('文件大小不能超过 5MB');
        }
        return true;
    }

    /**
     * 上传头像
     */
    async uploadAvatar(req, userId) {
        try {
            const parts = await this.parseMultipartForm(req);
            const filePart = parts.find(p => p.name === 'avatar' && p.filename);
            
            if (!filePart) {
                throw new Error('未找到头像文件');
            }
            
            // 验证文件
            this.validateFile(filePart.contentType, filePart.data.length);
            
            // 保存文件
            const avatarUrl = this.saveFile(filePart.filename, filePart.data, userId);
            
            return {
                success: true,
                message: '头像上传成功',
                data: {
                    avatarUrl
                }
            };
        } catch (error) {
            return {
                success: false,
                message: error.message
            };
        }
    }

    /**
     * 删除旧头像
     */
    deleteOldAvatar(avatarUrl) {
        if (!avatarUrl || avatarUrl === 'default_avatar.png') return;
        
        const filename = path.basename(avatarUrl);
        const filePath = path.join(UPLOAD_DIR, filename);
        
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    }

    /**
     * 获取用户上传记录
     */
    getUserUploads(userId, limit = 20) {
        try {
            const stmt = this.db.prepare(`
                SELECT * FROM uploads WHERE user_id = ? ORDER BY created_at DESC LIMIT ?
            `);
            return stmt.all(userId, limit);
        } catch (error) {
            console.error('获取上传记录失败:', error);
            return [];
        }
    }
}

// 导出单例
module.exports = new UploadService();
