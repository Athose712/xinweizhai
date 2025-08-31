const AV = getApp().globalData.AV || require('../../libs/av-core-min.js');

Page({
  data: {
    // 聊天消息列表
    messages: [],
    // 输入框内容
    inputText: '',
    // 滚动位置
    scrollTop: 0,
    // 是否正在发送消息
    isSending: false,
    // 是否显示上传弹窗
    showUploadPopup: false,
    // Agent相关配置
    botId: '7544345571889446953',
    conversationId: null,
    // 用户体质信息
    userConstitution: '平和',
    // 是否已初始化Agent
    agentInitialized: false
  },

  onLoad(options) {
    console.log('健康聊天页面加载', options);
    console.log('页面初始数据状态:', this.data);
    
    // 检查是否有来源参数
    const from = options.from || 'direct';
    console.log('来源:', from);
    
    // 初始化Agent对话
    this.initializeAgent();
  },

  onShow() {
    console.log('健康聊天页面显示');
    console.log('页面显示时的数据状态:', {
      messagesLength: this.data.messages.length,
      agentInitialized: this.data.agentInitialized,
      conversationId: this.data.conversationId,
      userConstitution: this.data.userConstitution
    });
    
    // 滚动到底部
    this.scrollToBottom();
  },

  // 初始化Agent对话
  async initializeAgent() {
    try {
      // 获取用户体质信息
      await this.getUserConstitution();
      
      // 发送体质信息给Agent获取开场白
      await this.sendConstitutionToAgent();
      
    } catch (error) {
      console.error('初始化Agent失败:', error);
      // 参考chat.js：初始化失败时不重置状态，允许用户重试
      wx.showToast({
        title: 'AI服务暂时不可用',
        icon: 'none',
        duration: 2000
      });
    }
  },

  // 获取用户体质信息
  async getUserConstitution() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        console.log('用户未登录');
        return;
      }

      // 查询用户档案
      const userProfileQuery = new AV.Query('UserProfile');
      userProfileQuery.equalTo('user', currentUser);
      const userProfile = await userProfileQuery.first();
      
      let primaryConstitution = '平和'; // 默认体质
      if (userProfile && userProfile.get('bodycondition')) {
        primaryConstitution = userProfile.get('bodycondition').primaryConstitution || '平和';
      }

      this.setData({
        userConstitution: primaryConstitution
      });

      console.log('用户体质信息:', primaryConstitution);
      
    } catch (error) {
      console.error('获取用户体质信息失败:', error);
    }
  },

  // 🔑 采用chat.js的成功模式：统一的Coze API调用方法
  async callCozeAgent(userMessage, isInitialMessage = false) {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        throw new Error('用户未登录');
      }

      // 构建符合Coze v3规范的请求数据 - 与chat.js完全一致
      const requestData = {
        bot_id: this.data.botId,
        user_id: currentUser.id,
        stream: false,
        auto_save_history: true
      };

      // 🔑 关键：只有在后续对话时才传入conversation_id，新对话不传入
      if (!isInitialMessage && this.data.conversationId) {
        requestData.conversation_id = this.data.conversationId;
        console.log('✅ 后续对话，传入conversation_id维持上下文:', this.data.conversationId);
      } else {
        console.log('🆕 初始化请求，不传入conversation_id以确保创建新对话');
      }

      // 🔧 尝试使用不同的消息传递方式
      if (userMessage) {
        // 方案A: 使用additional_messages (当前方式)
        requestData.additional_messages = [{
          role: 'user',
          content: userMessage,
          content_type: 'text'
        }];
        
        // 🔍 调试：记录传递的消息
        console.log('📤 传递给Agent的消息:', {
          content: userMessage,
          isInitialMessage: isInitialMessage,
          hasConversationId: !!requestData.conversation_id
        });
      }

      console.log('📤 发送给Coze的请求数据:', JSON.stringify(requestData, null, 2));

      // 发送请求到Coze API
      const response = await new Promise((resolve, reject) => {
        wx.request({
          url: 'https://api.coze.cn/v3/chat',
          method: 'POST',
          header: {
            'Authorization': 'Bearer pat_Pl96oNjNGhN762CFNfwS3JFpJaW7MpK85Mjdp2aQlJ6zU91eBSfBor4yZmbdcv71',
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
        
        // 保存conversation_id用于后续对话 - 与chat.js完全一致
        if (chatData.conversation_id && !this.data.conversationId) {
          this.setData({
            conversationId: chatData.conversation_id
          });
          console.log('✅ 保存对话ID:', chatData.conversation_id);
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
              
              if (typeof content === 'string' && content.trim().length > 0) {
                if (!content.includes('"msg_type"') && !content.includes('generate_answer_finish')) {
                  return content;
                }
              }
              
              if (typeof content === 'object' && content !== null && content.text) {
                return content.text;
              }
            }
          }
        }
        
        return '您好！我是您的中医体质养生助手，请告诉我您的体质或健康问题。';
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

  // 根据chat.js模式重构的获取聊天消息方法
  async getChatMessages(conversationId, chatId) {
    try {
      console.log('获取对话消息，conversation_id:', conversationId, 'chat_id:', chatId);
      
      const messagesResponse = await new Promise((resolve, reject) => {
        wx.request({
          url: `https://api.coze.cn/v3/chat/message/list?chat_id=${chatId}&conversation_id=${conversationId}`,
          method: 'GET',
          header: {
            'Authorization': 'Bearer pat_Pl96oNjNGhN762CFNfwS3JFpJaW7MpK85Mjdp2aQlJ6zU91eBSfBor4yZmbdcv71',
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
        
        // 🔍 调试：显示完整的消息历史
        console.log('📜 完整消息历史记录:');
        messages.forEach((msg, index) => {
          console.log(`消息${index + 1}:`, {
            role: msg.role,
            type: msg.type,
            content: typeof msg.content === 'string' ? msg.content.substring(0, 100) + '...' : msg.content,
            created_at: msg.created_at
          });
        });
        
        // 找到最后一条有效的助手消息，过滤掉follow_up等系统生成的消息
        for (let i = messages.length - 1; i >= 0; i--) {
          const message = messages[i];
          
          if (message.role === 'assistant' && message.content) {
            // 详细记录系统生成的消息类型
            if (message.type === 'follow_up' || message.type === 'function_call' || message.type === 'tool_response') {
              console.log(`🚫 跳过系统生成消息 [类型: ${message.type}]`);
              continue;
            }
            
            let content = message.content;
            
            // 如果是字符串，检查是否为系统消息
            if (typeof content === 'string') {
              if (content.includes('"msg_type"') || content.includes('generate_answer_finish')) {
                console.log('🚫 跳过系统消息 [包含特殊标识]');
                continue;
              }
              
              if (content.trim().length > 0) {
                console.log(`✅ 找到有效助手回复 [类型: ${message.type || 'answer'}]`);
                return content;
              }
            }
            
            // 如果是对象，尝试提取文本内容
            if (typeof content === 'object' && content !== null && content.text) {
              console.log(`✅ 找到助手回复（对象.text格式）[类型: ${message.type || 'answer'}]`);
              return content.text;
            }
          }
        }
      }
      
      throw new Error('未找到助手回复');
      
    } catch (error) {
      console.error('获取对话消息失败:', error);
      throw error;
    }
  },

  // 根据chat.js模式重构的轮询方法
  async pollChatStatus(conversationId, chatId, maxAttempts = 30, delay = 2000) {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        console.log(`轮询第${attempt}次，检查聊天状态...`);
        
        const statusResponse = await new Promise((resolve, reject) => {
          wx.request({
            url: `https://api.coze.cn/v3/chat/retrieve?conversation_id=${conversationId}&chat_id=${chatId}`,
            method: 'GET',
            header: {
              'Authorization': 'Bearer pat_Pl96oNjNGhN762CFNfwS3JFpJaW7MpK85Mjdp2aQlJ6zU91eBSfBor4yZmbdcv71',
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

  // 发送体质信息给Agent获取开场白 - 采用chat.js模式
  async sendConstitutionToAgent() {
    try {
      if (this.data.agentInitialized) {
        return; // 已经初始化过了
      }

      // 显示加载状态
      wx.showLoading({
        title: 'Agent准备中...',
        mask: true
      });

      console.log('🆕 使用统一API调用初始化Agent，传入体质信息:', this.data.userConstitution);
      
      // 🔑 关键：使用与chat.js相同的调用方式，isInitialMessage = true
      const welcomeContent = await this.callCozeAgent(this.data.userConstitution, true);
      
      // 确保welcomeContent是字符串
      let safeContent = welcomeContent;
      if (typeof welcomeContent !== 'string') {
        console.warn('初始化API返回非字符串内容:', welcomeContent);
        console.warn('内容类型:', typeof welcomeContent);
        safeContent = welcomeContent?.text || welcomeContent?.content || '您好！我是您的中医体质养生助手。';
      }
      
      console.log('初始化最终使用的内容:', safeContent);
      
      // 标记Agent已初始化
      this.setData({
        agentInitialized: true
      });
      
      // 记录当前用户消息
      this.currentUserMessage = this.data.userConstitution;
      
      // 添加Agent消息到界面
      const agentMessage = {
        role: 'assistant',
        content: safeContent,
        time: this.formatTime(new Date())
      };

      this.setData({
        messages: [agentMessage]
      });

      // 保存聊天记录
      await this.saveHealthChatRecord(this.data.userConstitution, safeContent);

      wx.hideLoading();

      // 滚动到底部
      this.scrollToBottom();

    } catch (error) {
      console.error('发送体质信息失败:', error);
      wx.hideLoading();
      // 参考chat.js：初始化失败时提供友好的提示，但不重置状态
      wx.showToast({
        title: 'AI服务暂时不可用，请稍后重试',
        icon: 'none',
        duration: 2000
      });
    }
  },

  // 处理页面来源
  handlePageSource(from) {
    const sourceMap = {
      'direct': '直接访问',
      'homepage': '从主页进入',
      'navigation': '从导航进入'
    };
    
    console.log(`页面来源: ${sourceMap[from] || from}`);
    
    // 根据来源可以添加不同的处理逻辑
    // 例如显示不同的欢迎消息或初始化不同的对话状态
  },

  // 输入框内容变化
  onInputChange(e) {
    this.setData({
      inputText: e.detail.value
    });
  },

  // 发送消息
  async sendMessage() {
    const message = this.data.inputText.trim();
    
    if (!message) {
      wx.showToast({
        title: '请输入消息内容',
        icon: 'none',
        duration: 1500
      });
      return;
    }

    if (this.data.isSending) {
      wx.showToast({
        title: '消息发送中...',
        icon: 'none',
        duration: 1000
      });
      return;
    }

    // 检查Agent是否已初始化
    if (!this.data.agentInitialized || !this.data.conversationId) {
      console.log('🔄 Agent未初始化或缺少conversation_id，尝试重新初始化...');
      
      // 尝试重新初始化Agent
      try {
        await this.initializeAgent();
        
        // 初始化后再次检查
        if (!this.data.agentInitialized || !this.data.conversationId) {
          wx.showToast({
            title: 'Agent初始化失败，请稍后重试',
            icon: 'none'
          });
          return;
        }
      } catch (error) {
        console.error('重新初始化Agent失败:', error);
        wx.showToast({
          title: 'Agent未准备好，请稍后重试',
          icon: 'none'
        });
        return;
      }
    }

    // 添加用户消息到消息列表
    const userMessage = {
      role: 'user',
      content: message,
      time: this.formatTime(new Date())
    };

    const updatedMessages = [...this.data.messages, userMessage];
    
    this.setData({
      messages: updatedMessages,
      inputText: '',
      isSending: true
    });

    // 滚动到底部
    this.scrollToBottom();

    try {
      // 发送消息给Agent
      await this.sendMessageToAgent(message);
    } catch (error) {
      console.error('发送消息失败:', error);
      this.setData({
        isSending: false
      });
      
      // 参考chat.js：统一的错误处理，不轻易重置对话状态
      if (error.message.includes('网络不稳定') || 
          error.message.includes('对话已失效') || 
          error.message.includes('重新建立对话失败')) {
        wx.showToast({
          title: '网络不稳定，请重试',
          icon: 'none',
          duration: 2000
        });
      } else {
        wx.showToast({
          title: 'AI回复失败，请稍后再试',
          icon: 'none'
        });
      }
    }
  },

  // 🔑 采用chat.js的成功模式：发送消息给Agent
  async sendMessageToAgent(message) {
    try {
      console.log('💬 发送消息给Agent:', {
        message: message,
        currentConversationId: this.data.conversationId,
        agentInitialized: this.data.agentInitialized
      });
      
      // 🔧 解决上下文丢失问题：在后续对话中包含体质信息
      let contextualMessage = message;
      if (this.data.userConstitution && this.data.userConstitution !== '平和') {
        contextualMessage = `我的体质是${this.data.userConstitution}，${message}`;
        console.log('🔄 添加体质上下文:', contextualMessage);
      }
      
      // 🔑 关键：使用与chat.js相同的调用方式，isInitialMessage = false
      const replyContent = await this.callCozeAgent(contextualMessage, false);
      
      // 确保replyContent是字符串
      let safeContent = replyContent;
      if (typeof replyContent !== 'string') {
        console.warn('API返回非字符串内容:', replyContent);
        console.warn('内容类型:', typeof replyContent);
        safeContent = replyContent?.text || replyContent?.content || '抱歉，我暂时无法回复您的消息。';
      }
      
      console.log('最终使用的回复内容:', safeContent);
      
      // 添加Agent消息到界面
      const agentMessage = {
        role: 'assistant',
        content: safeContent,
        time: this.formatTime(new Date())
      };

      const updatedMessages = [...this.data.messages, agentMessage];
      
      this.setData({
        messages: updatedMessages,
        isSending: false
      });

      // 保存聊天记录
      await this.saveHealthChatRecord(message, safeContent);
      
      // 滚动到底部
      this.scrollToBottom();
      
    } catch (error) {
      console.error('发送消息给Agent失败:', error);
      
      // 显示错误提示
      this.setData({
        isSending: false
      });
      
      // 参考chat.js的处理方式：统一的错误处理
      if (error.message.includes('网络不稳定') || 
          error.message.includes('对话已失效') || 
          error.message.includes('重新建立对话失败')) {
        wx.showToast({
          title: '网络不稳定，请重试',
          icon: 'none',
          duration: 2000
        });
      } else {
        wx.showToast({
          title: 'AI回复失败，请稍后再试',
          icon: 'none'
        });
      }
      
      throw error;
    }
  },





  // 保存健康聊天记录到LeanCloud
  async saveHealthChatRecord(userMessage, botReply) {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        console.log('用户未登录，无法保存聊天记录');
        return;
      }

      const HealthChatRecord = AV.Object.extend('HealthChatRecord');
      const healthChatRecord = new HealthChatRecord();
      healthChatRecord.set('user', currentUser);
      healthChatRecord.set('userMessage', userMessage);
      healthChatRecord.set('botReply', botReply);
      healthChatRecord.set('chatTime', new Date());

      await healthChatRecord.save();
      console.log('健康聊天记录已保存到LeanCloud');

    } catch (error) {
      console.error('保存健康聊天记录失败:', error);
    }
  },

  // 格式化时间
  formatTime(date) {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  },

  // 滚动到底部
  scrollToBottom() {
    setTimeout(() => {
      const query = wx.createSelectorQuery().in(this);
      query.select('.chat-messages').scrollOffset((res) => {
        if (res) {
          this.setData({
            scrollTop: res.scrollHeight
          });
        }
      }).exec();
    }, 100);
  },

  // 滚动到底部事件
  onScrollToLower() {
    console.log('滚动到底部');
  },

  // 加号按钮点击 - 显示上传确认弹窗
  onAddButtonTap() {
    console.log('点击加号按钮，显示上传确认弹窗');
    
    this.setData({
      showUploadPopup: true
    });
  },

  // 关闭上传弹窗
  closeUploadPopup() {
    console.log('关闭上传弹窗');
    
    this.setData({
      showUploadPopup: false
    });
  },

  // 获取用户所有MealRecord数据
  async getUserMealRecords() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        console.log('用户未登录，无法获取餐食数据');
        return [];
      }

      // 查询用户所有的MealRecord记录
      const MealRecord = AV.Object.extend('MealRecord');
      const query = new AV.Query(MealRecord);
      query.equalTo('user', currentUser);
      query.descending('createdAt'); // 按创建时间倒序
      query.limit(100); // 限制最多100条记录

      const mealRecords = await query.find();
      console.log('获取到的餐食记录数量:', mealRecords.length);
      
      return mealRecords;
    } catch (error) {
      console.error('获取用户餐食记录失败:', error);
      return [];
    }
  },

  // 格式化MealRecord数据为指定格式
  formatMealRecordsForAgent(mealRecords) {
    const formattedData = mealRecords.map(record => {
      const kindandcook = record.get('kindandcook') || '暂无数据';
      const createdAt = record.get('createdAt');
      
      // 格式化时间为 YYYY-MM-DD HH:mm:ss 格式
      const formattedTime = createdAt ? 
        createdAt.toISOString().slice(0, 19).replace('T', ' ') : 
        '时间未知';
      
      return {
        "食物与烹饪": kindandcook,
        "进食时间": formattedTime
      };
    });

    console.log('格式化后的餐食数据:', formattedData);
    return formattedData;
  },

  // 确认上传饮食数据
  async confirmUpload() {
    console.log('确认上传饮食数据');
    
    // 关闭弹窗
    this.setData({
      showUploadPopup: false
    });

    // 显示获取数据中状态
    wx.showLoading({
      title: '获取饮食数据中...',
      mask: true
    });

    try {
      // 获取用户所有餐食记录
      const mealRecords = await this.getUserMealRecords();
      
      if (mealRecords.length === 0) {
        wx.hideLoading();
        wx.showToast({
          title: '暂无餐食数据可上传',
          icon: 'none',
          duration: 2000
        });
        return;
      }

      // 格式化数据
      const formattedData = this.formatMealRecordsForAgent(mealRecords);
      
      // 构建发送给Agent的消息
      const mealDataMessage = `我想上传我的饮食数据，请帮我分析：\n${JSON.stringify(formattedData, null, 2)}`;
      
      wx.hideLoading();
      
      // 显示成功提示
      wx.showToast({
        title: '数据准备完成！',
        icon: 'success',
        duration: 1500
      });

      // 添加用户消息到消息列表
      const userMessage = {
        role: 'user',
        content: '已上传我的饮食数据，请帮我分析',
        time: this.formatTime(new Date())
      };

      const updatedMessages = [...this.data.messages, userMessage];
      
      this.setData({
        messages: updatedMessages,
        isSending: true
      });

      // 滚动到底部
      this.scrollToBottom();

      // 发送格式化的数据给Agent
      await this.sendMealDataToAgent(mealDataMessage);

    } catch (error) {
      console.error('上传饮食数据失败:', error);
      wx.hideLoading();
      wx.showToast({
        title: '上传失败，请稍后重试',
        icon: 'none',
        duration: 2000
      });
    }
  },

  // 发送餐食数据给Agent
  async sendMealDataToAgent(mealDataMessage) {
    try {
      console.log('发送餐食数据给Agent:', mealDataMessage.substring(0, 200) + '...');
      
      // 检查Agent是否已初始化
      if (!this.data.agentInitialized || !this.data.conversationId) {
        console.log('Agent未初始化，尝试重新初始化...');
        await this.initializeAgent();
        
        if (!this.data.agentInitialized || !this.data.conversationId) {
          throw new Error('Agent初始化失败');
        }
      }

      // 调用Agent API
      const replyContent = await this.callCozeAgent(mealDataMessage, false);
      
      // 确保replyContent是字符串
      let safeContent = replyContent;
      if (typeof replyContent !== 'string') {
        console.warn('API返回非字符串内容:', replyContent);
        safeContent = replyContent?.text || replyContent?.content || '已收到您的饮食数据，正在分析中...';
      }
      
      // 添加Agent消息到界面
      const agentMessage = {
        role: 'assistant',
        content: safeContent,
        time: this.formatTime(new Date())
      };

      const updatedMessages = [...this.data.messages, agentMessage];
      
      this.setData({
        messages: updatedMessages,
        isSending: false
      });

      // 保存聊天记录
      await this.saveHealthChatRecord('已上传我的饮食数据，请帮我分析', safeContent);
      
      // 滚动到底部
      this.scrollToBottom();
      
    } catch (error) {
      console.error('发送餐食数据给Agent失败:', error);
      
      this.setData({
        isSending: false
      });
      
      // 添加错误提示消息
      const errorMessage = {
        role: 'assistant',
        content: '抱歉，分析您的饮食数据时出现了问题，请稍后重试。',
        time: this.formatTime(new Date())
      };

      const updatedMessages = [...this.data.messages, errorMessage];
      this.setData({
        messages: updatedMessages
      });
      
      this.scrollToBottom();
      
      wx.showToast({
        title: 'AI分析失败，请重试',
        icon: 'none',
        duration: 2000
      });
    }
  },

  // 取消上传
  cancelUpload() {
    console.log('取消上传饮食数据');
    
    // 关闭弹窗
    this.setData({
      showUploadPopup: false
    });

    // 显示取消提示（可选，也可以不显示提示直接关闭）
    // wx.showToast({
    //   title: '已取消上传',
    //   icon: 'none',
    //   duration: 1500
    // });
  },



  // 拍照
  takePhoto() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['camera'],
      success: (res) => {
        console.log('拍照成功', res);
        wx.showToast({
          title: '图片功能开发中',
          icon: 'none'
        });
      },
      fail: () => {
        wx.showToast({
          title: '拍照失败',
          icon: 'none'
        });
      }
    });
  },

  // 从相册选择
  chooseFromAlbum() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album'],
      success: (res) => {
        console.log('选择图片成功', res);
        wx.showToast({
          title: '图片功能开发中',
          icon: 'none'
        });
      },
      fail: () => {
        wx.showToast({
          title: '选择图片失败',
          icon: 'none'
        });
      }
    });
  },

  // 显示表情
  showEmoji() {
    wx.showToast({
      title: '表情功能开发中',
      icon: 'none'
    });
  },

  // 显示更多选项
  showMoreOptions() {
    wx.showToast({
      title: '更多功能开发中',
      icon: 'none'
    });
  },



  // 底部导航点击事件
  onNavTap(e) {
    const nav = e.currentTarget.dataset.nav;
    console.log('点击导航:', nav);
    
    switch(nav) {
      case 'home':
        // 返回主页 - 由于是从homepage通过navigateTo跳转过来的，使用navigateBack返回
        console.log('返回主页');
        wx.navigateBack({
          delta: 1, // 返回上一页面
          success: () => {
            console.log('成功返回主页');
          },
          fail: (err) => {
            console.error('返回主页失败，尝试重定向:', err);
            // 如果navigateBack失败，使用redirectTo
            wx.redirectTo({
              url: '/pages/homepage/homepage'
            });
          }
        });
        break;
      case 'agent':
        // 当前页面，显示提示
        wx.showToast({
          title: '当前已在养生助手',
          icon: 'none',
          duration: 1500
        });
        break;
      case 'community':
        // 跳转到论坛页面
        wx.navigateTo({
          url: '/pages/forum/forum'
        });
        break;
      case 'my':
        // 跳转到我的页面
        wx.navigateTo({
          url: '/pages/my/my',
          success: () => {
            console.log('跳转到我的页面成功');
          },
          fail: (error) => {
            console.error('跳转到我的页面失败:', error);
            wx.showToast({
              title: '跳转失败',
              icon: 'none',
              duration: 1500
            });
          }
        });
        break;
      default:
        console.log('未知的导航项:', nav);
    }
  },

  // 页面分享
  onShareAppMessage() {
    return {
      title: 'MoodBite - 您的私人中医情绪饮食助手',
      path: '/pages/healthchat/healthchat',
      imageUrl: '/images/robot1.png'
    };
  }
});
