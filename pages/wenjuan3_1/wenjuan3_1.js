Page({
  data: {
    mainProgress: (1 / 3) * 100, // 主进度条从1/3开始
    formProgress: 0, // 体质测评内部进度条
    answers: {}, // 存储用户答案
    quizData: [
      {
        id: 1,
        question: "您通常说话的声音是怎样的？",
        options: [
          { value: "A", text: "A. 声音低弱，有气无力" }, //气虚 3
          { value: "B", text: "B. 声音洪亮，语速缓慢" },//痰湿 3
          { value: "C", text: "C. 声音尖细，说话急促" },//阴虚 2
          { value: "D", text: "D. 声音洪亮，中气十足" },//平和 3
          { value: "E", text: "E. 其他（如适中）" }//均按0
        ]
      },
      {
        id: 2,
        question: "您通常感到疲乏吗？",
        options: [
          { value: "A", text: "A. 不易疲劳，精神充沛" },//平和 3
          { value: "B", text: "B. 身体沉重，容易犯困" },//痰湿 3
          { value: "C", text: "C. 经常疲惫，身体容易疲乏" },//气虚 3
          { value: "D", text: "D. 手脚心发热，晚上经常失眠" }//阴虚 3
        ]
      }
    ]
  },

  onLoad() {
    console.log('wenjuan3_1 页面加载完成');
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
    
    // 体质测评内部进度条：每完成一个问题前进1/10 (10%)
    const formProgress = (answeredCount / totalQuestions) * 100;
    
    // 主进度条：2个问题都完成后从1/3跳转到3/7
    let mainProgress = (1 / 3) * 100; // 默认1/3
    if (answeredCount === totalQuestions) {
      mainProgress = (3 / 7) * 100; // 完成后3/7
    }
    
    this.setData({
      formProgress,
      mainProgress
    });
    
    console.log(`进度更新: 已回答${answeredCount}/${totalQuestions}题, 内部进度:${formProgress}%, 主进度:${mainProgress}%`);
  },

  // 返回wenjuan2
  prevPage() {
    wx.navigateBack();
  },

  // 前往wenjuan3_2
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
    storage['wenjuan3_1'] = this.data.answers;
    wx.setStorageSync('questionnaire_answers', storage);
    
    wx.navigateTo({
      url: '/pages/wenjuan3_2/wenjuan3_2'
    });
  },

  // 兼容原来的函数名
  goPrev() {
    this.prevPage();
  },

  goNext() {
    this.nextPage();
  }
});