Page({
  data: {
    mainProgress: (5 / 7) * 100, // 主进度条从5/7开始
    formProgress: 0, // 体质测评内部进度条
    answers: {}, // 存储用户答案
    quizData: [
      {
        id: 7,
        question: "您容易感到口干、口苦吗？",
        options: [
          { value: "A", text: "A. 经常口苦，口臭或嘴里有异味" },//湿热 3
          { value: "B", text: "B. 口干咽燥，喝水也不解渴" },//阴虚 3
          { value: "C", text: "C. 口中黏腻，容易有痰" },//痰湿 3
          { value: "D", text: "D. 无明显感觉" }//平和 2
        ]
      },
      {
        id: 8,
        question: "您的情绪状态如何？",
        options: [
          { value: "A", text: "A. 性格开朗随和，乐观向上" },//平和 3
          { value: "B", text: "B. 胆小，情绪不稳定，不爱冒险" },//气虚 2
          { value: "C", text: "C. 多愁善感，容易紧张焦虑" },//气郁 3
          { value: "D", text: "D. 脾气急躁，容易烦躁" }//湿热 2
        ]
      }
    ]
  },

  onLoad() {
    console.log('wenjuan3_4 页面加载完成');
  },

  onShow() {
    this.updateProgress();
  },

  // 处理单选框变化
  onRadioChange(e) {
    const questionId = parseInt(e.currentTarget.dataset.qid);
    const selectedValue = e.detail.value;
    const question = this.data.quizData.find(q => q.id === questionId);
    const selectedOption = question.options.find(opt => opt.value === selectedValue);
    
    console.log(`问题${questionId}选择了:`, selectedOption.text);
    
    this.setData({
      [`answers.${questionId}`]: {
        value: selectedOption.value,
        text: selectedOption.text
      }
    }, this.updateProgress);
  },

  // 获取选项显示文本
  getOptionText(questionId) {
    const answer = this.data.answers[questionId];
    return answer ? answer.text : '请选择';
  },

  // 更新进度条
  updateProgress() {
    const answeredCount = Object.keys(this.data.answers).length;
    const totalQuestions = this.data.quizData.length;
    
    // 体质测评内部进度条：每完成一个问题前进50%
    const formProgress = (answeredCount / totalQuestions) * 100;
    
    // 主进度条：2个问题都完成后从5/7跳转到6/7
    let mainProgress = (5 / 7) * 100; // 默认5/7
    if (answeredCount === totalQuestions) {
      mainProgress = (6 / 7) * 100; // 完成后6/7
    }
    
    this.setData({
      formProgress,
      mainProgress
    });
    
    console.log(`进度更新: 已回答${answeredCount}/${totalQuestions}题, 内部进度:${formProgress}%, 主进度:${mainProgress}%`);
  },

  // 返回wenjuan3_3
  prevPage() {
    wx.navigateBack();
  },

  // 前往wenjuan3_5
  nextPage() {
    // 检查是否所有问题都已回答
    const answeredCount = Object.keys(this.data.answers).length;
    const totalQuestions = this.data.quizData.length;
    
    if (answeredCount < totalQuestions) {
      wx.showToast({
        title: '请完成所有问题',
        icon: 'none'
      });
      return;
    }
    
    // 保存当前页面数据到本地存储
    const storage = wx.getStorageSync('questionnaire_answers') || {};
    storage['wenjuan3_4'] = this.data.answers;
    wx.setStorageSync('questionnaire_answers', storage);
    
    wx.navigateTo({
      url: '/pages/wenjuan3_5/wenjuan3_5'
    });
  }
});