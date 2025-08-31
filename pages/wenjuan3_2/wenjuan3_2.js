Page({
  data: {
    mainProgress: (3 / 7) * 100, // 主进度条从3/7开始
    formProgress: 0, // 体质测评内部进度条
    answers: {}, // 存储用户答案
    quizData: [
      {
        id: 3,
        question: "您通常容易出现哪种类型的疼痛？",
        options: [
          { value: "A", text: "A. 经常头痛、腰痛或肩颈僵硬" },//血瘀 3
          { value: "B", text: "B. 腹部或背部怕冷，易感疼痛" },//阳虚 3
          { value: "C", text: "C. 四肢酸困沉重，头部有重坠感" },//痰湿 3
          { value: "D", text: "D. 两肋疼痛，走窜不定" },//气郁 3
          { value: "E", text: "E. 基本均无" }//均按0
        ]
      },
      {
        id: 4,
        question: "您对寒冷环境的耐受力如何？",
        options: [
          { value: "A", text: "A. 不耐暑热，感觉手脚心发热" },//阴虚 3
          { value: "B", text: "B. 对潮湿和阴雨天气适应力差" },//痰湿 2
          { value: "C", text: "C. 能适应寒冷和炎热，适应力强" },//平和 3
          { value: "D", text: "D. 适应能力差，特别怕冷" }//阳虚 3
        ]
      }
    ]
  },

  onLoad() {
    console.log('wenjuan3_2 页面加载完成');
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
    
    // 主进度条：2个问题都完成后从3/7跳转到4/7
    let mainProgress = (3 / 7) * 100; // 默认3/7
    if (answeredCount === totalQuestions) {
      mainProgress = (4 / 7) * 100; // 完成后4/7
    }
    
    this.setData({
      formProgress,
      mainProgress
    });
    
    console.log(`进度更新: 已回答${answeredCount}/${totalQuestions}题, 内部进度:${formProgress}%, 主进度:${mainProgress}%`);
  },

  // 返回wenjuan3_1
  prevPage() {
    wx.navigateBack();
  },

  // 前往wenjuan3_3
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
    storage['wenjuan3_2'] = this.data.answers;
    wx.setStorageSync('questionnaire_answers', storage);
    
    wx.navigateTo({
      url: '/pages/wenjuan3_3/wenjuan3_3'
    });
  }
});