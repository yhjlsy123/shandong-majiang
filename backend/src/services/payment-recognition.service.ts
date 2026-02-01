import { AutoMatchResult, AutoMatchRule, PaymentRecognitionLog } from '../types/payment';

export class PaymentRecognitionService {
  /**
   * OCR识别支付凭证
   */
  async recognizePaymentProof(imageUrl: string): Promise<PaymentRecognitionLog> {
    try {
      // 这里应该集成真正的OCR服务
      // 比如使用百度OCR、腾讯OCR、阿里云OCR等
      // 这里提供一个模拟实现
      
      const mockResult = await this.mockOCRecognition(imageUrl);
      
      return {
        id: '',
        recognitionType: 'auto',
        rawData: mockResult.rawData,
        recognizedAmount: mockResult.amount,
        recognizedAccount: mockResult.account,
        recognizedTime: mockResult.time,
        confidenceScore: mockResult.confidence,
        status: 'processed',
        createdAt: new Date()
      };
    } catch (error) {
      console.error('OCR识别失败:', error);
      throw new Error(`支付凭证识别失败: ${error.message}`);
    }
  }

  /**
   * 自动匹配支付信息
   */
  async autoMatchPayment(
    recognizedData: PaymentRecognitionLog,
    rules: AutoMatchRule[]
  ): Promise<AutoMatchResult> {
    try {
      for (const rule of rules) {
        const matchResult = await this.matchWithRule(recognizedData, rule);
        if (matchResult.success) {
          return {
            success: true,
            matchedAmount: matchResult.matchedAmount,
            matchedAccount: matchResult.matchedAccount,
            matchedTime: matchResult.matchedTime,
            confidence: matchResult.confidence,
            ruleId: rule.id,
            message: `成功匹配规则: ${rule.accountIdentifier}`
          };
        }
      }

      return {
        success: false,
        message: '未找到匹配的自动确认规则'
      };
    } catch (error) {
      console.error('自动匹配失败:', error);
      return {
        success: false,
        message: `自动匹配失败: ${error.message}`
      };
    }
  }

  /**
   * 根据规则匹配数据
   */
  private async matchWithRule(
    data: PaymentRecognitionLog, 
    rule: AutoMatchRule
  ): Promise<Partial<AutoMatchResult>> {
    try {
      // 账户信息匹配
      const accountMatch = this.matchAccount(data.recognizedAccount, rule);
      
      // 金额匹配
      const amountMatch = this.matchAmount(data.recognizedAmount, rule);
      
      // 综合判断
      if (accountMatch && amountMatch.matched) {
        return {
          success: true,
          matchedAmount: data.recognizedAmount,
          matchedAccount: data.recognizedAccount,
          matchedTime: data.recognizedTime,
          confidence: Math.min(data.confidenceScore || 0, amountMatch.confidence || 0)
        };
      }

      return { success: false };
    } catch (error) {
      console.error('规则匹配失败:', error);
      return { success: false };
    }
  }

  /**
   * 账户信息匹配
   */
  private matchAccount(recognizedAccount?: string, rule?: AutoMatchRule): boolean {
    if (!recognizedAccount || !rule) {
      return false;
    }

    try {
      // 使用正则表达式匹配
      const regex = new RegExp(rule.matchPattern, 'i');
      return regex.test(recognizedAccount);
    } catch (error) {
      console.error('账户匹配正则表达式错误:', error);
      return false;
    }
  }

  /**
   * 金额匹配
   */
  private matchAmount(
    recognizedAmount?: number, 
    rule?: AutoMatchRule
  ): { matched: boolean; confidence?: number } {
    if (!recognizedAmount || !rule) {
      return { matched: false };
    }

    switch (rule.amountMatchType) {
      case 'exact':
        return { 
          matched: Math.abs(recognizedAmount - (rule as any).targetAmount) <= rule.amountTolerance,
          confidence: 95
        };
        
      case 'fuzzy':
        return { 
          matched: recognizedAmount > 0,
          confidence: Math.min(85, 100 - Math.abs(recognizedAmount - (rule as any).targetAmount || 0) * 10)
        };
        
      case 'range':
        const minAmount = (rule as any).minAmount || 0;
        const maxAmount = (rule as any).maxAmount || Infinity;
        const inRange = recognizedAmount >= minAmount && recognizedAmount <= maxAmount;
        return { 
          matched: inRange,
          confidence: inRange ? 80 : 0
        };
        
      default:
        return { matched: false };
    }
  }

