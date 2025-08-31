Page({
  data: {
    mainProgress: (4 / 7) * 100, // 主进度条从4/7开始
    formProgress: 0, // 体质测评内部进度条
    answers: {}, // 存储用户答案
    quizData: [
      {
        id: 5,
        question: "您的皮肤和面色通常是怎样的？",
        options: [
          { value: "A", text: "A. 面色偏黄或淡白，头发无光泽" },//气虚 2
          { value: "B", text: "B. 面垢油光，容易长粉刺暗疮" },//湿热 3
          { value: "C", text: "C. 面色晦暗，容易出现瘀斑、黑眼圈" },//血瘀 3
          { value: "D", text: "D. 皮肤润泽，面色红润" }//平和 3
        ]
      },
      {
        id: 6,
        question: "您通常的体型是怎样的？",
        options: [
          { value: "A", text: "A. 体型偏瘦，肌肉不结实" },//阴虚 2
          { value: "B", text: "B. 体型肥胖，腹部肥满松软" },//痰湿 3
          { value: "C", text: "C. 匀称健壮，不胖不瘦" },//平和 3
          { value: "D", text: "D. 中等或偏瘦" }//平和 1
        ]
      }
    ]
  },

  onLoad() {
    console.log('wenjuan3_3 页面加载完成');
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
    
    // 主进度条：2个问题都完成后从4/7跳转到5/7
    let mainProgress = (4 / 7) * 100; // 默认4/7
    if (answeredCount === totalQuestions) {
      mainProgress = (5 / 7) * 100; // 完成后5/7
    }
    
    this.setData({
      formProgress,
      mainProgress
    });
    
    console.log(`进度更新: 已回答${answeredCount}/${totalQuestions}题, 内部进度:${formProgress}%, 主进度:${mainProgress}%`);
  },

  // 返回wenjuan3_2
  prevPage() {
    wx.navigateBack();
  },

  // 前往wenjuan3_4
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
    storage['wenjuan3_3'] = this.data.answers;
    wx.setStorageSync('questionnaire_answers', storage);
    
    wx.navigateTo({
      url: '/pages/wenjuan3_4/wenjuan3_4'
    });
  }
});