/**
 * 聊天服务 - 消息持久化和实时通信
 * 支持：1) 游戏房间聊天 2) 好友私聊 3) 公会群聊
 */

const db = require('../../database');

class ChatService {
    constructor() {
        this.db = db.getDatabase();
    }

    // ==================== 游戏房间聊天 ====================

    /**
     * 保存房间聊天消息
     */
    saveRoomMessage(roomId, userId, username, nickname, avatar, message, type = 'text') {
        const stmt = this.db.prepare(`
            INSERT INTO chat_messages (room_id, user_id, username, nickname, avatar, message, type, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
        `);
        
        const result = stmt.run(roomId, userId, username, nickname, avatar, message, type);
        
        return {
            id: result.lastInsertRowid,
            roomId,
            userId,
            username,
            nickname,
            avatar,
            message,
            type,
            createdAt: new Date().toISOString()
        };
    }

    /**
     * 获取房间消息历史
     */
    getRoomMessages(roomId, limit = 50, offset = 0) {
        const stmt = this.db.prepare(`
            SELECT * FROM chat_messages 
            WHERE room_id = ? 
            ORDER BY created_at DESC 
            LIMIT ? OFFSET ?
        `);
        
        const messages = stmt.all(roomId, limit, offset);
        
        return messages.map(msg => ({
            id: msg.id,
            roomId: msg.room_id,
            userId: msg.user_id,
            username: msg.username,
            nickname: msg.nickname,
            avatar: msg.avatar,
            message: msg.message,
            type: msg.type,
            createdAt: msg.created_at
        }));
    }

    // ==================== 好友私聊 ====================

    /**
     * 发送好友消息
     */
    sendPrivateMessage(senderId, receiverId, message, type = 'text') {
        // 检查接收者是否存在
        const receiver = this.db.prepare('SELECT id, username FROM users WHERE id = ?').get(receiverId);
        if (!receiver) {
            throw new Error('用户不存在');
        }

        // 检查是否是好友关系
        const friendship = this.db.prepare(`
            SELECT * FROM friendships 
            WHERE (user_id = ? AND friend_id = ? OR user_id = ? AND friend_id = ?)
            AND status = 'accepted'
        `).get(senderId, receiverId, receiverId, senderId);

        if (!friendship) {
            throw new Error('你们还不是好友，无法发送消息');
        }

        // 保存消息到新的表（如果表存在的话）
        try {
            const stmt = this.db.prepare(`
                INSERT INTO private_messages (sender_id, receiver_id, message, type, is_read, created_at)
                VALUES (?, ?, ?, ?, 0, datetime('now'))
            `);
            const result = stmt.run(senderId, receiverId, message, type);
            
            return {
                success: true,
                data: {
                    id: result.lastInsertRowid,
                    senderId,
                    receiverId,
                    message,
                    type,
                    createdAt: new Date().toISOString()
                }
            };
        } catch (e) {
            // 如果表不存在，使用原来的表结构
            const stmt = this.db.prepare(`
                INSERT INTO chat_messages (sender_id, receiver_id, message, type, is_read, created_at)
                VALUES (?, ?, ?, ?, 0, datetime('now'))
            `);
            const result = stmt.run(senderId, receiverId, message, type);
            
            return {
                success: true,
                data: {
                    id: result.lastInsertRowid,
                    senderId,
                    receiverId,
                    message,
                    type,
                    createdAt: new Date().toISOString()
                }
            };
        }
    }

    /**
     * 获取与指定好友的聊天记录
     */
    getPrivateChatHistory(userId, friendId, limit = 50, offset = 0) {
        try {
            const messages = this.db.prepare(`
                SELECT m.*, 
                       sender.username as sender_username,
                       sender.avatar as sender_avatar,
                       receiver.username as receiver_username,
                       receiver.avatar as receiver_avatar
                FROM private_messages m
                JOIN users sender ON m.sender_id = sender.id
                JOIN users receiver ON m.receiver_id = receiver.id
                WHERE (m.sender_id = ? AND m.receiver_id = ?) 
                   OR (m.sender_id = ? AND m.receiver_id = ?)
                ORDER BY m.created_at DESC
                LIMIT ? OFFSET ?
            `).all(userId, friendId, friendId, userId, limit, offset);

            return {
                success: true,
                data: {
                    messages: messages.reverse().map(m => ({
                        id: m.id,
                        senderId: m.sender_id,
                        senderName: m.sender_username,
                        senderUsername: m.sender_username,
                        senderAvatar: m.sender_avatar,
                        receiverId: m.receiver_id,
                        message: m.message,
                        type: m.type,
                        isOwn: m.sender_id === userId,
                        createdAt: m.created_at
                    })),
                    total: messages.length,
                    hasMore: messages.length === limit
                }
            };
        } catch (e) {
            // 如果表不存在，返回空
            return {
                success: true,
                data: {
                    messages: [],
                    total: 0,
                    hasMore: false
                }
            };
        }
    }

    /**
     * 获取所有最近私聊列表
     */
    getRecentPrivateChats(userId) {
        try {
            const recentChats = this.db.prepare(`
                SELECT 
                    CASE 
                        WHEN m.sender_id = ? THEN m.receiver_id
                        ELSE m.sender_id
                    END as friend_id,
                    u.username as friend_username,
                    u.avatar as friend_avatar,
                    u.status as friend_status,
                    MAX(m.created_at) as last_time,
                    m.message as last_message,
                    COUNT(CASE WHEN m.receiver_id = ? AND m.is_read = 0 THEN 1 END) as unread_count
                FROM private_messages m
                JOIN users u ON u.id = CASE 
                    WHEN m.sender_id = ? THEN m.receiver_id
                    ELSE m.sender_id
                END
                WHERE m.sender_id = ? OR m.receiver_id = ?
                GROUP BY friend_id
                ORDER BY last_time DESC
            `).all(userId, userId, userId, userId, userId);

            return {
                success: true,
                data: recentChats.map(chat => ({
                    friendId: chat.friend_id,
                    friendUsername: chat.friend_username,
                    nickname: chat.friend_username,  // 兼容前端期望
                    friendAvatar: chat.friend_avatar,
                    friendStatus: chat.friend_status,
                    lastMessage: chat.last_message,
                    lastTime: chat.last_time,
                    unreadCount: chat.unread_count
                }))
            };
        } catch (e) {
            return {
                success: true,
                data: []
            };
        }
    }

