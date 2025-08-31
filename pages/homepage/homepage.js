const AV = getApp().globalData.AV || require('../../libs/av-core-min.js');

Page({
  data: {
    // 天数列表
    dayList: [
      { day: 1, label: 'DAY1' },
      { day: 2, label: 'DAY2' },
      { day: 3, label: 'DAY3' },
      { day: 4, label: 'DAY4' },
      { day: 5, label: 'DAY5' },
      { day: 6, label: 'DAY6' },
      { day: 7, label: 'DAY7' }
    ],
    currentDay: 1, // 默认显示DAY1 (与图片一致)
    currentDayLabel: 'DAY1',
    currentScore: 0, // 当前分数 (与图片一致)
    currentCheckCount: 1, // 当前打卡次数 (0-3) 设置为1以显示部分进度环
    // 滑动相关
    startX: 0,
    startY: 0,
    // 进度环相关
    progressPercent: 0,
    progressClass: 'progress-0',
    showProgressAnimation: false,
    // 心情选择相关
    moodList: [
      { value: 'happy', image: '/images/happy.png' },
      { value: 'sad', image: '/images/sad.png' },
      { value: 'angry', image: '/images/angry.png' },
      { value: 'peace', image: '/images/peace.png' },
      { value: 'anxious', image: '/images/anxious.png' }
    ],
    selectedMood: '', // 当前选中的心情
    // 弹窗相关
    showGoodDayPopup: false, // 显示"Have a Good Day"弹窗
    showEmotionReasonPopup: false, // 显示情绪原因选择弹窗
    showDietHealthPopup: false, // 显示饮食健康分低弹窗
    showDietGreaterPopup: false, // 显示饮食提交次数多于情绪的弹窗
    showEmotionGreaterPopup: false, // 显示情绪提交次数多于饮食的弹窗
    currentEmotionType: '', // 当前选择的情绪类型 (angry/sad/anxious)
    emotionReasons: [], // 情绪原因选项
    selectedReasons: [], // 已选择的原因
    pendingSubmissionPopupCheck: false, // 是否需要在后续检查提交次数弹窗
    
    // 情绪原因数据配置
    emotionReasonsData: {
      angry: [
        { id: 'work_pressure', text: '工作学习压力' },
        { id: 'weather', text: '怪就怪天气' },
        { id: 'sleep', text: '睡不够(～___～)zzz' },
        { id: 'others', text: '其他' }
      ],
      sad: [
        { id: 'work_pressure', text: '工作学习压力' },
        { id: 'weather', text: '怪就怪天气' },
        { id: 'sleep', text: '睡不够(～___～)zzz' },
        { id: 'others', text: '其他' }
      ],
      anxious: [
        { id: 'work_pressure', text: '工作学习压力' },
        { id: 'weather', text: '怪就怪天气' },
        { id: 'sleep', text: '睡不够(～___～)zzz' },
        { id: 'others', text: '其他' }
      ]
    },

    // 图表相关数据
    chartDays: ['DAY1', 'DAY2', 'DAY3', 'DAY4', 'DAY5', 'DAY6', 'DAY7'],
    emotionScores: [0, 0, 0, 0, 0, 0, 0], // 7天心情分数
    dietScores: [0, 0, 0, 0, 0, 0, 0], // 7天饮食分数
    chartWidth: 0,
    chartHeight: 0,
    
    // 图表状态标志
    isInitializingChart: false,
    isRefreshingChart: false,

    // 当餐分析数据
    currentMealAnalysis: {
      kindandcook: '', // 食物种类和烹饪方式
      natureandbodycondition: '', // 中医属性和适合体质
      nextmealsuggestion: '' // 下一餐建议
    },
    hasMealData: false, // 是否有餐食数据

    // 知识速递轮播图相关数据
    knowledgeImages: [
      '/images/knowledge1.jpg',
      '/images/knowledge2.jpg',
      '/images/knowledge3.jpg',
      '/images/knowledge4.jpg',
      '/images/knowledge5.jpg'
    ],
    currentKnowledgeIndex: 0, // 当前显示的图片索引
    knowledgeTimer: null // 轮播定时器
  },

  onLoad() {
    console.log('首页加载完成');
    
    // 初始化图表数据（设置默认值）
    this.setData({
      emotionScores: [0, 0, 0, 0, 0, 0, 0],
      dietScores: [0, 0, 0, 0, 0, 0, 0]
    });
    
    // 加载基础数据
    this.loadMealData();
    
    // 加载最新餐食分析数据
    this.loadLatestMealAnalysis();
    
    // 页面加载时检查过期数据
    this.checkAndCleanExpiredData();
    
    // 加载今日心情选择
    this.loadTodayMood();
    
    // 预加载图表数据（但不绘制，等Canvas初始化完成）
    this.loadChartData();
    
    // 启动知识速递轮播图
    this.startKnowledgeCarousel();
  },

  onReady() {
    console.log('页面渲染完成');
    
    // 页面渲染完成后更新环形进度条
    this.updateProgressRing();
    
    // 延迟初始化图表，确保DOM完全渲染
    setTimeout(() => {
      console.log('开始延迟初始化图表...');
      if (this.initChart && !this.isInitializingChart && !this.canvasCtx) {
        this.initChart();
      } else {
        console.log('跳过图表初始化:', {
          hasInitMethod: !!this.initChart,
          isInitializing: !!this.isInitializingChart,
          hasCanvasCtx: !!this.canvasCtx
        });
      }
    }, 500); // 增加延迟时间，确保DOM完全渲染
  },

  onUnload() {
    // 页面卸载时清除轮播定时器
    this.stopKnowledgeCarousel();
  },

  onHide() {
    // 页面隐藏时停止轮播
    this.stopKnowledgeCarousel();
  },

  onShow() {
    console.log('=== onShow 方法被调用 ===');
    
    // 页面显示时重新启动轮播
    this.startKnowledgeCarousel();
    
    // 检查是否需要显示提交次数弹窗（从chat页面返回时）
    const localPendingCheck = wx.getStorageSync('pendingSubmissionPopupCheck');
    const dataPendingCheck = this.data.pendingSubmissionPopupCheck;
    
    console.log('本地存储pendingSubmissionPopupCheck:', localPendingCheck);
    console.log('页面数据pendingSubmissionPopupCheck:', dataPendingCheck);
    
    if (localPendingCheck || dataPendingCheck) {
      console.log('从其他页面返回，检查是否需要显示提交次数弹窗');
      
      // 清除本地存储和页面状态
      wx.removeStorageSync('pendingSubmissionPopupCheck');
      this.setData({
        pendingSubmissionPopupCheck: false
      });
      
      // 延迟一点时间，确保页面完全显示
      setTimeout(() => {
        console.log('延迟后开始执行checkAndShowSubmissionPopup');
        this.checkAndShowSubmissionPopup();
      }, 500);
    } else {
      console.log('无需检查提交次数弹窗');
    }
  },

  // ====== 当日提交次数比较功能 ======

  // 获取当前dayN的饮食提交成功次数（注意不是打卡成功次数）
  async getCurrentDayDietSubmissionCount() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        return 0;
      }

      // 查询当前dayN的MealRecord记录（所有提交记录，不仅仅是checkin=true的）
      const MealRecord = AV.Object.extend('MealRecord');
      const query = new AV.Query(MealRecord);
      query.equalTo('user', currentUser);
      query.equalTo('day', this.data.currentDay);

      const currentDayMealRecords = await query.find();
      console.log(`day${this.data.currentDay}饮食提交成功次数: ${currentDayMealRecords.length}`);
      
      return currentDayMealRecords.length;
    } catch (error) {
      console.error(`获取day${this.data.currentDay}饮食提交次数失败:`, error);
      return 0;
    }
  },

  // 获取当前dayN的情绪提交成功次数
  async getCurrentDayEmotionSubmissionCount() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        return 0;
      }

      // 查询当前dayN的EmotionRecord记录
      const EmotionRecord = AV.Object.extend('EmotionRecord');
      const query = new AV.Query(EmotionRecord);
      query.equalTo('user', currentUser);
      query.equalTo('day', this.data.currentDay);

      const currentDayEmotionRecords = await query.find();
      console.log(`day${this.data.currentDay}情绪提交成功次数: ${currentDayEmotionRecords.length}`);
      
      return currentDayEmotionRecords.length;
    } catch (error) {
      console.error(`获取day${this.data.currentDay}情绪提交次数失败:`, error);
      return 0;
    }
  },

  // 比较当前dayN的提交次数并决定是否显示弹窗
  async checkAndShowSubmissionPopup() {
    try {
      console.log(`=== 开始检查day${this.data.currentDay}的提交次数 ===`);
      
      const dietCount = await this.getCurrentDayDietSubmissionCount();
      const emotionCount = await this.getCurrentDayEmotionSubmissionCount();
      
      console.log(`day${this.data.currentDay}提交次数比较: 饮食 ${dietCount}, 情绪 ${emotionCount}`);
      
      // 只有在有提交记录的情况下才进行比较
      if (dietCount > 0 || emotionCount > 0) {
        if (dietCount > emotionCount) {
          // 饮食提交次数多于情绪提交次数，显示"太棒啦"弹窗
          console.log(`day${this.data.currentDay}: 饮食提交次数多于情绪提交次数，显示饮食完成弹窗`);
          this.setData({
            showDietGreaterPopup: true
          });
          console.log('饮食完成弹窗已设置为显示');
        } else if (emotionCount > dietCount) {
          // 情绪提交次数多于饮食提交次数，显示"恭喜解锁"弹窗
          console.log(`day${this.data.currentDay}: 情绪提交次数多于饮食提交次数，显示情绪完成弹窗`);
          this.setData({
            showEmotionGreaterPopup: true
          });
          console.log('情绪完成弹窗已设置为显示');
        } else {
          console.log(`day${this.data.currentDay}: 饮食和情绪提交次数相等，不显示弹窗`);
        }
      } else {
        console.log(`day${this.data.currentDay}: 暂无提交记录，不显示弹窗`);
      }
      
      console.log(`=== day${this.data.currentDay}提交次数检查完成 ===`);
    } catch (error) {
      console.error('检查提交次数失败:', error);
    }
  },

  // 关闭饮食提交次数多于情绪的弹窗
  closeDietGreaterPopup() {
    console.log('关闭饮食完成弹窗');
    this.setData({
      showDietGreaterPopup: false
    });
  },

  // 关闭情绪提交次数多于饮食的弹窗
  closeEmotionGreaterPopup() {
    console.log('关闭情绪完成弹窗');
    this.setData({
      showEmotionGreaterPopup: false
    });
  },

  // 从饮食完成弹窗跳转到心情记录（返回主页面）
  goToMoodRecord() {
    console.log('从饮食完成弹窗跳转到心情记录');
    
    // 关闭弹窗
    this.closeDietGreaterPopup();
    
    // 由于已经在主页面，只需要关闭弹窗即可
    // 可以添加一些视觉提示，比如滚动到心情选择区域
    wx.showToast({
      title: '请选择今日心情',
      icon: 'none',
      duration: 1500
    });
  },

  // 从情绪完成弹窗跳转到饮食打卡
  goToDietCheckin() {
    console.log('从情绪完成弹窗跳转到饮食打卡');
    
    // 关闭弹窗
    this.closeEmotionGreaterPopup();
    
    // 直接调用拍照上传功能，弹出选择照片的弹窗
    this.takePhoto();
  },

  // ====== 知识速递轮播图相关方法 ======

  // 启动知识速递轮播图
  startKnowledgeCarousel() {
    // 清除现有的定时器
    this.stopKnowledgeCarousel();
    
    // 设置新的定时器，每3秒切换一次
    this.setData({
      knowledgeTimer: setInterval(() => {
        this.nextKnowledgeImage();
      }, 3000)
    });
    
    console.log('知识速递轮播图已启动');
  },

  // 停止知识速递轮播图
  stopKnowledgeCarousel() {
    if (this.data.knowledgeTimer) {
      clearInterval(this.data.knowledgeTimer);
      this.setData({
        knowledgeTimer: null
      });
      console.log('知识速递轮播图已停止');
    }
  },

  // 切换到下一张知识图片
  nextKnowledgeImage() {
    const currentIndex = this.data.currentKnowledgeIndex;
    const totalImages = this.data.knowledgeImages.length;
    const nextIndex = (currentIndex + 1) % totalImages;
    
    this.setData({
      currentKnowledgeIndex: nextIndex
    });
    
    console.log(`知识速递轮播：从第${currentIndex + 1}张切换到第${nextIndex + 1}张`);
  },

  // 手动切换到指定的知识图片（可用于点击指示器）
  switchToKnowledgeImage(index) {
    if (index >= 0 && index < this.data.knowledgeImages.length) {
      this.setData({
        currentKnowledgeIndex: index
      });
      
      // 重新启动定时器
      this.startKnowledgeCarousel();
      
      console.log(`手动切换知识速递图片到第${index + 1}张`);
    }
  },

  // 选择天数
  selectDay(e) {
    const day = e.currentTarget.dataset.day;
    const dayLabel = `DAY${day}`;
    
    this.setData({
      currentDay: day,
      currentDayLabel: dayLabel
    });

    // 加载对应天数的数据
    this.loadMealData();
  },

  // 检查每日情绪提交限制
  async checkDailyEmotionSubmissionLimits() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        return { canSubmit: false, reason: 'not_logged_in' };
      }

      // 1. 检查时间限制：获取第一次情绪记录时间，检查是否超过23:59
      const firstSubmissionQuery = new AV.Query('EmotionRecord');
      firstSubmissionQuery.equalTo('user', currentUser);
      firstSubmissionQuery.equalTo('day', this.data.currentDay);
      firstSubmissionQuery.addAscending('createdAt');
      firstSubmissionQuery.limit(1);
      const firstSubmission = await firstSubmissionQuery.first();

      if (firstSubmission) {
        const firstSubmissionDate = firstSubmission.get('createdAt');
        const cutoffTime = new Date(firstSubmissionDate);
        cutoffTime.setHours(23, 59, 59, 999);
        
        const now = new Date();
        if (now > cutoffTime) {
          return { canSubmit: false, reason: 'time_expired' };
        }
      }

      // 2. 检查当天提交次数限制（最多3次）
      const todaySubmissionsQuery = new AV.Query('EmotionRecord');
      todaySubmissionsQuery.equalTo('user', currentUser);
      todaySubmissionsQuery.equalTo('day', this.data.currentDay);
      const todaySubmissionsCount = await todaySubmissionsQuery.count();

      if (todaySubmissionsCount >= 3) {
        return { canSubmit: false, reason: 'max_submissions' };
      }

      return { canSubmit: true, submissionCount: todaySubmissionsCount };
    } catch (error) {
      console.error('检查情绪提交限制失败:', error);
      return { canSubmit: false, reason: 'error' };
    }
  },

  // 选择心情
  async selectMood(e) {
    try {
      const mood = e.currentTarget.dataset.mood;
      console.log('选择心情:', mood);
      
      // 检查情绪提交限制和时间
      const checkResult = await this.checkDailyEmotionSubmissionLimits();
      if (!checkResult.canSubmit) {
        if (checkResult.reason === 'time_expired') {
          wx.showModal({
            title: '提示',
            content: '今日情绪记录时间已过（23:59后），请明日再提交',
            showCancel: false,
            confirmText: '知道了'
          });
        } else if (checkResult.reason === 'max_submissions') {
          wx.showModal({
            title: '提示', 
            content: '今日已经到达最大情绪记录次数请明日再提交',
            showCancel: false,
            confirmText: '知道了'
          });
        }
        return;
      }
      
      this.setData({
        selectedMood: mood
      });

      // 可以在这里添加心情相关的处理逻辑
      this.handleMoodSelection(mood);
    } catch (error) {
      console.error('检查情绪提交限制失败:', error);
      wx.showToast({
        title: '系统错误，请重试',
        icon: 'none'
      });
    }
  },

  // 处理心情选择
  handleMoodSelection(mood) {
    const moodData = this.getMoodData(mood);

    console.log(`=== 心情选择处理开始 ===`);
    console.log(`选择的心情: ${mood}`);
    console.log(`心情数据: ${moodData.name} (${moodData.score}分)`);
    console.log(`当前页面显示的day: ${this.data.currentDay}`);

    // 检查是否为积极心情（开心或平静），如果是则显示"Have a Good Day"弹窗
    if (mood === 'happy' || mood === 'peace') {
      console.log('显示积极心情弹窗');
      this.setData({
        showGoodDayPopup: true
      });
    } else if (mood === 'angry' || mood === 'sad' || mood === 'anxious') {
      // 显示情绪原因选择弹窗
      console.log('显示情绪原因选择弹窗');
      this.showEmotionReasonDialog(mood);
    } else {
      // 其他心情显示普通Toast
      wx.showToast({
        title: `当前心情：${moodData.name}（${moodData.score}分）`,
        icon: 'none',
        duration: 1500
      });
    }

    // 保存到本地存储
    this.saveMoodToStorage(mood);
    
    // 同步到LeanCloud
    this.saveEmotionToLeanCloud(mood, moodData);
  },

  // 获取心情数据映射
  getMoodData(mood) {
    const moodMapping = {
      'happy': { name: '开心', score: 100 },
      'sad': { name: '伤心', score: 80 },
      'angry': { name: '生气', score: 60 },
      'anxious': { name: '焦虑', score: 70 },
      'peace': { name: '平静', score: 90 }
    };
    return moodMapping[mood] || { name: mood, score: 0 };
  },

  // 保存心情到本地存储
  saveMoodToStorage(mood) {
    try {
      const today = new Date().toISOString().split('T')[0]; // 获取今天的日期
      wx.setStorageSync(`mood_${today}`, mood);
      console.log('心情已保存到本地:', mood);
    } catch (error) {
      console.error('保存心情失败:', error);
    }
  },

  // 保存心情到LeanCloud
  async saveEmotionToLeanCloud(mood, moodData) {
    try {
      // 检查用户是否已登录
      const currentUser = AV.User.current();
      if (!currentUser) {
        console.log('用户未登录，无法保存心情到LeanCloud');
        return;
      }

      // 显示保存中状态
      wx.showLoading({
        title: '保存心情中...',
        mask: true
      });

      // 创建新的心情记录（提交限制检查已在selectMood中完成）
      const EmotionRecord = AV.Object.extend('EmotionRecord');
      const emotionRecord = new EmotionRecord();
      emotionRecord.set('user', currentUser);
      emotionRecord.set('emotion', moodData.name);
      emotionRecord.set('emotionscore', moodData.score);
      emotionRecord.set('day', this.data.currentDay); // 记录当前选择的天数
      emotionRecord.set('recordTime', new Date());
      emotionRecord.set('emotionreasons', null); // 初始化emotionreasons字段，等待用户选择情绪原因后再更新

      // 保存到LeanCloud
      await emotionRecord.save();

      // 更新用户心情分数统计（传入当前day参数）
      await this.updateUserEmotionScore(moodData.score, this.data.currentDay);

      wx.hideLoading();
      console.log('心情已同步到LeanCloud:', moodData);
      console.log(`=== 心情记录保存完成 ===`);

      // 获取当前day的提交次数并显示
      const emotionQuery = new AV.Query('EmotionRecord');
      emotionQuery.equalTo('user', currentUser);
      emotionQuery.equalTo('day', this.data.currentDay);
      const currentCount = await emotionQuery.count();
      
      wx.showToast({
        title: `心情记录成功 ${currentCount}/3`,
        icon: 'success',
        duration: 1500
      });

      // 检查是否需要执行周期重置
      await this.checkAndExecuteEmotionWeeklyResetIfNeeded();

      // 设置标记，表示需要在后续检查提交次数弹窗
      // 如果是积极情绪（开心或平静），立即检查；如果是负面情绪，等待情绪原因弹窗关闭后再检查
      if (mood === 'happy' || mood === 'peace') {
        // 积极情绪可以立即检查提交次数弹窗
        setTimeout(() => {
          this.checkAndShowSubmissionPopup();
        }, 500); // 延迟500ms确保数据保存完成
      } else {
        // 负面情绪需要等待情绪原因弹窗处理完毕后再检查
        this.setData({
          pendingSubmissionPopupCheck: true
        });
        // 同时保存到本地存储，防止状态丢失
        wx.setStorageSync('pendingSubmissionPopupCheck', true);
        console.log('设置pendingSubmissionPopupCheck为true，等待情绪原因弹窗关闭后检查');
      }

    } catch (error) {
      wx.hideLoading();
      console.error('保存心情到LeanCloud失败:', error);
      wx.showToast({
        title: '心情保存失败',
        icon: 'none',
        duration: 2000
      });
    }
  },

  // 检查是否需要执行情绪周期重置（当day7的提交已达上限时）
  async checkAndExecuteEmotionWeeklyResetIfNeeded() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) return;

      // 检查day7的提交次数
      const emotionQuery = new AV.Query('EmotionRecord');
      emotionQuery.equalTo('user', currentUser);
      emotionQuery.equalTo('day', 7);
      const day7Count = await emotionQuery.count();

      console.log(`情绪Day7提交次数: ${day7Count}`);

      // 如果day7已经提交了3次（达到上限），则执行重置
      if (day7Count >= 3) {
        console.log('情绪Day7已达提交上限，执行周期重置...');
        await this.executeEmotionWeeklyReset();
        
        // 重置后，将当前页面切换到day1
        this.setData({
          currentDay: 1,
          currentDayLabel: 'DAY1'
        });
        
        // 重新加载数据
        await this.loadMealData();
        
        // 显示重置完成提示
        wx.showModal({
          title: '情绪记录周期完成',
          content: '恭喜您完成了7天的情绪记录！系统已自动开始新的一轮挑战。',
          showCancel: false,
          confirmText: '开始新挑战'
        });
      }
    } catch (error) {
      console.error('检查情绪周期重置失败:', error);
    }
  },

  // 执行情绪周期重置
  async executeEmotionWeeklyReset() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) return;

      console.log('开始执行情绪7天周期重置...');

      // 1. 清零UserScoreEmotion所有分数
      const scoreQuery = new AV.Query('UserScoreEmotion');
      scoreQuery.equalTo('user', currentUser);
      const scoreRecord = await scoreQuery.first();
      
      if (scoreRecord) {
        for (let day = 1; day <= 7; day++) {
          scoreRecord.set(`day${day}`, 0);
        }
        await scoreRecord.save();
        console.log('UserScoreEmotion数据已清零');
      }

      // 2. 删除所有EmotionRecord记录（清空历史记录）
      const emotionQuery = new AV.Query('EmotionRecord');
      emotionQuery.equalTo('user', currentUser);
      const allEmotionRecords = await emotionQuery.find();
      
      for (const record of allEmotionRecords) {
        await record.destroy();
      }
      console.log(`删除了${allEmotionRecords.length}条EmotionRecord记录`);

      console.log('情绪7天周期重置完成');

    } catch (error) {
      console.error('执行情绪周期重置失败:', error);
      throw error;
    }
  },

  // 加载今日心情选择
  async loadTodayMood() {
    try {
      // 优先从LeanCloud加载
      await this.loadTodayMoodFromLeanCloud();
    } catch (error) {
      console.error('从LeanCloud加载今日心情失败，尝试从本地存储加载:', error);
      // 如果LeanCloud加载失败，尝试从本地存储加载
      try {
        const today = new Date().toISOString().split('T')[0];
        const savedMood = wx.getStorageSync(`mood_${today}`);
        if (savedMood) {
          this.setData({
            selectedMood: savedMood
          });
          console.log('已从本地存储加载今日心情:', savedMood);
        }
      } catch (localError) {
        console.error('从本地存储加载今日心情失败:', localError);
      }
    }
  },

  // 从LeanCloud加载今日心情
  async loadTodayMoodFromLeanCloud() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        console.log('用户未登录，无法从LeanCloud加载心情');
        return;
      }

      // 获取今天的日期范围
      const today = new Date();
      const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

      // 查询今天的心情记录
      const EmotionRecord = AV.Object.extend('EmotionRecord');
      const query = new AV.Query(EmotionRecord);
      query.equalTo('user', currentUser);
      query.greaterThanOrEqualTo('createdAt', startOfDay);
      query.lessThan('createdAt', endOfDay);

             const todayEmotionRecords = await query.find();
 
       if (todayEmotionRecords.length > 0) {
         // 如果今天有心情记录，显示最近一次的心情
         const latestRecord = todayEmotionRecords[todayEmotionRecords.length - 1];
         const emotion = latestRecord.get('emotion');
         const emotionScore = latestRecord.get('emotionscore');
         
         // 根据中文名称反向查找对应的mood值
         const moodValue = this.getMoodValueByName(emotion);
         
         this.setData({
           selectedMood: moodValue
         });
         
         console.log(`已从LeanCloud加载今日心情: ${emotion} ${emotionScore}分 (今日第${todayEmotionRecords.length}次记录)`);
       }

    } catch (error) {
      console.error('从LeanCloud加载今日心情失败:', error);
      throw error;
    }
  },

  // 根据中文心情名称获取对应的mood值
  getMoodValueByName(emotionName) {
    const nameToMoodMap = {
      '开心': 'happy',
      '伤心': 'sad',
      '生气': 'angry',
      '焦虑': 'anxious',
      '平静': 'peace'
    };
    return nameToMoodMap[emotionName] || '';
  },

  // 关闭"Have a Good Day"弹窗
  closeGoodDayPopup() {
    console.log('关闭积极心情弹窗');
    this.setData({
      showGoodDayPopup: false
    });
  },

  // 显示情绪原因选择弹窗
  showEmotionReasonDialog(emotionType) {
    const reasons = this.data.emotionReasonsData[emotionType] || [];
    
    // 为每个选项添加选中状态
    const reasonsWithState = reasons.map(reason => ({
      ...reason,
      checked: false
    }));
    
    this.setData({
      showEmotionReasonPopup: true,
      currentEmotionType: emotionType,
      emotionReasons: reasonsWithState,
      selectedReasons: [] // 重置选择
    });
    
    console.log('弹窗初始化 - emotionReasons:', reasonsWithState);
  },

  // 关闭情绪原因弹窗
  closeEmotionReasonPopup() {
    console.log('关闭情绪原因弹窗');
    
    // 如果用户选择了情绪原因，自动保存
    const { currentEmotionType, selectedReasons, pendingSubmissionPopupCheck } = this.data;
    if (selectedReasons.length > 0 && currentEmotionType) {
      this.saveEmotionReasonsToLeanCloud(currentEmotionType, selectedReasons);
      
      // 显示保存提示
      wx.showToast({
        title: `已记录${this.getEmotionTypeName(currentEmotionType)}原因`,
        icon: 'success',
        duration: 1500
      });
    }
    
    this.setData({
      showEmotionReasonPopup: false,
      currentEmotionType: '',
      emotionReasons: [],
      selectedReasons: []
    });

    // 检查是否需要显示提交次数弹窗
    if (pendingSubmissionPopupCheck) {
      console.log('情绪原因弹窗已关闭，检查是否需要显示提交次数弹窗');
      
      // 清除本地存储和页面状态
      wx.removeStorageSync('pendingSubmissionPopupCheck');
      this.setData({
        pendingSubmissionPopupCheck: false
      });
      
      // 延迟一点时间，确保情绪原因弹窗完全关闭
      setTimeout(() => {
        this.checkAndShowSubmissionPopup();
      }, 300);
    }
  },

  // 切换情绪原因选择
  toggleEmotionReason(e) {
    const reasonId = e.currentTarget.dataset.id;
    console.log('点击选项:', reasonId);
    
    // 更新emotionReasons中的checked状态
    const updatedReasons = this.data.emotionReasons.map(reason => {
      if (reason.id === reasonId) {
        return {
          ...reason,
          checked: !reason.checked
        };
      }
      return reason;
    });
    
    // 生成选中的ID数组
    const newSelectedReasons = updatedReasons
      .filter(reason => reason.checked)
      .map(reason => reason.id);
    
    console.log('更新后的状态:', {
      reasonId,
      updatedReasons: updatedReasons.map(r => ({id: r.id, checked: r.checked})),
      selectedReasons: newSelectedReasons
    });
    
    this.setData({
      emotionReasons: updatedReasons,
      selectedReasons: newSelectedReasons
    });
  },

  // 获取情绪类型中文名称
  getEmotionTypeName(emotionType) {
    const typeNames = {
      'angry': '生气',
      'sad': '伤心', 
      'anxious': '焦虑'
    };
    return typeNames[emotionType] || emotionType;
  },

  // 保存情绪原因到LeanCloud
  async saveEmotionReasonsToLeanCloud(emotionType, selectedReasons) {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        console.log('用户未登录，无法保存情绪原因');
        return;
      }

      // 查找今天最新的EmotionRecord记录
      const today = new Date();
      const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

      const EmotionRecord = AV.Object.extend('EmotionRecord');
      const query = new AV.Query(EmotionRecord);
      query.equalTo('user', currentUser);
      query.greaterThanOrEqualTo('createdAt', startOfDay);
      query.lessThan('createdAt', endOfDay);
      query.descending('createdAt'); // 按创建时间倒序，获取最新的记录
      
      const latestRecord = await query.first();
      
      if (latestRecord) {
        // 构建情绪原因对象
        const emotionReasonsData = {
          emotionType: emotionType,
          reasons: selectedReasons,
          timestamp: new Date()
        };
        
        // 更新EmotionRecord的emotionreasons字段
        latestRecord.set('emotionreasons', emotionReasonsData);
        await latestRecord.save();
        
        console.log('情绪原因已保存到EmotionRecord的emotionreasons字段:', emotionType, selectedReasons);
      } else {
        console.error('未找到今天的EmotionRecord记录，无法保存情绪原因');
      }

    } catch (error) {
      console.error('保存情绪原因失败:', error);
    }
  },

  // 聊天功能 - 跳转到聊天页面（从情绪弹窗）
  goToChat() {
    console.log('从情绪原因弹窗跳转到聊天页面');
    
    // 手动处理弹窗关闭，但不触发提交次数检查（保持标记状态，等返回时再检查）
    const { currentEmotionType, selectedReasons } = this.data;
    if (selectedReasons.length > 0 && currentEmotionType) {
      this.saveEmotionReasonsToLeanCloud(currentEmotionType, selectedReasons);
      
      // 显示保存提示
      wx.showToast({
        title: `已记录${this.getEmotionTypeName(currentEmotionType)}原因`,
        icon: 'success',
        duration: 1500
      });
    }
    
    // 使用本地存储保存待检查状态，防止页面状态丢失
    wx.setStorageSync('pendingSubmissionPopupCheck', true);
    console.log('已保存pendingSubmissionPopupCheck到本地存储');
    
    // 关闭情绪原因弹窗，但保持 pendingSubmissionPopupCheck 状态不变
    this.setData({
      showEmotionReasonPopup: false,
      currentEmotionType: '',
      emotionReasons: [],
      selectedReasons: []
      // 注意：不重置 pendingSubmissionPopupCheck，让它在返回主页面时触发检查
    });
    
    // 跳转到聊天页面
    wx.navigateTo({
      url: '/pages/chat/chat?from=emotion'
    });
  },

  // 聊天功能 - 从机器人图标跳转到聊天页面
  goToChatFromRobot() {
    console.log('点击机器人图标，跳转到聊天页面');
    
    // 跳转到聊天页面，传递来源参数
    wx.navigateTo({
      url: '/pages/chat/chat?from=robot'
    });
  },

  // 关闭饮食健康分低弹窗
  closeDietHealthPopup() {
    console.log('关闭饮食健康分低弹窗');
    this.setData({
      showDietHealthPopup: false
    });
  },

  // 聊天功能 - 从饮食健康分低弹窗跳转到聊天页面
  goToChatFromDiet() {
    console.log('从饮食健康分低弹窗跳转到聊天页面');
    
    // 关闭弹窗
    this.closeDietHealthPopup();
    
    // 跳转到聊天页面，传递饮食相关参数
    wx.navigateTo({
      url: '/pages/chat/chat?from=diet'
    });
  },



  // 更新用户心情分数
  async updateUserEmotionScore(score, currentDay) {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) return;

      console.log(`开始更新用户心情分数: 当前分数=${score}, 当前day=${currentDay}`);

      // 获取该天(currentDay)的所有心情记录
      const EmotionRecord = AV.Object.extend('EmotionRecord');
      const dayQuery = new AV.Query(EmotionRecord);
      dayQuery.equalTo('user', currentUser);
      dayQuery.equalTo('day', currentDay);
      
      const dayRecords = await dayQuery.find();
      console.log(`day${currentDay}的心情记录数量: ${dayRecords.length}`);

      // 过滤出有分数的记录
      const recordsWithScore = dayRecords.filter(record => {
        const recordScore = record.get('emotionscore');
        return recordScore !== undefined && recordScore !== null && !isNaN(recordScore);
      });

      console.log(`day${currentDay}有效的心情记录数量: ${recordsWithScore.length}`);

      // 计算该天的平均心情分数
      let dayAvgScore = 0;
      if (recordsWithScore.length > 0) {
        const scores = recordsWithScore.map(record => record.get('emotionscore'));
        dayAvgScore = scores.reduce((sum, s) => sum + s, 0) / scores.length;
        dayAvgScore = Math.round(dayAvgScore * 100) / 100; // 保留2位小数
        console.log(`day${currentDay}的平均心情分数: ${dayAvgScore}`);
      }

      // 获取或创建UserScoreEmotion记录
      const scoreQuery = new AV.Query('UserScoreEmotion');
      scoreQuery.equalTo('user', currentUser);
      let scoreRecord = await scoreQuery.first();

      if (!scoreRecord) {
        const UserScoreEmotion = AV.Object.extend('UserScoreEmotion');
        scoreRecord = new UserScoreEmotion();
        scoreRecord.set('user', currentUser);
        
        // 初始化所有day为0
        for (let day = 1; day <= 7; day++) {
          scoreRecord.set(`day${day}`, 0);
        }
        console.log('创建新的UserScoreEmotion记录');
      }

      // 只更新当前day的分数，保留其他day的分数不变
      const dayField = `day${currentDay}`;
      scoreRecord.set(dayField, dayAvgScore);

      await scoreRecord.save();

      console.log(`用户心情分数更新完成: ${dayField} = ${dayAvgScore}`);

      // 立即更新页面数据中的心情分数数组
      const updatedEmotionScores = [...this.data.emotionScores];
      for (let day = 1; day <= 7; day++) {
        const dayScore = scoreRecord.get(`day${day}`) || 0;
        updatedEmotionScores[day - 1] = dayScore;
        console.log(`day${day}: ${dayScore}`);
      }

      // 同步更新页面数据
      this.setData({
        emotionScores: updatedEmotionScores
      });

      console.log('页面心情分数数据已更新:', updatedEmotionScores);

      // 刷新图表显示（现在使用更新后的数据）
      this.refreshChartWithLatestData();

    } catch (error) {
      console.error('更新用户心情分数失败:', error);
    }
  },

  // 加载用餐数据
  async loadMealData() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        console.log('用户未登录');
        return;
      }

      // 获取分数数据 (UserScoreMeal)
      const scoreQuery = new AV.Query('UserScoreMeal');
      scoreQuery.equalTo('user', currentUser);
      const scoreResult = await scoreQuery.first();
      
      let score = 0;
      if (scoreResult) {
        score = scoreResult.get(`day${this.data.currentDay}`) || 0;
      }

      // 获取当前day的打卡成功次数 (只计算checkin=true的记录)
      const mealQuery = new AV.Query('MealRecord');
      mealQuery.equalTo('user', currentUser);
      mealQuery.equalTo('day', this.data.currentDay);
      mealQuery.equalTo('checkin', true); // 只计算打卡成功的记录
      const checkCount = await mealQuery.count();

      this.setData({
        currentScore: score,
        currentCheckCount: checkCount
      });

      // 更新进度环样式
      this.updateProgressRing();

    } catch (error) {
      console.error('加载用餐数据失败:', error);
      wx.showToast({
        title: '数据加载失败',
        icon: 'none'
      });
    }
  },

  // 更新进度环样式
  updateProgressRing() {
    const progressPercent = (this.data.currentCheckCount / 3) * 100;
    console.log('更新进度环:', this.data.currentCheckCount, progressPercent + '%');
    
    // 先清除当前的class，然后重新设置以触发动画
    this.setData({
      progressPercent: progressPercent,
      progressClass: 'progress-0' // 先设为0
    });
    
    // 短暂延迟后设置正确的进度class，触发动画
    setTimeout(() => {
      this.setData({
        progressClass: `progress-${this.data.currentCheckCount}`
      });
      
      // 添加额外的动画效果
      if (this.data.currentCheckCount > 0) {
        this.triggerProgressAnimation();
      }
    }, 50);
  },

  // 触发进度条动画效果
  triggerProgressAnimation() {
    // 添加一个短暂的缩放和脉冲动画效果
    this.setData({
      showProgressAnimation: true
    });
    
    // 显示成功反馈
    wx.showToast({
      title: `打卡成功 ${this.data.currentCheckCount}/3`,
      icon: 'success',
      duration: 1500
    });
    
    setTimeout(() => {
      this.setData({
        showProgressAnimation: false
      });
    }, 800);
  },

  // 检查每日提交限制
  async checkDailySubmissionLimits() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        return { canSubmit: false, reason: 'not_logged_in' };
      }

      // 1. 检查时间限制：获取第一次打卡时间，检查是否超过23:59
      const firstSubmissionQuery = new AV.Query('MealRecord');
      firstSubmissionQuery.equalTo('user', currentUser);
      firstSubmissionQuery.equalTo('day', this.data.currentDay);
      firstSubmissionQuery.addAscending('createdAt');
      firstSubmissionQuery.limit(1);
      const firstSubmission = await firstSubmissionQuery.first();

      if (firstSubmission) {
        const firstSubmissionDate = firstSubmission.get('createdAt');
        const cutoffTime = new Date(firstSubmissionDate);
        cutoffTime.setHours(23, 59, 59, 999);
        
        const now = new Date();
        if (now > cutoffTime) {
          return { canSubmit: false, reason: 'time_expired' };
        }
      }

      // 2. 检查当天提交次数限制（最多3次）
      const todaySubmissionsQuery = new AV.Query('MealRecord');
      todaySubmissionsQuery.equalTo('user', currentUser);
      todaySubmissionsQuery.equalTo('day', this.data.currentDay);
      const todaySubmissionsCount = await todaySubmissionsQuery.count();

      if (todaySubmissionsCount >= 3) {
        return { canSubmit: false, reason: 'max_submissions' };
      }

      return { canSubmit: true, submissionCount: todaySubmissionsCount };
    } catch (error) {
      console.error('检查提交限制失败:', error);
      return { canSubmit: false, reason: 'error' };
    }
  },

  // 拍照上传
  async takePhoto() {
    try {
      // 检查时间限制和提交次数
      const checkResult = await this.checkDailySubmissionLimits();
      if (!checkResult.canSubmit) {
        if (checkResult.reason === 'time_expired') {
          wx.showModal({
            title: '提示',
            content: '今日打卡时间已过（23:59后），请明日再提交',
            showCancel: false,
            confirmText: '知道了'
          });
        } else if (checkResult.reason === 'max_submissions') {
          wx.showModal({
            title: '提示', 
            content: '今日已经到达最大提交次数请明日再提交',
            showCancel: false,
            confirmText: '知道了'
          });
        }
        return;
      }

      const that = this;
      wx.showActionSheet({
        itemList: ['拍照', '从相册选择'],
        success: function(res) {
          const sourceType = res.tapIndex === 0 ? ['camera'] : ['album'];
          
          wx.chooseImage({
            count: 1,
            sizeType: ['compressed'],
            sourceType: sourceType,
            success: function(res) {
              const tempFilePath = res.tempFilePaths[0];
              that.uploadMealImage(tempFilePath);
            },
            fail: function() {
              wx.showToast({
                title: '取消选择',
                icon: 'none'
              });
            }
          });
        }
      });
    } catch (error) {
      console.error('检查提交限制失败:', error);
      wx.showToast({
        title: '系统错误，请重试',
        icon: 'none'
      });
    }
  },

  // 上传用餐图片到LeanCloud
  async uploadMealImage(filePath) {
    try {
      wx.showLoading({
        title: '上传中...'
      });

      const currentUser = AV.User.current();
      if (!currentUser) {
        wx.hideLoading();
        wx.showToast({
          title: '请先登录',
          icon: 'none'
        });
        return;
      }

      // 创建文件对象
      const file = new AV.File('meal-photo.jpg', {
        blob: {
          uri: filePath,
        },
      });

      // 上传文件
      const savedFile = await file.save();

      // 保存到MealRecord表
      const MealRecord = AV.Object.extend('MealRecord');
      const mealRecord = new MealRecord();
      mealRecord.set('user', currentUser);
      mealRecord.set('image', savedFile);
      mealRecord.set('day', this.data.currentDay);
      mealRecord.set('uploadTime', new Date());

      await mealRecord.save();

      wx.hideLoading();
      wx.showLoading({
        title: 'AI分析中...'
      });

      // 调用Coze AI Agent进行分析
      try {
        const analysisResult = await this.callCozeAgent(savedFile.url(), currentUser);
        
        // 更新MealRecord with AI analysis results
        console.log(`=== AI分析结果处理开始 ===`);
        console.log(`AI分析得分: ${analysisResult.score}`);
        console.log(`当前页面day: ${this.data.currentDay}`);
        console.log(`打卡状态: ${analysisResult.checkin}`);
        
        mealRecord.set('score', analysisResult.score);
        mealRecord.set('kindandcook', analysisResult.kindandcook);
        mealRecord.set('natureandbodycondition', analysisResult.natureandbodycondition);
        // 兼容AI返回的字段名变化（正确拼写和错误拼写）
        const suggestion = analysisResult.nextmealsuggestion || analysisResult.nextmealsuggention;
        mealRecord.set('nextmealsuggestion', suggestion);
        mealRecord.set('checkin', analysisResult.checkin);
        await mealRecord.save();

        // 更新UserScoreMeal表的分数（传入当前day参数）
        await this.updateUserScore(analysisResult.score, this.data.currentDay);
        console.log(`=== 饮食分数更新完成 ===`);

        // 只要AI有返回，无论checkin状态如何，都算作提交成功一次
        console.log('AI已返回结果，计为提交成功一次');
        
        wx.hideLoading();
        
        // 显示详细分析结果
        setTimeout(() => {
          this.showAnalysisDetails(analysisResult);
        }, 500);

        // 刷新页面数据
        this.loadMealData();
        
        // 根据checkin状态处理结果
        if (analysisResult.checkin) {
          // 打卡成功：触发进度环动画
          console.log('饮食打卡成功，触发进度环动画');
          setTimeout(() => {
            this.triggerProgressAnimation();
          }, 800); // 在数据刷新后触发动画
        } else {
          // 打卡失败：显示健康分低弹窗
          console.log('饮食打卡未成功，显示健康分低弹窗');
          setTimeout(() => {
            this.setData({
              showDietHealthPopup: true
            });
          }, 1000); // 延迟1秒显示，让用户先看到分析结果
        }
        
        // 刷新当餐分析数据
        this.loadLatestMealAnalysis();

        // 检查是否需要执行周期重置
        await this.checkAndExecuteWeeklyResetIfNeeded();

        // 在饮食提交成功后（无论AI分析结果如何），检查并显示相应弹窗
        setTimeout(() => {
          this.checkAndShowSubmissionPopup();
        }, 1000); // 延迟1秒确保数据保存完成且用户看到分析结果
        
      } catch (aiError) {
        wx.hideLoading();
        console.error('AI分析失败:', aiError);
        
        // AI分析失败时不更新打卡次数，只保存图片记录
        
        // 根据具体错误提供对应的用户提示
        let title = 'AI分析失败';
        let content = '图片上传成功，但AI分析失败，未计入打卡次数。';
        
        if (aiError.message.includes('API认证失败')) {
          title = '服务配置异常';
          content += '\n\nAI分析服务配置有误，请联系管理员。';
        } else if (aiError.message.includes('网络')) {
          content += '\n\n网络连接异常，请检查网络后重试。';
        } else if (aiError.message.includes('超时')) {
          content += '\n\n分析超时，请稍后重试。';
        } else if (aiError.message.includes('频率超限')) {
          content += '\n\nAI分析调用频率过高，请稍后重试。';
        } else if (aiError.message.includes('参数错误')) {
          content += '\n\n请求参数有误，请重新拍照上传。';
        } else {
          content += `\n\nAI分析暂时不可用: ${aiError.message}`;
        }
        
        wx.showModal({
          title: title,
          content: content,
          showCancel: false,
          confirmText: '知道了'
        });
        
        // AI分析失败时不刷新数据，因为没有打卡成功
      }

    } catch (error) {
      wx.hideLoading();
      console.error('上传失败:', error);
      wx.showToast({
        title: '上传失败',
        icon: 'none'
      });
    }
  },

  // 检查是否需要执行周期重置（当day7的提交已达上限时）
  async checkAndExecuteWeeklyResetIfNeeded() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) return;

      // 检查day7的提交次数
      const mealQuery = new AV.Query('MealRecord');
      mealQuery.equalTo('user', currentUser);
      mealQuery.equalTo('day', 7);
      const day7Count = await mealQuery.count();

      console.log(`Day7提交次数: ${day7Count}`);

      // 如果day7已经提交了3次（达到上限），则执行重置
      if (day7Count >= 3) {
        console.log('Day7已达提交上限，执行周期重置...');
        await this.executeWeeklyReset();
        
        // 重置后，将当前页面切换到day1
        this.setData({
          currentDay: 1,
          currentDayLabel: 'DAY1'
        });
        
        // 重新加载数据
        await this.loadMealData();
        
        // 显示重置完成提示
        wx.showModal({
          title: '周期完成',
          content: '恭喜您完成了7天的饮食打卡！系统已自动开始新的一轮挑战。',
          showCancel: false,
          confirmText: '开始新挑战'
        });
      }
    } catch (error) {
      console.error('检查周期重置失败:', error);
    }
  },

  // 更新打卡次数
  async updateCheckCount() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) return;

      // 查询WeeklyChallenge记录
      const challengeQuery = new AV.Query('WeeklyChallenge');
      challengeQuery.equalTo('user', currentUser);
      let challengeRecord = await challengeQuery.first();

      if (!challengeRecord) {
        // 创建新记录
        const WeeklyChallenge = AV.Object.extend('WeeklyChallenge');
        challengeRecord = new WeeklyChallenge();
        challengeRecord.set('user', currentUser);
      }

      // 获取当前打卡次数并增加
      const currentCount = challengeRecord.get(`day${this.data.currentDay}`) || 0;
      const newCount = Math.min(currentCount + 1, 3); // 最多3次

      challengeRecord.set(`day${this.data.currentDay}`, newCount);
      await challengeRecord.save();

      // 更新页面数据
      this.setData({
        currentCheckCount: newCount
      });

      // 重新更新进度条
      this.updateProgressRing();

      // 检查是否需要执行7天清零机制
      await this.checkAndExecuteWeeklyReset();

    } catch (error) {
      console.error('更新打卡次数失败:', error);
    }
  },

  // 检查并执行7天清零机制
  async checkAndExecuteWeeklyReset() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) return;

      // 1. 检查是否完成了7天打卡（每天至少1次）
      const challengeQuery = new AV.Query('WeeklyChallenge');
      challengeQuery.equalTo('user', currentUser);
      const challengeRecord = await challengeQuery.first();

      if (challengeRecord) {
        let isWeekCompleted = true;
        for (let day = 1; day <= 7; day++) {
          const dayCount = challengeRecord.get(`day${day}`) || 0;
          if (dayCount === 0) {
            isWeekCompleted = false;
            break;
          }
        }

        // 如果完成7天打卡，执行清零重置
        if (isWeekCompleted) {
          console.log('用户完成7天打卡，执行清零重置');
          await this.executeWeeklyReset();
          
          wx.showModal({
            title: '恭喜完成挑战！',
            content: '您已完成7天饮食打卡挑战！系统将重新开始新的7天周期。',
            showCancel: false,
            confirmText: '开始新周期'
          });
          
          // 重新加载数据
          this.loadMealData();
          return;
        }
      }

      // 2. 检查时间间隔，如果超过7天则清除过期数据
      await this.checkAndCleanExpiredData();

    } catch (error) {
      console.error('7天清零机制检查失败:', error);
    }
  },

  // 执行周期重置（完成7天打卡后）
  async executeWeeklyReset() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) return;

      console.log('开始执行7天周期重置...');

      // 1. 清零WeeklyChallenge所有天数的打卡记录
      const challengeQuery = new AV.Query('WeeklyChallenge');
      challengeQuery.equalTo('user', currentUser);
      const challengeRecord = await challengeQuery.first();
      
      if (challengeRecord) {
        for (let day = 1; day <= 7; day++) {
          challengeRecord.set(`day${day}`, 0);
        }
        await challengeRecord.save();
        console.log('WeeklyChallenge数据已清零');
      }

      // 2. 清零UserScoreMeal所有分数
      const scoreQuery = new AV.Query('UserScoreMeal');
      scoreQuery.equalTo('user', currentUser);
      const scoreRecord = await scoreQuery.first();
      
      if (scoreRecord) {
        for (let day = 1; day <= 7; day++) {
          scoreRecord.set(`day${day}`, 0);
        }
        await scoreRecord.save();
        console.log('UserScoreMeal数据已清零');
      }

      // 3. 清零UserScoreEmotion所有分数
      const emotionScoreQuery = new AV.Query('UserScoreEmotion');
      emotionScoreQuery.equalTo('user', currentUser);
      const emotionScoreRecord = await emotionScoreQuery.first();
      
      if (emotionScoreRecord) {
        for (let day = 1; day <= 7; day++) {
          emotionScoreRecord.set(`day${day}`, 0);
        }
        await emotionScoreRecord.save();
        console.log('UserScoreEmotion数据已清零');
      }

      // 4. 删除所有MealRecord记录（清空历史记录）
      const mealQuery = new AV.Query('MealRecord');
      mealQuery.equalTo('user', currentUser);
      const allMealRecords = await mealQuery.find();
      
      for (const record of allMealRecords) {
        await record.destroy();
      }
      console.log(`删除了${allMealRecords.length}条MealRecord记录`);

      // 5. 删除所有EmotionRecord记录（清空历史记录）
      const emotionQuery = new AV.Query('EmotionRecord');
      emotionQuery.equalTo('user', currentUser);
      const allEmotionRecords = await emotionQuery.find();
      
      for (const record of allEmotionRecords) {
        await record.destroy();
      }
      console.log(`删除了${allEmotionRecords.length}条EmotionRecord记录`);

      console.log('7天周期重置完成');

    } catch (error) {
      console.error('执行周期重置失败:', error);
      throw error;
    }
  },

  // 检查并清理过期数据（时间间隔超过7天）
  async checkAndCleanExpiredData() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) return;

      // 获取最早的MealRecord记录
      const mealQuery = new AV.Query('MealRecord');
      mealQuery.equalTo('user', currentUser);
      mealQuery.addAscending('createdAt');
      mealQuery.limit(1);
      const earliestRecord = await mealQuery.first();

      if (earliestRecord) {
        const earliestDate = earliestRecord.get('createdAt');
        const currentDate = new Date();
        const daysDiff = Math.floor((currentDate - earliestDate) / (1000 * 60 * 60 * 24));

        console.log(`最早记录时间: ${earliestDate}, 当前时间: ${currentDate}, 相差天数: ${daysDiff}`);

        // 如果时间间隔超过7天，删除所有过期数据
        if (daysDiff >= 7) {
          console.log('检测到超过7天的时间间隔，清理过期数据');
          
          // 计算7天前的时间点
          const sevenDaysAgo = new Date(currentDate - 7 * 24 * 60 * 60 * 1000);
          
          // 删除7天前的所有MealRecord
          const expiredQuery = new AV.Query('MealRecord');
          expiredQuery.equalTo('user', currentUser);
          expiredQuery.lessThan('createdAt', sevenDaysAgo);
          const expiredRecords = await expiredQuery.find();
          
          for (const record of expiredRecords) {
            await record.destroy();
          }
          
          console.log(`删除了${expiredRecords.length}条过期的MealRecord记录`);

          // 同时删除7天前的所有EmotionRecord
          const expiredEmotionQuery = new AV.Query('EmotionRecord');
          expiredEmotionQuery.equalTo('user', currentUser);
          expiredEmotionQuery.lessThan('createdAt', sevenDaysAgo);
          const expiredEmotionRecords = await expiredEmotionQuery.find();
          
          for (const record of expiredEmotionRecords) {
            await record.destroy();
          }
          
          console.log(`删除了${expiredEmotionRecords.length}条过期的EmotionRecord记录`);

          // 重新计算分数（基于剩余的记录）
          await this.recalculateScoresFromRemainingRecords();
        }
      }

    } catch (error) {
      console.error('检查过期数据失败:', error);
    }
  },

  // 基于剩余记录重新计算分数
  async recalculateScoresFromRemainingRecords() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) return;

      // 获取剩余的所有MealRecord记录
      const mealQuery = new AV.Query('MealRecord');
      mealQuery.equalTo('user', currentUser);
      mealQuery.addAscending('createdAt');
      const remainingRecords = await mealQuery.find();

      // 过滤出有分数的记录
      const recordsWithScore = remainingRecords.filter(record => {
        const recordScore = record.get('score');
        return recordScore !== undefined && recordScore !== null && !isNaN(recordScore);
      });

      // 按每3个记录为一组计算day1-day7的平均分
      const dayScores = {};
      
      for (let day = 1; day <= 7; day++) {
        const startIndex = (day - 1) * 3;
        const endIndex = Math.min(startIndex + 3, recordsWithScore.length);
        
        if (startIndex < recordsWithScore.length) {
          const dayRecords = recordsWithScore.slice(startIndex, endIndex);
          const scores = dayRecords.map(record => record.get('score'));
          const avgScore = scores.reduce((sum, s) => sum + s, 0) / scores.length;
          dayScores[`day${day}`] = Math.round(avgScore * 100) / 100;
        } else {
          dayScores[`day${day}`] = 0;
        }
      }

      // 更新UserScoreMeal记录
      const scoreQuery = new AV.Query('UserScoreMeal');
      scoreQuery.equalTo('user', currentUser);
      let scoreRecord = await scoreQuery.first();

      if (!scoreRecord) {
        const UserScoreMeal = AV.Object.extend('UserScoreMeal');
        scoreRecord = new UserScoreMeal();
        scoreRecord.set('user', currentUser);
      }

      for (let day = 1; day <= 7; day++) {
        scoreRecord.set(`day${day}`, dayScores[`day${day}`]);
      }

      await scoreRecord.save();
      console.log('基于剩余记录重新计算饮食分数完成:', dayScores);

      // 同样重新计算心情分数
      await this.recalculateEmotionScoresFromRemainingRecords();

    } catch (error) {
      console.error('重新计算分数失败:', error);
    }
  },

  // 基于剩余记录重新计算心情分数
  async recalculateEmotionScoresFromRemainingRecords() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) return;

      // 获取剩余的所有EmotionRecord记录
      const emotionQuery = new AV.Query('EmotionRecord');
      emotionQuery.equalTo('user', currentUser);
      emotionQuery.addAscending('createdAt');
      const remainingRecords = await emotionQuery.find();

      // 过滤出有分数的记录
      const recordsWithScore = remainingRecords.filter(record => {
        const recordScore = record.get('emotionscore');
        return recordScore !== undefined && recordScore !== null && !isNaN(recordScore);
      });

      // 按日期分组，每天最多3次记录，计算每天的平均分（重新计算逻辑）
      const dayScores = {};
      
      // 初始化所有天数为0
      for (let day = 1; day <= 7; day++) {
        dayScores[`day${day}`] = 0;
      }
      
      if (recordsWithScore.length > 0) {
        // 按日期分组记录
        const recordsByDate = {};
        
        recordsWithScore.forEach(record => {
          const recordDate = record.get('createdAt') || record.get('recordTime');
          const dateKey = recordDate.toISOString().split('T')[0]; // YYYY-MM-DD格式
          
          if (!recordsByDate[dateKey]) {
            recordsByDate[dateKey] = [];
          }
          recordsByDate[dateKey].push(record);
        });
        
        // 获取日期列表并排序
        const sortedDates = Object.keys(recordsByDate).sort();
        
        // 为每个日期分配到对应的day并计算平均分
        sortedDates.forEach((dateKey, index) => {
          const dayIndex = index + 1; // day1, day2, day3...
          
          if (dayIndex <= 7) {
            const dayRecords = recordsByDate[dateKey];
            const scores = dayRecords.map(record => record.get('emotionscore'));
            const avgScore = scores.reduce((sum, s) => sum + s, 0) / scores.length;
            dayScores[`day${dayIndex}`] = Math.round(avgScore * 100) / 100; // 保留2位小数
            
            console.log(`重新计算 day${dayIndex} (${dateKey}): ${dayRecords.length}次记录, 平均分: ${dayScores[`day${dayIndex}`]}`);
          }
        });
      }

      // 更新UserScoreEmotion记录
      const scoreQuery = new AV.Query('UserScoreEmotion');
      scoreQuery.equalTo('user', currentUser);
      let scoreRecord = await scoreQuery.first();

      if (!scoreRecord) {
        const UserScoreEmotion = AV.Object.extend('UserScoreEmotion');
        scoreRecord = new UserScoreEmotion();
        scoreRecord.set('user', currentUser);
      }

      for (let day = 1; day <= 7; day++) {
        scoreRecord.set(`day${day}`, dayScores[`day${day}`]);
      }

      await scoreRecord.save();
      console.log('基于剩余记录重新计算心情分数完成:', dayScores);

    } catch (error) {
      console.error('重新计算心情分数失败:', error);
    }
  },

  // 滑动开始
  touchStart(e) {
    this.setData({
      startX: e.touches[0].clientX,
      startY: e.touches[0].clientY
    });
  },

  // 滑动结束
  touchEnd(e) {
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const diffX = this.data.startX - endX;
    const diffY = this.data.startY - endY;

    // 判断是否为有效的横向滑动（横向距离大于纵向距离且大于30px）
    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 30) {
      if (diffX > 0) {
        // 向左滑动，切换到下一天
        this.switchToNextDay();
      } else {
        // 向右滑动，切换到上一天
        this.switchToPrevDay();
      }
    }
  },

  // 切换到下一天
  switchToNextDay() {
    const nextDay = this.data.currentDay < 7 ? this.data.currentDay + 1 : 1;
    this.setData({
      currentDay: nextDay,
      currentDayLabel: `DAY${nextDay}`
    });
    this.loadMealData();
  },

  // 切换到上一天
  switchToPrevDay() {
    const prevDay = this.data.currentDay > 1 ? this.data.currentDay - 1 : 7;
    this.setData({
      currentDay: prevDay,
      currentDayLabel: `DAY${prevDay}`
    });
    this.loadMealData();
  },

  // 调用Coze AI Agent进行分析
  async callCozeAgent(imageUrl, currentUser) {
    try {
      // 检查网络状态
      const networkType = await this.checkNetworkStatus();
      if (!networkType || networkType === 'none') {
        throw new Error('网络连接不可用，请检查网络设置');
      }

      // 获取用户体质信息
      const userProfileQuery = new AV.Query('UserProfile');
      userProfileQuery.equalTo('user', currentUser);
      const userProfile = await userProfileQuery.first();
      
      let primaryConstitution = '平和'; // 默认体质
      if (userProfile && userProfile.get('bodycondition')) {
        primaryConstitution = userProfile.get('bodycondition').primaryConstitution || '平和';
      }

      // 构建请求数据 - 使用正确的Coze API v3多模态格式
      const requestData = {
        bot_id: "7541587953618337802",
        user_id: "123456789",
        stream: false,
        additional_messages: [
          {
            role: "user",
            content: JSON.stringify([
              {
                type: "text",
                text: `请分析这张餐食图片，用户体质：${primaryConstitution}。请严格按照JSON格式返回结果，字段名必须完全匹配：{"score": 数值, "kindandcook": "食物种类和烹饪方式", "natureandbodycondition": "性味与体质分析", "nextmealsuggestion": "下餐建议", "checkin": true/false}。注意：字段名"nextmealsuggestion"拼写必须正确，不能写成"nextmealsuggention"。`
              },
              {
                type: "image",
                file_url: imageUrl
              }
            ]),
            content_type: "object_string"
          }
        ]
      };

      // 调用Coze API
      console.log('发送的请求数据:', JSON.stringify(requestData, null, 2));
      const response = await this.makeCozeRequest(requestData);
      
      console.log('完整的API响应:', JSON.stringify(response, null, 2));
      
      // 检查响应是否包含错误
      if (response && response.code && response.code !== 0) {
        console.error('Coze API返回错误:', response);
        
        // 根据错误码提供具体的错误信息
        let errorMessage = 'AI分析服务异常';
        if (response.code === 4101) {
          errorMessage = 'API认证失败，请检查token配置';
        } else if (response.code === 4000) {
          errorMessage = 'API请求参数格式错误，请检查请求格式';
        } else if (response.code === 4001) {
          errorMessage = 'API请求参数错误';
        } else if (response.code === 4003) {
          errorMessage = 'API调用频率超限，请稍后重试';
        } else if (response.msg) {
          errorMessage = response.msg;
        }
        
        throw new Error(errorMessage);
      }
      
      // 检查是否为异步处理状态
      if (response && response.data && response.data.status === 'in_progress') {
        console.log('API处理中，开始轮询获取结果...');
        const conversationId = response.data.conversation_id;
        const chatId = response.data.id;
        
        // 轮询获取最终结果
        const finalResult = await this.pollForResult(conversationId, chatId);
        return finalResult;
      }
      
      // 处理同步响应（如果有的话）
      const analysisContent = this.extractAnalysisContent(response);
      if (analysisContent) {
        try {
          // 尝试解析JSON响应
          const analysisResult = JSON.parse(analysisContent);
          
          // 验证返回数据格式
          if (this.validateAnalysisResult(analysisResult)) {
            return analysisResult;
          } else {
            console.error('AI返回数据格式不正确:', analysisResult);
            throw new Error('AI分析结果格式不正确');
          }
        } catch (parseError) {
          console.error('解析AI响应失败:', parseError);
          console.log('原始内容:', analysisContent);
          throw new Error('AI响应解析失败');
        }
      }
      
      console.error('AI响应格式不正确:', response);
      throw new Error('AI服务响应异常');
      
    } catch (error) {
      console.error('调用Coze API失败:', error);
      throw error; // 重新抛出错误，让上层处理
    }
  },

  // 发送请求到Coze API
  async makeCozeRequest(requestData) {
    return new Promise((resolve, reject) => {
      wx.request({
        url: 'https://api.coze.cn/v3/chat',
        method: 'POST',
        header: {
          'Authorization': 'Bearer pat_Pl96oNjNGhN762CFNfwS3JFpJaW7MpK85Mjdp2aQlJ6zU91eBSfBor4yZmbdcv71',
          'Content-Type': 'application/json'
        },
        data: requestData,
        timeout: 30000, // 30秒超时
        success: (res) => {
          console.log('Coze API响应:', res);
          if (res.statusCode === 200) {
            resolve(res.data);
          } else {
            console.error('Coze API请求失败:', res);
            let errorMessage = `API请求失败: ${res.statusCode}`;
            if (res.data && res.data.msg) {
              errorMessage += ` - ${res.data.msg}`;
            }
            reject(new Error(errorMessage));
          }
        },
        fail: (error) => {
          console.error('网络请求失败:', error);
          reject(new Error('网络请求失败: ' + (error.errMsg || '未知错误')));
        }
      });
    });
  },

  // 轮询获取异步处理结果
  async pollForResult(conversationId, chatId, maxAttempts = 20) {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        console.log(`轮询第 ${attempt} 次，检查聊天状态...`);
        
        // 调用获取聊天状态的API
        const chatResponse = await this.getChatStatus(conversationId, chatId);
        
        if (chatResponse && chatResponse.data) {
          const chatData = chatResponse.data;
          console.log('聊天状态:', chatData.status);
          console.log('完整聊天数据:', JSON.stringify(chatData, null, 2));
          
          // 检查状态
          if (chatData.status === 'completed') {
            // 获取聊天消息
            const messagesResponse = await this.getChatMessages(conversationId, chatId);
            
            if (messagesResponse && messagesResponse.data && messagesResponse.data.length > 0) {
              // 查找最后一条assistant的消息
              const messages = messagesResponse.data;
              for (let i = messages.length - 1; i >= 0; i--) {
                const message = messages[i];
                if (message.role === 'assistant' && message.type === 'answer' && message.content) {
                  console.log('获取到AI响应内容:', message.content);
                  
                  try {
                    const analysisResult = JSON.parse(message.content);
                    if (this.validateAnalysisResult(analysisResult)) {
                      return analysisResult;
                    }
                  } catch (parseError) {
                    console.error('解析AI响应失败:', parseError);
                  }
                }
              }
            }
          } else if (chatData.status === 'failed') {
            let errorMessage = 'AI分析失败';
            if (chatData.last_error && chatData.last_error.msg) {
              errorMessage += ': ' + chatData.last_error.msg;
            }
            if (chatData.last_error && chatData.last_error.code) {
              errorMessage += ' (错误码: ' + chatData.last_error.code + ')';
            }
            console.error('AI分析失败详细信息:', errorMessage);
            throw new Error(errorMessage);
          }
          // 如果状态还是 in_progress，继续轮询
        }
        
        // 等待3秒后重试
        await this.sleep(3000);
        
      } catch (error) {
        console.error(`轮询第 ${attempt} 次失败:`, error);
        if (attempt === maxAttempts) {
          throw new Error('AI分析超时，请稍后重试');
        }
        await this.sleep(3000);
      }
    }
    
    throw new Error('AI分析超时，请稍后重试');
  },

  // 获取聊天状态
  async getChatStatus(conversationId, chatId) {
    return new Promise((resolve, reject) => {
      wx.request({
        url: `https://api.coze.cn/v3/chat/retrieve?conversation_id=${conversationId}&chat_id=${chatId}`,
        method: 'GET',
        header: {
          'Authorization': 'Bearer pat_Pl96oNjNGhN762CFNfwS3JFpJaW7MpK85Mjdp2aQlJ6zU91eBSfBor4yZmbdcv71',
          'Content-Type': 'application/json'
        },
        success: (res) => {
          console.log('获取聊天状态完整响应:', JSON.stringify(res, null, 2));
          if (res.statusCode === 200) {
            resolve(res.data);
          } else {
            reject(new Error(`获取聊天状态失败: ${res.statusCode}`));
          }
        },
        fail: (error) => {
          reject(new Error('网络请求失败: ' + (error.errMsg || '未知错误')));
        }
      });
    });
  },

  // 获取聊天消息
  async getChatMessages(conversationId, chatId) {
    return new Promise((resolve, reject) => {
      wx.request({
        url: `https://api.coze.cn/v3/chat/message/list?conversation_id=${conversationId}&chat_id=${chatId}`,
        method: 'GET',
        header: {
          'Authorization': 'Bearer pat_Pl96oNjNGhN762CFNfwS3JFpJaW7MpK85Mjdp2aQlJ6zU91eBSfBor4yZmbdcv71',
          'Content-Type': 'application/json'
        },
        success: (res) => {
          console.log('获取聊天消息响应:', res);
          if (res.statusCode === 200) {
            resolve(res.data);
          } else {
            reject(new Error(`获取聊天消息失败: ${res.statusCode}`));
          }
        },
        fail: (error) => {
          reject(new Error('网络请求失败: ' + (error.errMsg || '未知错误')));
        }
      });
    });
  },

  // 提取分析内容的辅助方法
  extractAnalysisContent(response) {
    let analysisContent = null;
    
    // 方式1: 检查是否有messages数组
    if (response && response.messages && response.messages.length > 0) {
      const lastMessage = response.messages[response.messages.length - 1];
      if (lastMessage.type === 'answer' && lastMessage.content) {
        analysisContent = lastMessage.content;
      }
    }
    
    // 方式2: 检查是否有data字段
    if (!analysisContent && response && response.data) {
      if (response.data.messages && response.data.messages.length > 0) {
        const lastMessage = response.data.messages[response.data.messages.length - 1];
        if (lastMessage.type === 'answer' && lastMessage.content) {
          analysisContent = lastMessage.content;
        }
      }
    }
    
    // 方式3: 检查是否直接包含content
    if (!analysisContent && response && response.content) {
      analysisContent = response.content;
    }
    
    return analysisContent;
  },

  // 睡眠函数
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  },

  // 验证AI分析结果格式
  validateAnalysisResult(result) {
    if (!result || typeof result !== 'object') {
      return false;
    }
    
    // 检查必需字段
    const requiredFields = ['score', 'kindandcook', 'natureandbodycondition', 'checkin'];
    for (const field of requiredFields) {
      if (!(field in result)) {
        console.error(`缺少必需字段: ${field}`);
        return false;
      }
    }
    
    // 特殊检查nextmealsuggestion字段（兼容拼写错误）
    if (!('nextmealsuggestion' in result) && !('nextmealsuggention' in result)) {
      console.error('缺少必需字段: nextmealsuggestion 或 nextmealsuggention');
      return false;
    }
    
    // 验证数据类型
    if (typeof result.score !== 'number' || result.score < 0 || result.score > 100) {
      console.error('score字段格式不正确:', result.score);
      return false;
    }
    
    if (typeof result.checkin !== 'boolean') {
      console.error('checkin字段格式不正确:', result.checkin);
      return false;
    }
    
    return true;
  },

  // 更新用户饮食分数
  async updateUserScore(score, currentDay) {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) return;

      console.log(`开始更新用户饮食分数: 当前分数=${score}, 当前day=${currentDay}`);

      // 获取该天(currentDay)的所有用餐记录
      const MealRecord = AV.Object.extend('MealRecord');
      const dayQuery = new AV.Query(MealRecord);
      dayQuery.equalTo('user', currentUser);
      dayQuery.equalTo('day', currentDay);
      
      const dayRecords = await dayQuery.find();
      console.log(`day${currentDay}的用餐记录数量: ${dayRecords.length}`);

      // 过滤出有分数的记录
      const recordsWithScore = dayRecords.filter(record => {
        const recordScore = record.get('score');
        return recordScore !== undefined && recordScore !== null && !isNaN(recordScore);
      });

      console.log(`day${currentDay}有效的用餐记录数量: ${recordsWithScore.length}`);

      // 计算该天的平均饮食分数
      let dayAvgScore = 0;
      if (recordsWithScore.length > 0) {
        const scores = recordsWithScore.map(record => record.get('score'));
        dayAvgScore = scores.reduce((sum, s) => sum + s, 0) / scores.length;
        dayAvgScore = Math.round(dayAvgScore * 100) / 100; // 保留2位小数
        console.log(`day${currentDay}的平均饮食分数: ${dayAvgScore}`);
      }

      // 获取或创建UserScoreMeal记录
      const scoreQuery = new AV.Query('UserScoreMeal');
      scoreQuery.equalTo('user', currentUser);
      let scoreRecord = await scoreQuery.first();

      if (!scoreRecord) {
        const UserScoreMeal = AV.Object.extend('UserScoreMeal');
        scoreRecord = new UserScoreMeal();
        scoreRecord.set('user', currentUser);
        
        // 初始化所有day为0
        for (let day = 1; day <= 7; day++) {
          scoreRecord.set(`day${day}`, 0);
        }
        console.log('创建新的UserScoreMeal记录');
      }

      // 只更新当前day的分数，保留其他day的分数不变
      const dayField = `day${currentDay}`;
      scoreRecord.set(dayField, dayAvgScore);

      await scoreRecord.save();

      console.log(`用户饮食分数更新完成: ${dayField} = ${dayAvgScore}`);

      // 立即更新页面数据中的饮食分数数组
      const updatedDietScores = [...this.data.dietScores];
      for (let day = 1; day <= 7; day++) {
        const dayScore = scoreRecord.get(`day${day}`) || 0;
        updatedDietScores[day - 1] = dayScore;
        console.log(`day${day}: ${dayScore}`);
      }

      // 同步更新页面数据
      this.setData({
        dietScores: updatedDietScores
      });

      console.log('页面饮食分数数据已更新:', updatedDietScores);

      // 刷新图表显示（现在使用更新后的数据）
      this.refreshChartWithLatestData();

    } catch (error) {
      console.error('更新用户饮食分数失败:', error);
    }
  },

  // 检查网络状态
  checkNetworkStatus() {
    return new Promise((resolve) => {
      wx.getNetworkType({
        success: (res) => {
          resolve(res.networkType);
        },
        fail: () => {
          resolve('none');
        }
      });
    });
  },

  // 显示详细的分析结果
  showAnalysisDetails(analysisResult) {
    const content = `
🍽️ 食物分析：${analysisResult.kindandcook}

🌡️ 性味体质：${analysisResult.natureandbodycondition}

📝 下餐建议：
${analysisResult.nextmealsuggestion}

💯 健康评分：${analysisResult.score}分
${analysisResult.checkin ? '✅ 打卡成功' : '❌ 建议调整饮食'}
    `;

    wx.showModal({
      title: '餐食分析报告',
      content: content,
      showCancel: false,
      confirmText: '知道了'
    });
  },

  // 开始问卷
  startQuiz() {
    wx.navigateTo({
      url: '/pages/index/index'
    });
  },

  // 调试方法：检查心情数据
  async debugEmotionData() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        console.log('用户未登录');
        return;
      }

      console.log('=== 开始检查心情数据 ===');
      
      // 1. 检查EmotionRecord记录
      const emotionQuery = new AV.Query('EmotionRecord');
      emotionQuery.equalTo('user', currentUser);
      emotionQuery.addAscending('createdAt');
      const emotionRecords = await emotionQuery.find();
      
      console.log('EmotionRecord记录数量:', emotionRecords.length);
      emotionRecords.forEach((record, index) => {
        console.log(`记录${index + 1}:`, {
          emotion: record.get('emotion'),
          emotionscore: record.get('emotionscore'),
          createdAt: record.get('createdAt'),
          recordTime: record.get('recordTime')
        });
      });

      // 2. 检查UserScoreEmotion记录
      const scoreQuery = new AV.Query('UserScoreEmotion');
      scoreQuery.equalTo('user', currentUser);
      const scoreRecord = await scoreQuery.first();
      
      if (scoreRecord) {
        console.log('UserScoreEmotion记录存在:');
        for (let day = 1; day <= 7; day++) {
          console.log(`day${day}:`, scoreRecord.get(`day${day}`));
        }
      } else {
        console.log('UserScoreEmotion记录不存在');
      }

      console.log('=== 心情数据检查完成 ===');
      
      // 检查当前day的分数
      if (scoreRecord) {
        const currentDayScore = scoreRecord.get(`day${this.data.currentDay}`) || 0;
        console.log(`当前页面day${this.data.currentDay}的心情分数: ${currentDayScore}`);
      }

      // 统计今天的记录数
      const today = new Date();
      const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
      
      const todayRecords = emotionRecords.filter(record => {
        const recordDate = record.get('createdAt') || record.get('recordTime');
        return recordDate >= startOfDay && recordDate < endOfDay;
      });

      // 显示结果给用户
      wx.showModal({
        title: '心情数据诊断',
        content: `总记录数: ${emotionRecords.length}条\n今日记录: ${todayRecords.length}/3次\nUserScoreEmotion: ${scoreRecord ? '存在' : '不存在'}\n详细信息请查看控制台`,
        showCancel: false,
        confirmText: '重新计算分数',
        success: (res) => {
          if (res.confirm) {
            // 手动触发分数重新计算
            this.updateUserEmotionScore(0, this.data.currentDay);
          }
        }
      });

    } catch (error) {
      console.error('检查心情数据失败:', error);
      wx.showModal({
        title: '检查失败',
        content: '检查心情数据时出错: ' + error.message,
        showCancel: false
      });
    }
  },

  // 加载图表数据
  async loadChartData() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        console.log('用户未登录，使用默认图表数据');
        // 设置默认数据以便测试图表显示
        this.setData({
          dietScores: [0, 0, 0, 0, 0, 0, 0],
          emotionScores: [0, 0, 0, 0, 0, 0, 0]
        });
        
        // 尝试重新绘制图表
        this.refreshChart();
        return;
      }

      console.log('开始加载图表数据...');

      // 获取饮食分数数据 (UserScoreMeal)
      const mealScoreQuery = new AV.Query('UserScoreMeal');
      mealScoreQuery.equalTo('user', currentUser);
      const mealScoreResult = await mealScoreQuery.first();
      
      let dietScores = [0, 0, 0, 0, 0, 0, 0];
      if (mealScoreResult) {
        for (let day = 1; day <= 7; day++) {
          dietScores[day - 1] = mealScoreResult.get(`day${day}`) || 0;
        }
        console.log('饮食分数加载完成:', dietScores);
      } else {
        console.log('未找到饮食分数数据，使用默认值');
      }

      // 获取心情分数数据 (UserScoreEmotion)
      const emotionScoreQuery = new AV.Query('UserScoreEmotion');
      emotionScoreQuery.equalTo('user', currentUser);
      const emotionScoreResult = await emotionScoreQuery.first();
      
      let emotionScores = [0, 0, 0, 0, 0, 0, 0];
      if (emotionScoreResult) {
        for (let day = 1; day <= 7; day++) {
          emotionScores[day - 1] = emotionScoreResult.get(`day${day}`) || 0;
        }
        console.log('心情分数加载完成:', emotionScores);
      } else {
        console.log('未找到心情分数数据，使用默认值');
      }

      // 更新页面数据
      this.setData({
        dietScores: dietScores,
        emotionScores: emotionScores
      });

      console.log('图表数据加载完成:', {
        饮食分数: dietScores,
        心情分数: emotionScores
      });

      // 使用最新数据重新绘制图表
      this.refreshChartWithLatestData();

    } catch (error) {
      console.error('加载图表数据失败:', error);
      
      // 加载失败时也要尝试绘制图表，显示错误状态
      this.refreshChart();
    }
  },

  // 加载最新餐食分析数据
  async loadLatestMealAnalysis() {
    try {
      const currentUser = AV.User.current();
      if (!currentUser) {
        console.log('用户未登录，无法加载餐食分析数据');
        this.setData({
          hasMealData: false
        });
        return;
      }

      // 查询用户最新的MealRecord记录
      const MealRecord = AV.Object.extend('MealRecord');
      const query = new AV.Query(MealRecord);
      query.equalTo('user', currentUser);
      query.descending('createdAt'); // 按创建时间倒序
      query.limit(1); // 只取最新的一条

      const latestRecord = await query.first();

      if (latestRecord) {
        // 解析kindandcook字段，尝试分离食物种类和烹饪方式
        const kindandcookData = latestRecord.get('kindandcook') || '暂无数据';
        const natureandbodyconditionData = latestRecord.get('natureandbodycondition') || '暂无数据';
        
        // 尝试从kindandcook中提取食物种类和烹饪方式
        let foodType = kindandcookData;
        let cookingMethod = kindandcookData;
        
        // 尝试从natureandbodycondition中提取中医属性和适合体质
        let tcmNature = natureandbodyconditionData;
        let bodyType = natureandbodyconditionData;

        // 处理下一餐建议文本，分割成数组
        const nextmealsuggestionRaw = latestRecord.get('nextmealsuggestion') || '暂无建议';
        let suggestionList = [];
        
        if (nextmealsuggestionRaw && nextmealsuggestionRaw !== '暂无建议') {
          // 尝试多种分割方式
          if (nextmealsuggestionRaw.includes('\n')) {
            suggestionList = nextmealsuggestionRaw.split('\n').filter(item => item.trim() !== '');
          } else if (nextmealsuggestionRaw.includes('；')) {
            suggestionList = nextmealsuggestionRaw.split('；').filter(item => item.trim() !== '');
          } else if (nextmealsuggestionRaw.includes('。')) {
            suggestionList = nextmealsuggestionRaw.split('。').filter(item => item.trim() !== '');
          } else {
            // 如果没有明显的分割符，按长度分割或作为单条建议
            suggestionList = [nextmealsuggestionRaw];
          }
          
          // 清理每条建议的格式
          suggestionList = suggestionList.map(item => {
            // 移除数字序号（如"1."、"2、"等）
            return item.replace(/^\d+[\.、]\s*/, '').trim();
          }).filter(item => item !== '');
        }
        
        // 如果没有有效建议，使用默认建议
        if (suggestionList.length === 0) {
          suggestionList = ['少吃寒性食物和热性食物', '先喝清汤，然后吃蔬菜和豆制品，再吃肉类，最后吃主食，粗细搭配', '多吃不同种类的食物'];
        }

        const mealAnalysis = {
          kindandcook: kindandcookData,
          natureandbodycondition: natureandbodyconditionData,
          nextmealsuggestion: nextmealsuggestionRaw,
          suggestionList: suggestionList,
          foodType: foodType,
          cookingMethod: cookingMethod,
          tcmNature: tcmNature,
          bodyType: bodyType
        };

        this.setData({
          currentMealAnalysis: mealAnalysis,
          hasMealData: true
        });

        console.log('加载最新餐食分析数据成功:', mealAnalysis);
      } else {
        console.log('暂无餐食记录');
        this.setData({
          hasMealData: false
        });
      }

    } catch (error) {
      console.error('加载餐食分析数据失败:', error);
      this.setData({
        hasMealData: false
      });
    }
  },
  
  // 刷新图表显示
  refreshChart() {
    console.log('尝试刷新图表显示...');
    
    // 防止重复调用
    if (this.isRefreshingChart) {
      console.log('图表正在刷新中，跳过重复调用');
      return;
    }
    
    this.isRefreshingChart = true;
    
    // 检查Canvas是否已初始化
    if (this.canvasCtx && this.data.chartWidth > 0) {
      console.log('Canvas已初始化，开始绘制图表');
      setTimeout(() => {
        try {
          this.drawChartFallback();
        } catch (error) {
          console.error('图表绘制失败:', error);
        } finally {
          this.isRefreshingChart = false;
        }
      }, 100);
    } else {
      console.log('Canvas未初始化，跳过绘制');
      console.log('Canvas状态:', {
        canvasCtx: !!this.canvasCtx,
        chartWidth: this.data.chartWidth,
        chartHeight: this.data.chartHeight
      });
      this.isRefreshingChart = false;
    }
  },

  // 使用最新数据刷新图表显示（用于数据更新后的实时刷新）
  refreshChartWithLatestData() {
    console.log('使用最新数据刷新图表显示...');
    console.log('当前页面数据:', {
      emotionScores: this.data.emotionScores,
      dietScores: this.data.dietScores
    });
    
    // 防止重复调用
    if (this.isRefreshingChart) {
      console.log('图表正在刷新中，跳过重复调用');
      return;
    }
    
    this.isRefreshingChart = true;
    
    // 检查Canvas是否已初始化
    if (this.canvasCtx && this.data.chartWidth > 0) {
      console.log('Canvas已初始化，使用最新数据绘制图表');
      
      // 确保数据有效性
      if (!this.data.emotionScores || !this.data.dietScores || 
          this.data.emotionScores.length !== 7 || this.data.dietScores.length !== 7) {
        console.warn('图表数据无效，重新加载数据...');
        this.loadChartData().then(() => {
          this.refreshChart();
        }).catch((error) => {
          console.error('重新加载数据失败:', error);
          this.isRefreshingChart = false;
        });
        return;
      }
      
      setTimeout(() => {
        try {
          this.drawChartFallback();
          console.log('图表使用最新数据重新绘制完成');
        } catch (error) {
          console.error('图表绘制失败:', error);
        } finally {
          this.isRefreshingChart = false;
        }
      }, 100);
    } else {
      console.log('Canvas未初始化，尝试重新初始化');
      console.log('Canvas状态:', {
        canvasCtx: !!this.canvasCtx,
        chartWidth: this.data.chartWidth,
        chartHeight: this.data.chartHeight
      });
      
      // 如果Canvas未初始化，尝试重新初始化
      if (!this.canvasCtx) {
        this.initChart();
      }
      
      this.isRefreshingChart = false;
    }
  },

  // 初始化图表 - 使用传统稳定的方法
  initChart() {
    console.log('开始初始化图表...');
    
    // 防止重复初始化
    if (this.isInitializingChart) {
      console.log('图表正在初始化中，跳过重复调用');
      return;
    }
    
    this.isInitializingChart = true;
    
    try {
      // 直接使用传统Canvas API，更稳定
      this.canvasCtx = wx.createCanvasContext('emotionDietChart', this);
      
      if (!this.canvasCtx) {
        console.error('无法创建Canvas上下文');
        this.isInitializingChart = false;
        return;
      }
      
      console.log('Canvas上下文创建成功');
      
      // 获取Canvas尺寸
      const query = wx.createSelectorQuery().in(this);
      query.select('#emotionDietChart').boundingClientRect((rect) => {
        console.log('Canvas尺寸信息:', rect);
        
        if (rect && rect.width && rect.height) {
          this.setData({
            chartWidth: rect.width,
            chartHeight: rect.height
          });
          
          console.log('Canvas初始化完成:', {
            width: rect.width,
            height: rect.height
          });
          
          // 延迟绘制图表
          setTimeout(() => {
            try {
              this.drawChartFallback();
            } catch (error) {
              console.error('初始化后绘制图表失败:', error);
            } finally {
              this.isInitializingChart = false;
            }
          }, 200);
        } else {
          console.error('无法获取Canvas尺寸，使用默认尺寸');
          this.setData({
            chartWidth: 320,
            chartHeight: 200
          });
          
          setTimeout(() => {
            try {
              this.drawChartFallback();
            } catch (error) {
              console.error('使用默认尺寸绘制图表失败:', error);
            } finally {
              this.isInitializingChart = false;
            }
          }, 200);
        }
      }).exec();
      
    } catch (error) {
      console.error('初始化Canvas失败:', error);
      
      // 最后的备选方案：使用固定尺寸
      this.setData({
        chartWidth: 320,
        chartHeight: 200
      });
      
      // 显示错误信息
      setTimeout(() => {
        try {
          this.showChartError('图表初始化失败');
        } catch (showError) {
          console.error('显示错误信息失败:', showError);
        } finally {
          this.isInitializingChart = false;
        }
      }, 200);
    }
  },
  
  // 显示图表错误信息
  showChartError(message) {
    console.log('显示图表错误:', message);
    
    if (!this.canvasCtx) {
      console.error('Canvas上下文不存在，无法显示错误');
      return;
    }
    
    try {
      const { chartWidth, chartHeight } = this.data;
      const ctx = this.canvasCtx;
      
      // 清空画布
      ctx.clearRect(0, 0, chartWidth, chartHeight);
      
      // 绘制错误背景
      ctx.setFillStyle('#ffe6e6');
      ctx.fillRect(0, 0, chartWidth, chartHeight);
      
      // 绘制错误信息
      ctx.setFillStyle('#cc0000');
      ctx.setFontSize(16);
      ctx.setTextAlign('center');
      ctx.fillText(message, chartWidth / 2, chartHeight / 2);
      
      // 绘制到屏幕
      ctx.draw();
      
    } catch (error) {
      console.error('显示错误信息失败:', error);
    }
  },


  
  // 绘制图表（稳定的Canvas API）
  drawChartFallback() {
    console.log('开始绘制图表...');
    
    if (!this.canvasCtx) {
      console.error('Canvas上下文未初始化');
      return;
    }

    const ctx = this.canvasCtx;
    const { chartWidth, chartHeight, emotionScores, dietScores } = this.data;
    
    console.log('Canvas绘制数据:', {
      chartWidth,
      chartHeight,
      emotionScores,
      dietScores
    });
    
    // 检查数据是否有效
    if (!emotionScores || !dietScores || emotionScores.length === 0 || dietScores.length === 0) {
      console.warn('图表数据无效，使用默认数据绘制');
      this.drawTestChartFallback();
      return;
    }
    
    try {
      // 清空画布
      ctx.clearRect(0, 0, chartWidth, chartHeight);

      // 图表参数
      const padding = 40;
      const chartAreaWidth = chartWidth - padding * 2;
      const chartAreaHeight = chartHeight - padding * 2;
      const stepX = chartAreaWidth / 6; // 7个点，6个间隔
      const maxY = 100; // 最大分数

      // 绘制背景网格线
      ctx.setStrokeStyle('#f0f0f0');
      ctx.setLineWidth(1);
      
      // 垂直网格线
      for (let i = 0; i <= 6; i++) {
        const x = padding + i * stepX;
        ctx.beginPath();
        ctx.moveTo(x, padding);
        ctx.lineTo(x, padding + chartAreaHeight);
        ctx.stroke();
      }

      // 水平网格线 (每20分一条线)
      for (let i = 0; i <= 5; i++) {
        const y = padding + chartAreaHeight - (i * 20 / maxY) * chartAreaHeight;
        ctx.beginPath();
        ctx.moveTo(padding, y);
        ctx.lineTo(padding + chartAreaWidth, y);
        ctx.stroke();
      }

      // 绘制心情值折线 (绿色)
      ctx.setStrokeStyle('#22c55e');
      ctx.setLineWidth(3);
      ctx.beginPath();
      
      for (let i = 0; i < 7; i++) {
        const x = padding + i * stepX;
        const y = padding + chartAreaHeight - (emotionScores[i] / maxY) * chartAreaHeight;
        
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      // 绘制心情值数据点
      ctx.setFillStyle('#22c55e');
      for (let i = 0; i < 7; i++) {
        const x = padding + i * stepX;
        const y = padding + chartAreaHeight - (emotionScores[i] / maxY) * chartAreaHeight;
        
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, 2 * Math.PI);
        ctx.fill();
      }

      // 绘制饮食值折线 (红色)
      ctx.setStrokeStyle('#ef4444');
      ctx.setLineWidth(3);
      ctx.beginPath();
      
      for (let i = 0; i < 7; i++) {
        const x = padding + i * stepX;
        const y = padding + chartAreaHeight - (dietScores[i] / maxY) * chartAreaHeight;
        
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      // 绘制饮食值数据点
      ctx.setFillStyle('#ef4444');
      for (let i = 0; i < 7; i++) {
        const x = padding + i * stepX;
        const y = padding + chartAreaHeight - (dietScores[i] / maxY) * chartAreaHeight;
        
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, 2 * Math.PI);
        ctx.fill();
      }

      // 绘制Y轴刻度标签
      ctx.setFillStyle('#666');
      ctx.setFontSize(12);
      ctx.setTextAlign('right');
      
      for (let i = 0; i <= 5; i++) {
        const value = i * 20;
        const y = padding + chartAreaHeight - (value / maxY) * chartAreaHeight;
        ctx.fillText(value.toString(), padding - 10, y);
      }

      // 必须调用draw方法才能在屏幕上显示
      ctx.draw();
      console.log('Canvas图表绘制完成');
      
    } catch (error) {
      console.error('Canvas绘制图表时出错:', error);
      this.drawErrorMessageFallback(error.message);
    }
  },
  
  // 传统Canvas API绘制测试图表
  drawTestChartFallback() {
    console.log('使用传统Canvas API绘制测试图表...');
    
    if (!this.canvasCtx) {
      console.error('传统Canvas上下文未初始化');
      return;
    }
    
    const ctx = this.canvasCtx;
    const { chartWidth, chartHeight } = this.data;
    
    try {
      // 使用测试数据
      const testEmotionScores = [20, 40, 60, 80, 100, 70, 50];
      const testDietScores = [30, 50, 70, 90, 80, 60, 40];
      
      // 清空画布并绘制背景
      ctx.clearRect(0, 0, chartWidth, chartHeight);
      ctx.setFillStyle('#f9f9f9');
      ctx.fillRect(0, 0, chartWidth, chartHeight);
      
      // 图表参数
      const padding = 40;
      const chartAreaWidth = chartWidth - padding * 2;
      const chartAreaHeight = chartHeight - padding * 2;
      const stepX = chartAreaWidth / 6;
      const maxY = 100;

      // 绘制测试折线 - 心情值 (绿色)
      ctx.setStrokeStyle('#22c55e');
      ctx.setLineWidth(3);
      ctx.beginPath();
      
      for (let i = 0; i < 7; i++) {
        const x = padding + i * stepX;
        const y = padding + chartAreaHeight - (testEmotionScores[i] / maxY) * chartAreaHeight;
        
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      // 绘制测试折线 - 饮食值 (红色)
      ctx.setStrokeStyle('#ef4444');
      ctx.setLineWidth(3);
      ctx.beginPath();
      
      for (let i = 0; i < 7; i++) {
        const x = padding + i * stepX;
        const y = padding + chartAreaHeight - (testDietScores[i] / maxY) * chartAreaHeight;
        
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      
      // 绘制测试说明
      ctx.setFillStyle('#666');
      ctx.setFontSize(14);
      ctx.setTextAlign('center');
      ctx.fillText('测试图表 - 数据加载中...', chartWidth / 2, 30);
      
      // 必须调用draw方法
      ctx.draw();
      console.log('传统Canvas测试图表绘制完成');
      
    } catch (error) {
      console.error('传统Canvas绘制测试图表失败:', error);
    }
  },
  
  // 传统Canvas API绘制错误信息
  drawErrorMessageFallback(message) {
    if (!this.canvasCtx) return;
    
    const ctx = this.canvasCtx;
    const { chartWidth, chartHeight } = this.data;
    
    try {
      ctx.clearRect(0, 0, chartWidth, chartHeight);
      
      // 绘制背景
      ctx.setFillStyle('#ffe6e6');
      ctx.fillRect(0, 0, chartWidth, chartHeight);
      
      // 绘制错误信息
      ctx.setFillStyle('#cc0000');
      ctx.setFontSize(16);
      ctx.setTextAlign('center');
      ctx.fillText(message, chartWidth / 2, chartHeight / 2);
      
      ctx.draw();
    } catch (error) {
      console.error('传统Canvas绘制错误信息失败:', error);
    }
  },

  // 底部导航栏点击事件处理
  onNavTap(e) {
    const nav = e.currentTarget.dataset.nav;
    console.log('点击导航:', nav);
    
    // 根据不同的导航项进行处理
    switch(nav) {
      case 'home':
        // 主页点击处理
        wx.showToast({
          title: '当前已在主页',
          icon: 'none',
          duration: 1500
        });
        break;
      case 'agent':
        // 养生助手点击处理 - 跳转到 healthchat 页面
        console.log('跳转到养生助手聊天页面');
        wx.navigateTo({
          url: '/pages/healthchat/healthchat?from=homepage'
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
  }
});