  /**
   * 模拟OCR识别（实际应该调用真实OCR服务）
   */
  private async mockOCRecognition(imageUrl: string): Promise<any> {
    // 模拟网络延迟
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));
    
    // 模拟识别结果
    const mockResults = [
      {
        amount: 100.00,
        account: '支付宝转账收款人：张三',
        time: new Date(Date.now() - Math.random() * 24 * 60 * 60 * 1000),
        confidence: 92,
        rawData: {
          text: '支付宝转账100.00元收款人张三时间2026-01-28 14:30:25',
          blocks: [
            { text: '支付宝转账', confidence: 98 },
            { text: '100.00元', confidence: 95 },
            { text: '收款人张三', confidence: 93 },
            { text: '2026-01-28 14:30:25', confidence: 88 }
          ]
        }
      },
      {
        amount: 500.00,
        account: '微信支付收款方：李四',
        time: new Date(Date.now() - Math.random() * 24 * 60 * 60 * 1000),
        confidence: 89,
        rawData: {
          text: '微信支付500.00元收款方李四时间2026-01-28 15:45:10',
          blocks: [
            { text: '微信支付', confidence: 96 },
            { text: '500.00元', confidence: 92 },
            { text: '收款方李四', confidence: 90 },
            { text: '2026-01-28 15:45:10', confidence: 85 }
          ]
        }
      },
      {
        amount: 200.00,
        account: '银行转账收款人：王五',
        time: new Date(Date.now() - Math.random() * 24 * 60 * 60 * 1000),
        confidence: 87,
        rawData: {
          text: '银行转账200.00元收款人王五时间2026-01-28 16:20:33',
          blocks: [
            { text: '银行转账', confidence: 94 },
            { text: '200.00元', confidence: 90 },
            { text: '收款人王五', confidence: 88 },
            { text: '2026-01-28 16:20:33', confidence: 83 }
          ]
        }
      }
    ];

    // 随机选择一个结果
    const result = mockResults[Math.floor(Math.random() * mockResults.length)];
    
    console.log(`模拟OCR识别结果: ${JSON.stringify(result, null, 2)}`);
    
    return result;
  }

  /**
   * 批量识别支付凭证
   */
  async batchRecognize(imageUrls: string[]): Promise<PaymentRecognitionLog[]> {
    const results: PaymentRecognitionLog[] = [];
    
    for (const imageUrl of imageUrls) {
      try {
        const result = await this.recognizePaymentProof(imageUrl);
        results.push(result);
      } catch (error) {
        console.error(`识别失败: ${imageUrl}`, error);
        results.push({
          id: '',
          recognitionType: 'auto',
          rawData: { imageUrl, error: error.message },
          status: 'failed',
          errorMessage: error.message,
          createdAt: new Date()
        });
      }
    }
    
    return results;
  }

  /**
   * 验证支付凭证图片
   */
  validatePaymentImage(imageBuffer: Buffer, mimeType: string): { valid: boolean; error?: string } {
    // 检查文件大小
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (imageBuffer.length > maxSize) {
      return { valid: false, error: '图片文件大小不能超过5MB' };
    }

    // 检查文件类型
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(mimeType)) {
      return { valid: false, error: '只支持 JPEG、PNG、GIF、WebP 格式的图片' };
    }

    // 检查图片头信息
    const imageHeaders = {
      'image/jpeg': [0xFF, 0xD8, 0xFF],
      'image/png': [0x89, 0x50, 0x4E, 0x47],
      'image/gif': [0x47, 0x49, 0x46],
      'image/webp': [0x52, 0x49, 0x46, 0x46]
    };

    const header = imageHeaders[mimeType];
    if (header) {
      for (let i = 0; i < header.length; i++) {
        if (imageBuffer[i] !== header[i]) {
          return { valid: false, error: '图片文件格式不正确' };
        }
      }
    }

    return { valid: true };
  }

  /**
   * 提取支付信息文本
   */
  extractPaymentText(rawData: any): { amount?: number; account?: string; time?: Date } {
    try {
      const text = rawData.text || '';
      const result: { amount?: number; account?: string; time?: Date } = {};

      // 提取金额
      const amountMatch = text.match(/(\d+\.?\d*)\s*元/);
      if (amountMatch) {
        result.amount = parseFloat(amountMatch[1]);
      }

      // 提取账户信息
      const accountMatch = text.match(/(?:收款人|收款方)[:：]\s*([^\s时间\d]+)/);
      if (accountMatch) {
        result.account = accountMatch[1].trim();
      }

      // 提取时间
      const timeMatch = text.match(/(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})/);
      if (timeMatch) {
        result.time = new Date(timeMatch[1]);
      }

      return result;
    } catch (error) {
      console.error('提取支付信息失败:', error);
      return {};
    }
  }

  /**
   * 计算匹配置信度
   */
  calculateMatchConfidence(
    recognizedData: PaymentRecognitionLog,
    expectedAmount: number,
    expectedAccount: string
  ): number {
    let confidence = 0;
    const maxConfidence = 100;

    // 金额匹配度 (权重: 40%)
    if (recognizedData.recognizedAmount) {
      const amountDiff = Math.abs(recognizedData.recognizedAmount - expectedAmount);
      const amountMatch = amountDiff <= 0.01; // 1分钱容差
      confidence += amountMatch ? 40 : Math.max(0, 40 - amountDiff * 100);
    }

    // 账户匹配度 (权重: 35%)
    if (recognizedData.recognizedAccount && expectedAccount) {
      const accountMatch = recognizedData.recognizedAccount.includes(expectedAccount) ||
                         expectedAccount.includes(recognizedData.recognizedAccount);
      confidence += accountMatch ? 35 : 0;
    }

    // OCR置信度 (权重: 25%)
    if (recognizedData.confidenceScore) {
      confidence += (recognizedData.confidenceScore / 100) * 25;
    }

    return Math.min(confidence, maxConfidence);
  }

  /**
   * 生成匹配报告
   */
  generateMatchReport(
    orderId: string,
    recognizedData: PaymentRecognitionLog,
    matchResult: AutoMatchResult
  ): string {
    const report = [
      `订单ID: ${orderId}`,
      `识别类型: ${recognizedData.recognitionType}`,
      `识别金额: ¥${recognizedData.recognizedAmount || 'N/A'}`,
      `识别账户: ${recognizedData.recognizedAccount || 'N/A'}`,
      `识别时间: ${recognizedData.recognizedTime || 'N/A'}`,
      `OCR置信度: ${recognizedData.confidenceScore || 'N/A'}%`,
      `匹配结果: ${matchResult.success ? '成功' : '失败'}`,
      `匹配置信度: ${matchResult.confidence || 'N/A'}%`,
      `匹配规则ID: ${matchResult.ruleId || 'N/A'}`,
      `处理时间: ${new Date().toISOString()}`
    ];

    return report.join('\n');
  }
}