    /**
     * 标记私聊消息为已读
     */
    markPrivateMessagesAsRead(userId, senderId) {
        try {
            this.db.prepare(`
                UPDATE private_messages 
                SET is_read = 1 
                WHERE receiver_id = ? AND sender_id = ? AND is_read = 0
            `).run(userId, senderId);
        } catch (e) {
            // 表可能不存在
        }

        return {
            success: true,
            message: '已标记为已读'
        };
    }

    /**
     * 获取未读私聊消息数量
     */
    getUnreadPrivateCount(userId) {
        try {
            const result = this.db.prepare(`
                SELECT COUNT(*) as count FROM private_messages 
                WHERE receiver_id = ? AND is_read = 0
            `).get(userId);

            return {
                success: true,
                data: {
                    unreadCount: result.count
                }
            };
        } catch (e) {
            return {
                success: true,
                data: {
                    unreadCount: 0
                }
            };
        }
    }

    // ==================== 公会群聊 ====================

    /**
     * 发送公会消息
     */
    sendGuildMessage(guildId, senderId, message, type = 'text') {
        try {
            // 检查用户是否属于该公会
            const member = this.db.prepare(`
                SELECT * FROM guild_members 
                WHERE guild_id = ? AND user_id = ?
            `).get(guildId, senderId);

            if (!member) {
                throw new Error('您不是该公会成员，无法发送消息');
            }

            // 保存消息
            const stmt = this.db.prepare(`
                INSERT INTO guild_chat_messages (guild_id, sender_id, message, type, created_at)
                VALUES (?, ?, ?, ?, datetime('now'))
            `);
            const result = stmt.run(guildId, senderId, message, type);

            return {
                success: true,
                data: {
                    id: result.lastInsertRowid,
                    guildId,
                    senderId,
                    message,
                    type,
                    createdAt: new Date().toISOString()
                }
            };
        } catch (e) {
            return {
                success: false,
                message: e.message
            };
        }
    }

    /**
     * 获取公会聊天记录
     */
    getGuildChatHistory(guildId, limit = 50, offset = 0) {
        try {
            const messages = this.db.prepare(`
                SELECT m.*, u.username as sender_username, u.avatar as sender_avatar
                FROM guild_chat_messages m
                JOIN users u ON m.sender_id = u.id
                WHERE m.guild_id = ?
                ORDER BY m.created_at DESC
                LIMIT ? OFFSET ?
            `).all(guildId, limit, offset);

            return {
                success: true,
                data: {
                    messages: messages.reverse().map(m => ({
                        id: m.id,
                        senderId: m.sender_id,
                        senderUsername: m.sender_username,
                        senderAvatar: m.sender_avatar,
                        message: m.message,
                        type: m.type,
                        createdAt: m.created_at
                    })),
                    total: messages.length,
                    hasMore: messages.length === limit
                }
            };
        } catch (e) {
            return {
                success: true,
                data: {
                    messages: [],
                    total: 0,
                    hasMore: false
                }
            };
        }
    }

    /**
     * 获取我所在的公会聊天
     */
    getMyGuildChat(userId) {
        try {
            // 获取用户所属公会
            const membership = this.db.prepare(`
                SELECT gm.*, g.name as guild_name, g.icon as guild_icon
                FROM guild_members gm
                JOIN guilds g ON gm.guild_id = g.id
                WHERE gm.user_id = ?
            `).get(userId);

            if (!membership) {
                return {
                    success: true,
                    data: {
                        hasGuild: false,
                        messages: []
                    }
                };
            }

            // 获取最近的聊天记录
            const messages = this.db.prepare(`
                SELECT m.*, u.username as sender_username, u.avatar as sender_avatar
                FROM guild_chat_messages m
                JOIN users u ON m.sender_id = u.id
                WHERE m.guild_id = ?
                ORDER BY m.created_at DESC
                LIMIT 50
            `).all(membership.guild_id);

            return {
                success: true,
                data: {
                    hasGuild: true,
                    guild: {
                        id: membership.guild_id,
                        name: membership.guild_name,
                        icon: membership.guild_icon
                    },
                    messages: messages.reverse().map(m => ({
                        id: m.id,
                        senderId: m.sender_id,
                        senderUsername: m.sender_username,
                        senderAvatar: m.sender_avatar,
                        message: m.message,
                        type: m.type,
                        createdAt: m.created_at
                    }))
                }
            };
        } catch (e) {
            return {
                success: true,
                data: {
                    hasGuild: false,
                    messages: []
                }
            };
        }
    }

    // ==================== 通用功能 ====================

    /**
     * 删除旧消息（保留最近1000条）
     */
    cleanupOldMessages(roomId) {
        const stmt = this.db.prepare(`
            DELETE FROM chat_messages 
            WHERE room_id = ? AND id NOT IN (
                SELECT id FROM chat_messages 
                WHERE room_id = ? 
                ORDER BY created_at DESC 
                LIMIT 1000
            )
        `);
        
        stmt.run(roomId, roomId);
    }
}

module.exports = new ChatService();
