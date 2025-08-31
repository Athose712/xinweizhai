const AV = getApp().globalData.AV || require('../../libs/av-core-min.js');

Page({
  data: {
    // 聊天消息列表
    messageList: [],
    // 输入框内容
    inputText: '',
    // 输入框是否聚焦
    inputFocus: false,
    // 是否正在发送
    isSending: false,
    // 滚动到最新消息
    scrollToView: '',
    // 聊天机器人信息
    botInfo: {
      name: 'Calmi',
      avatar: '/images/robot.png' // 使用机器人图标作为头像
    },
    // 用户信息
    userInfo: {
      name: '我',
      avatar: '/images/happy.png' // 使用开心表情作为用户头像
    },
    // 用户最新情绪数据
    userEmotion: null,
    // Coze配置（使用主页的access token）
    cozeConfig: {
      botId: '7542486472612855844',
      apiUrl: 'https://api.coze.cn/v3/chat',
      accessToken: 'pat_Pl96oNjNGhN762CFNfwS3JFpJaW7MpK85Mjdp2aQlJ6zU91eBSfBor4yZmbdcv71'
    },
    // 对话状态
    conversationId: null,
    // 来源标识
    fromSource: 'default'
  },

  async onLoad(options) {
    console.log('聊天页面加载完成，参数:', options);
    
    // 保存来源信息
    this.setData({
      fromSource: options.from || 'default'
    });
    
    await this.getUserLatestEmotion();
    
    // 根据来源决定初始化逻辑
    if (options.from === 'robot') {
      console.log('从机器人图标进入，将自动发送对话');
      await this.initChatWithAutoMessage();
    } else if (options.from === 'diet') {
      console.log('从饮食健康弹窗进入，将自动发送饮食');
      await this.initChatWithDietMessage();
    } else {
      console.log('从其他方式进入，使用原有逻辑');
      await this.initChat();
    }
  },

  onShow() {
    // 页面显示时，延迟一下让输入框可以聚焦
    setTimeout(() => {
      this.setData({
        inputFocus: true
      });
    }, 500);
  },

  // 获取用户最新情绪记录
  async getUserLatestEmotion() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        console.log('用户未登录，无法获取情绪记录');
        return;
      }

      const EmotionRecord = AV.Object.extend('EmotionRecord');
      const query = new AV.Query(EmotionRecord);
      query.equalTo('user', currentUser);
      query.descending('createdAt'); // 按创建时间降序排列
      query.limit(1); // 只获取最新的一条记录

      const latestEmotion = await query.first();
      
      if (latestEmotion) {
        const emotionData = {
          emotion: latestEmotion.get('emotion'),
          emotionScore: latestEmotion.get('emotionscore'),
          recordTime: latestEmotion.get('recordTime') || latestEmotion.createdAt,
          emotionReasons: latestEmotion.get('emotionreasons')
        };

        this.setData({
          userEmotion: emotionData
        });
        
        console.log('获取到用户最新情绪:', emotionData);
      } else {
        console.log('未找到用户情绪记录');
      }

    } catch (error) {
      console.error('获取用户最新情绪记录失败:', error);
    }
  },



  // 调用Coze API
  async callCozeAgent(userMessage, isInitialMessage = false) {
    try {
      const { cozeConfig, userEmotion } = this.data;
      const currentUser = AV.User.current();
      
      if (!currentUser) {
        throw new Error('用户未登录');
      }

      // 构建符合Coze v3规范的请求数据
      const requestData = {
        bot_id: cozeConfig.botId,
        user_id: currentUser.id,
        stream: false,
        auto_save_history: true
      };

      // 只有在后续对话时才传入conversation_id，新对话不传入
      if (!isInitialMessage && this.data.conversationId) {
        requestData.conversation_id = this.data.conversationId;
      }

      // 根据Coze v3 API，使用additional_messages字段
      if (isInitialMessage && userEmotion) {
        // 简化：只传入心情，符合agent prompt的{mood}参数设计
        requestData.additional_messages = [{
          role: 'user',
          content: this.getEmotionDisplayName(userEmotion.emotion),
          content_type: 'text'
        }];
      } else if (userMessage) {
        // 正常对话消息
        requestData.additional_messages = [{
          role: 'user',
          content: userMessage,
          content_type: 'text'
        }];
      }

      console.log('发送给Coze的请求数据:', JSON.stringify(requestData, null, 2));

      // 发送请求到Coze API
      const response = await new Promise((resolve, reject) => {
        wx.request({
          url: cozeConfig.apiUrl,
          method: 'POST',
          header: {
            'Authorization': `Bearer ${cozeConfig.accessToken}`,
            'Content-Type': 'application/json'
          },
          data: requestData,
          timeout: 30000,
          success: resolve,
          fail: reject
        });
      });

      console.log('Coze API响应状态码:', response.statusCode);
      console.log('Coze API完整响应数据:', JSON.stringify(response.data, null, 2));
      
      if (response.statusCode === 200 && response.data?.data) {
        const chatData = response.data.data;
        
        // 保存conversation_id用于后续对话
        if (chatData.conversation_id && !this.data.conversationId) {
          this.setData({
            conversationId: chatData.conversation_id
          });
          console.log('保存对话 ID:', chatData.conversation_id);
        }
        
        // 根据官方文档，检查chat状态
        if (chatData.status === 'in_progress') {
          console.log('对话正在处理中，开始轮询...');
          return await this.pollChatStatus(chatData.conversation_id, chatData.id);
        } else if (chatData.status === 'completed') {
          console.log('对话已完成，获取消息...');
          return await this.getChatMessages(chatData.conversation_id, chatData.id);
        } else if (chatData.status === 'failed') {
          console.error('对话失败:', chatData.last_error?.msg || '未知错误');
          return '抱歉，处理您的消息时出现了问题，请稍后再试。';
        }
        
        // 如果有直接的消息，提取内容
        if (chatData.messages && Array.isArray(chatData.messages)) {
          for (let i = chatData.messages.length - 1; i >= 0; i--) {
            const message = chatData.messages[i];
            if (message.role === 'assistant' && message.content) {
              let content = message.content;
              
              // 如果是字符串，检查是否为系统消息
              if (typeof content === 'string') {
                // 过滤掉系统消息
                if (content.includes('"msg_type"') || content.includes('generate_answer_finish')) {
                  continue;
                }
                
                if (content.trim().length > 0) {
                  return content;
                }
              }
              
              // 如果是对象，尝试提取文本内容
              if (typeof content === 'object' && content !== null && content.text) {
                return content.text;
              }
            }
          }
        }
        
        return '您好！我是小智，您的情绪关怀助手。请告诉我您今天的感受。';
      } else {
        console.error('API调用失败，状态码:', response.statusCode);
        console.error('错误响应数据:', response.data);
        throw new Error(`API调用失败: ${response.statusCode}`);
      }

    } catch (error) {
      console.error('Coze API调用失败:', error);
      throw error;
    }
  },

  // 根据官方文档轮询聊天状态
  async pollChatStatus(conversationId, chatId, maxAttempts = 30, delay = 2000) {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        console.log(`轮询第${attempt}次，检查聊天状态...`);
        
        // 根据官方文档使用GET请求轮询状态
        const statusResponse = await new Promise((resolve, reject) => {
          wx.request({
            url: `https://api.coze.cn/v3/chat/retrieve?conversation_id=${conversationId}&chat_id=${chatId}`,
            method: 'GET',
            header: {
              'Authorization': `Bearer ${this.data.cozeConfig.accessToken}`,
              'Content-Type': 'application/json'
            },
            timeout: 10000,
            success: resolve,
            fail: reject
          });
        });

        console.log(`轮询响应:`, statusResponse.data);

        if (statusResponse.statusCode === 200 && statusResponse.data?.data) {
          const chatData = statusResponse.data.data;
          
          if (chatData.status === 'completed') {
            console.log('对话完成，获取消息...');
            return await this.getChatMessages(conversationId, chatId);
          } else if (chatData.status === 'failed') {
            throw new Error(`对话失败: ${chatData.last_error?.msg || '未知错误'}`);
          } else if (chatData.status === 'in_progress') {
            console.log('对话仍在处理中，继续等待...');
            // 等待指定时间后继续轮询
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          } else if (chatData.status === 'required_action') {
            console.log('需要用户操作，视为完成获取消息...');
            return await this.getChatMessages(conversationId, chatId);
          }
        }
        
      } catch (error) {
        console.error(`轮询第${attempt}次失败:`, error);
        if (attempt === maxAttempts) {
          throw new Error('轮询超时，对话可能仍在处理中');
        }
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    throw new Error('轮询超时，无法获取对话结果');
  },

  // 根据官方文档获取聊天消息
  async getChatMessages(conversationId, chatId) {
    try {
      console.log('获取对话消息，conversation_id:', conversationId, 'chat_id:', chatId);
      
      // 根据官方文档使用GET请求获取消息
      const messagesResponse = await new Promise((resolve, reject) => {
        wx.request({
          url: `https://api.coze.cn/v3/chat/message/list?chat_id=${chatId}&conversation_id=${conversationId}`,
          method: 'GET',
          header: {
            'Authorization': `Bearer ${this.data.cozeConfig.accessToken}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000,
          success: resolve,
          fail: reject
        });
      });

      console.log('消息列表响应:', messagesResponse.data);

      if (messagesResponse.statusCode === 200 && messagesResponse.data?.data) {
        const messages = messagesResponse.data.data;
        console.log('消息列表:', messages);
        
        // 找到最后一条有效的助手消息，过滤掉follow_up等系统生成的消息
        for (let i = messages.length - 1; i >= 0; i--) {
          const message = messages[i];
          console.log(`\n=== 检查消息${i} ===`);
          console.log('消息基本信息:', { 
            role: message.role, 
            hasContent: !!message.content, 
            type: message.type,
            contentType: typeof message.content
          });
          
          if (message.role === 'assistant' && message.content) {
            // 详细记录系统生成的消息类型和内容
            if (message.type === 'follow_up' || message.type === 'function_call' || message.type === 'tool_response') {
              console.log(`🚫 跳过系统生成消息 [类型: ${message.type}]`);
              console.log(`   内容预览: "${typeof message.content === 'string' ? message.content.substring(0, 100) : JSON.stringify(message.content).substring(0, 100)}${message.content.length > 100 ? '...' : ''}"`);
              console.log(`   完整内容:`, message.content);
              continue;
            }
            
            let content = message.content;
            
            // 如果是字符串，检查是否为系统消息
            if (typeof content === 'string') {
              // 过滤掉系统消息（包含msg_type或特殊格式的消息）
              if (content.includes('"msg_type"') || content.includes('generate_answer_finish')) {
                console.log('🚫 跳过系统消息 [包含特殊标识]');
                console.log(`   内容预览: "${content.substring(0, 100)}${content.length > 100 ? '...' : ''}"`);
                continue;
              }
              
              // 确保内容不为空且有意义
              if (content.trim().length > 0) {
                console.log(`✅ 找到有效助手回复 [类型: ${message.type || 'answer'}]`);
                console.log(`   回复内容: "${content}"`);
                console.log(`   内容长度: ${content.length} 字符`);
                return content;
              }
            }
            
            // 如果是对象，尝试提取文本内容
            if (typeof content === 'object' && content !== null) {
              console.log('📄 检查对象格式内容:', content);
              if (content.text && typeof content.text === 'string') {
                console.log(`✅ 找到助手回复（对象.text格式）[类型: ${message.type || 'answer'}]`);
                console.log(`   回复内容: "${content.text}"`);
                console.log(`   内容长度: ${content.text.length} 字符`);
                return content.text;
              }
            }
            
            console.log('⚠️ 内容格式无法处理:', { contentType: typeof content, isEmpty: !content });
          } else {
            console.log(`⏭️ 跳过非助手消息 [role: ${message.role}, hasContent: ${!!message.content}]`);
          }
        }
      }
      
      console.error('消息响应格式:', messagesResponse);
      throw new Error('未找到助手回复');
      
    } catch (error) {
      console.error('获取对话消息失败:', error);
      throw error;
    }
  },

  // 获取情绪显示名称
  getEmotionDisplayName(emotion) {
    const emotionMap = {
      'happy': '开心',
      'sad': '伤心',
      'angry': '生气',
      'peace': '平静',
      'anxious': '焦虑'
    };
    return emotionMap[emotion] || emotion;
  },

  // 初始化聊天 - 直接调用Coze API获取开场白
  async initChat() {
    try {
      console.log('使用Coze Agent生成开场白');
      // 直接调用Coze Agent，传入用户情绪信息
      const welcomeContent = await this.callCozeAgent(null, true);
      
      // 确保welcomeContent是字符串
      let safeContent = welcomeContent;
      if (typeof welcomeContent !== 'string') {
        console.warn('初始化API返回非字符串内容:', welcomeContent);
        console.warn('内容类型:', typeof welcomeContent);
        safeContent = welcomeContent?.text || welcomeContent?.content || '您好！我是小智，您的情绪关怀助手。请告诉我您今天的感受。';
      }
      
      console.log('初始化最终使用的内容:', safeContent);
      console.log('内容类型:', typeof safeContent);
      
      const welcomeMessage = {
        id: this.generateMessageId(),
        type: 'bot',
        content: safeContent,
        timestamp: this.formatTime(new Date()),
        avatar: this.data.botInfo.avatar
      };

      this.setData({
        messageList: [welcomeMessage]
      });
    } catch (error) {
      console.error('Coze Agent初始化失败:', error);
      wx.showToast({
        title: '聊天初始化失败，请稍后再试',
        icon: 'none'
      });
    }
  },

  // 初始化聊天并自动发送"对话" - 从机器人图标进入时使用
  async initChatWithAutoMessage() {
    try {
      console.log('从机器人图标进入，自动发送"对话"');
      
      // 根据COZE_API_INTEGRATION_GUIDE.md指导：保持请求简洁，只传入核心参数
      const autoMessageContent = await this.callCozeAgent('对话', false);
      
      // 确保返回内容是字符串
      let safeContent = autoMessageContent;
      if (typeof autoMessageContent !== 'string') {
        console.warn('自动消息API返回非字符串内容:', autoMessageContent);
        console.warn('内容类型:', typeof autoMessageContent);
        safeContent = autoMessageContent?.text || autoMessageContent?.content || '您好！我是Calmi，很高兴为您服务。让我们开始今天的对话吧！';
      }
      
      console.log('自动消息最终使用的内容:', safeContent);
      console.log('内容类型:', typeof safeContent);
      
      // 创建机器人回复消息
      const botMessage = {
        id: this.generateMessageId(),
        type: 'bot',
        content: safeContent,
        timestamp: this.formatTime(new Date()),
        avatar: this.data.botInfo.avatar
      };

      // 直接显示机器人的开场白回复，不显示用户的"对话"消息
      this.setData({
        messageList: [botMessage]
      });

      // 保存聊天记录到LeanCloud
      this.saveChatToLeanCloud('对话', safeContent);
      
    } catch (error) {
      console.error('自动发送对话失败:', error);
      
      // 如果自动发送失败，回退到原有的初始化逻辑
      console.log('回退到原有初始化逻辑');
      await this.initChat();
      
      wx.showToast({
        title: 'AI服务暂时不可用',
        icon: 'none',
        duration: 2000
      });
    }
  },

  // 初始化聊天并自动发送"饮食" - 从饮食健康弹窗进入时使用
  async initChatWithDietMessage() {
    try {
      console.log('从饮食健康弹窗进入，自动发送"饮食"');
      
      // 根据COZE_API_INTEGRATION_GUIDE.md指导：保持请求简洁，只传入核心参数
      const dietMessageContent = await this.callCozeAgent('饮食', false);
      
      // 确保返回内容是字符串
      let safeContent = dietMessageContent;
      if (typeof dietMessageContent !== 'string') {
        console.warn('饮食消息API返回非字符串内容:', dietMessageContent);
        console.warn('内容类型:', typeof dietMessageContent);
        safeContent = dietMessageContent?.text || dietMessageContent?.content || '看起来您今天的饮食健康分有些低呢。别担心，我是Calmi，我来帮您调理身心，让我们一起聊聊吧！';
      }
      
      console.log('饮食消息最终使用的内容:', safeContent);
      console.log('内容类型:', typeof safeContent);
      
      // 创建机器人回复消息
      const botMessage = {
        id: this.generateMessageId(),
        type: 'bot',
        content: safeContent,
        timestamp: this.formatTime(new Date()),
        avatar: this.data.botInfo.avatar
      };

      // 直接显示机器人的开场白回复，不显示用户的"饮食"消息
      this.setData({
        messageList: [botMessage]
      });

      // 保存聊天记录到LeanCloud
      this.saveChatToLeanCloud('饮食', safeContent);
      
    } catch (error) {
      console.error('自动发送饮食消息失败:', error);
      
      // 如果自动发送失败，回退到原有的初始化逻辑
      console.log('回退到原有初始化逻辑');
      await this.initChat();
      
      wx.showToast({
        title: 'AI服务暂时不可用',
        icon: 'none',
        duration: 2000
      });
    }
  },



  // 生成消息ID
  generateMessageId() {
    return 'msg_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  },

  // 格式化时间
  formatTime(date) {
    const now = new Date();
    const msgDate = new Date(date);
    
    // 如果是今天，只显示时分
    if (now.toDateString() === msgDate.toDateString()) {
      return msgDate.toLocaleTimeString('zh-CN', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: false 
      });
    }
    
    // 如果是今年，显示月日时分
    if (now.getFullYear() === msgDate.getFullYear()) {
      return msgDate.toLocaleDateString('zh-CN', { 
        month: '2-digit', 
        day: '2-digit',
        hour: '2-digit', 
        minute: '2-digit',
        hour12: false 
      });
    }
    
    // 其他情况显示完整日期时间
    return msgDate.toLocaleDateString('zh-CN', { 
      year: 'numeric',
      month: '2-digit', 
      day: '2-digit',
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  },

  // 输入框内容变化
  onInputChange(e) {
    this.setData({
      inputText: e.detail.value
    });
  },

  // 输入框失去焦点
  onInputBlur(e) {
    this.setData({
      inputFocus: false
    });
  },

  // 发送消息
  sendMessage() {
    const content = this.data.inputText.trim();
    
    if (!content) {
      wx.showToast({
        title: '请输入消息内容',
        icon: 'none'
      });
      return;
    }

    if (this.data.isSending) {
      return; // 防止重复发送
    }

    // 创建用户消息
    const userMessage = {
      id: this.generateMessageId(),
      type: 'user',
      content: content,
      timestamp: this.formatTime(new Date()),
      avatar: this.data.userInfo.avatar
    };

    // 添加用户消息到列表
    const newMessageList = [...this.data.messageList, userMessage];
    
    this.setData({
      messageList: newMessageList,
      inputText: '',
      isSending: true,
      scrollToView: userMessage.id
    });

    // 发送消息后重新聚焦输入框
    setTimeout(() => {
      this.setData({
        inputFocus: true
      });
    }, 100);

    // 生成机器人回复（已集成Coze Agent）
    setTimeout(async () => {
      await this.generateBotReply(content);
    }, 1000);
  },

  // 生成机器人回复 - 始终调用Coze API
  async generateBotReply(userInput) {
    try {
      console.log('调用Coze Agent生成回复');
      const replyContent = await this.callCozeAgent(userInput, false);
      
      // 确保replyContent是字符串
      let safeContent = replyContent;
      if (typeof replyContent !== 'string') {
        console.warn('API返回非字符串内容:', replyContent);
        console.warn('内容类型:', typeof replyContent);
        safeContent = replyContent?.text || replyContent?.content || '抱歉，我暂时无法回复您的消息。';
      }
      
      console.log('最终使用的回复内容:', safeContent);
      console.log('内容类型:', typeof safeContent);
      
      const botMessage = {
        id: this.generateMessageId(),
        type: 'bot',
        content: safeContent,
        timestamp: this.formatTime(new Date()),
        avatar: this.data.botInfo.avatar
      };

      const newMessageList = [...this.data.messageList, botMessage];
      
      this.setData({
        messageList: newMessageList,
        isSending: false,
        scrollToView: botMessage.id
      });

      // 保存聊天记录到LeanCloud
      this.saveChatToLeanCloud(userInput, safeContent);
      
    } catch (error) {
      console.error('生成回复失败:', error);
      
      // 显示错误提示
      this.setData({
        isSending: false
      });
      
      wx.showToast({
        title: 'AI回复失败，请稍后再试',
        icon: 'none'
      });
    }
  },



  // 保存聊天记录到LeanCloud
  async saveChatToLeanCloud(userMessage, botReply) {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        console.log('用户未登录，无法保存聊天记录');
        return;
      }

      const ChatRecord = AV.Object.extend('ChatRecord');
      const chatRecord = new ChatRecord();
      chatRecord.set('user', currentUser);
      chatRecord.set('userMessage', userMessage);
      chatRecord.set('botReply', botReply);
      chatRecord.set('chatTime', new Date());

      await chatRecord.save();
      console.log('聊天记录已保存到LeanCloud');

    } catch (error) {
      console.error('保存聊天记录失败:', error);
    }
  },

  // 返回上一页
  goBack() {
    wx.navigateBack();
  },

  // 清空聊天记录
  clearChat() {
    wx.showModal({
      title: '确认清空',
      content: '确定要清空所有聊天记录吗？',
      success: (res) => {
        if (res.confirm) {
          this.setData({
            messageList: [],
            conversationId: null
          });
          // 重新初始化聊天
          this.initChat();
          wx.showToast({
            title: '聊天记录已清空',
            icon: 'success'
          });
        }
      }
    });
  },


});
